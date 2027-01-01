// Placing an order. Prices, notice and places come from the database, never from the page.
import { randomBytes, randomUUID } from 'node:crypto'
import { type Db, inShop, one } from '../../core/db.ts'
import { AppError } from '../../core/errors.ts'
import { type Body, day, isUuid, maybe, MOST_PAISE, name, object, objects, oneOf, phone, text, time, uuid, whole } from '../../core/input.ts'
import { limit } from '../../core/limits.ts'
import { linkTo } from '../../core/links.ts'
import { codeKeyNo } from '../../core/secret.ts'
import { addDays, dayOf, HOUR, today } from '../../core/time.ts'
import type { Call } from '../../http/route.ts'
import { type Handover, kindOfShop } from '../../rules/kinds.ts'
import { advanceOf } from '../../rules/money.ts'
import { advanceAfter, type Bag } from '../../rules/offers.ts'
import { type Item, itemRows } from '../items/index.ts'
import { refresh, watchWords } from '../news/index.ts'
import { codeFrom, offerFor } from '../offers/index.ts'
import { planWork } from '../plan/index.ts'
import { findShop, type Shop, shopRules } from '../shops/index.ts'
import { dayRow, FARTHEST_DAYS, mustBeFree, windowOf } from './days.ts'

const bad = (field: string) => new AppError('BAD_INPUT', { field })
/** Time to pay. With UPI the buyer changes the app, pays, and copies a number. */
const MINUTES_TO_PAY = 30, UNPAID_AT_ONCE = 2

export type Line = { variantId: string | null; title: string; pricePaise: number; quantity: number; points: number; answers: Record<string, string> }
export type NewOrder = {
  screenKey: string; customerId: string; quoteId?: string; lines: Line[]; advancePaise: number; courierPaise: number
  day: string; hour: string | null; handover: Handover; shipTo: object | null; noticeHours: number; designFirst: boolean; steps: string[]; freshDays: number; notes: string | null
  offer?: { id: string; name: string; paise: number }
}

/** The buyer as this shop knows them. A stranger who types a proven number cannot change the name on it. */
export async function customer(db: Db, b: Body): Promise<string> {
  const row = await one<{ id: string }>(db, `insert into customers as c (store_id, phone, name) values (current_shop(), $1, $2) on conflict (store_id, phone)
    do update set name = case when c.proven_at is null then excluded.name else c.name end returning id`, [phone(b.phone), name(b.name, 'name', 60)])
  return row!.id
}
/** Where a parcel goes. `own` is the name when none is written on it. */
export function readAddress(v: unknown, own: unknown): { name: string; address: string; city: string; pincode: string } {
  const a = object(v, 'shipTo'), pincode = text(a.pincode, 'shipTo.pincode', 6)
  if (!/^[1-9]\d{5}$/.test(pincode)) throw bad('shipTo.pincode')
  return { name: name(a.name ?? own, 'shipTo.name', 60), address: text(a.address, 'shipTo.address', 300), city: name(a.city, 'shipTo.city', 60), pincode }
}
export function readHandover(b: Body, shop: Shop): { handover: Handover; shipTo: object | null } {
  const handover = oneOf(b.handover, 'handover', kindOfShop(shop.kind).handover)
  if (handover !== 'courier') return { handover, shipTo: null }
  return { handover, shipTo: readAddress(b.shipTo, b.name) }
}

/** What the buyer picked and wrote for one item, in words a person reads later, and what it adds to the price. */
function readAnswers(item: Item, shop: Shop, v: unknown): { answers: Record<string, string>; extraPaise: number } {
  const given = object(v ?? {}, 'answers'), answers: Record<string, string> = {}
  let extraPaise = 0
  for (const c of item.choices) {
    const picked = given[c.key] == null ? undefined : c.picks.find(p => p.name === given[c.key])
    if (given[c.key] != null && !picked) throw bad(`answers.${c.key}`)
    if (!picked && c.must) throw new AppError('ANSWER_NEEDED', { field: c.key, question: c.name, item: item.id })
    if (picked) { answers[c.name] = picked.name; extraPaise += picked.extraPaise }
  }
  for (const q of kindOfShop(shop.kind).questions) {
    const said = maybe(given[q.key], t => text(t, `answers.${q.key}`, q.max))
    // Words are asked only for an item that can carry them. Nobody writes on a box of brownies.
    if (!said && q.must && (q.key !== 'words' || item.takesWords)) throw new AppError('ANSWER_NEEDED', { field: q.key, question: q.name, item: item.id })
    if (said) answers[q.name] = said
  }
  return { answers, extraPaise }
}

async function readBag(db: Db, shop: Shop, b: Body, handover: Handover) {
  const bag = objects(b.items, 'items', 20, 1).map(i => ({ sizeId: uuid(i.sizeId, 'items.sizeId'), quantity: whole(i.quantity ?? 1, 'items.quantity', 1, 100), answers: i.answers }))
  const items = await itemRows(db), lines: Line[] = [], things: Bag['things'] = []
  let advancePaise = 0, courierPaise = 0, noticeHours = 0, freshDays = 60, designFirst = false, steps: string[] = []
  for (const line of bag) {
    const item = items.find(i => i.sizes.some(s => s.id === line.sizeId)), size = item?.sizes.find(s => s.id === line.sizeId)
    if (!item || !size) throw new AppError('ITEM_NOT_FOUND')
    const { answers, extraPaise } = readAnswers(item, shop, line.answers), pricePaise = size.pricePaise + extraPaise, made = size.stock === null
    if (handover === 'courier') {
      if (item.courierPaise === null) throw new AppError('NO_COURIER', { item: item.id })
      courierPaise = Math.max(courierPaise, item.courierPaise)
    }
    lines.push({ variantId: size.id, title: size.label === 'Standard' ? item.title : `${item.title}, ${size.label}`,
    pricePaise, quantity: line.quantity, points: made ? size.points : 0, answers })
    things.push({ item: item.id, paise: pricePaise * line.quantity })
    advancePaise += advanceOf(pricePaise * line.quantity, item.advancePercent ?? shop.advancePercent)
    if (!made) continue
    noticeHours = Math.max(noticeHours, item.noticeHours ?? shop.noticeHours)
    freshDays = Math.min(freshDays, item.freshDays)
    designFirst ||= item.designFirst
    if (item.steps.length > steps.length) steps = item.steps
  }
  if (courierPaise) advancePaise += advanceOf(courierPaise, shop.advancePercent)
  return { lines, things, advancePaise, courierPaise, noticeHours, freshDays, designFirst, steps }
}

const totalOf = (bag: { lines: Line[]; courierPaise: number }) => bag.lines.reduce((n, l) => n + l.pricePaise * l.quantity, 0) + bag.courierPaise

/** What the bag costs right now, with the offer that counts. Asked while the buyer is still choosing, so it books nothing. */
export async function priceOfBag(c: Call) {
  await limit(`price-ip:${c.ip}`, 600, 60)
  const found = await findShop(c.params.shop), b = c.body, who = maybe(b.phone, v => phone(v))
  if (who) await limit(`price-phone:${c.ip}`, 60, 60)         // so nobody finds out with a list of numbers who has bought here
  return inShop(found.id, async db => {
    const shop = await shopRules(db), handover = b.handover == null ? 'pickup' : oneOf(b.handover, 'handover', kindOfShop(shop.kind).handover), bag = await readBag(db, shop, b, handover)
    const customerId = who ? (await one<{ id: string }>(db, 'select id from customers where phone = $1', [who]))?.id : undefined
    const whole = totalOf(bag), allFirst = customerId !== undefined && await paysAllFirst(db, customerId)
    const { offer, no } = await offerFor(db, bag, { storeId: found.id, ip: c.ip, code: codeFrom(b.code), customerId }), saved = offer?.paise ?? 0
    return { totalPaise: whole - saved, advancePaise: allFirst ? whole - saved : firstOf(bag.advancePaise, whole, saved), savedPaise: saved,
      offer: offer?.name ?? null, code: offer?.code ?? null, no: no ?? null }
  }, true)
}
/** What is paid first. Without an offer nothing is worked out again. */
const firstOf = (advance: number, whole: number, saved: number) => saved ? advanceAfter(Math.min(whole, advance), whole, saved) : Math.min(whole, advance)

/** The owner asks this buyer for everything first, because nobody came twice. */
const paysAllFirst = async (db: Db, customerId: string) => (await one<{ pay_all_first: boolean }>(db, 'select pay_all_first from customers where id = $1', [customerId]))!.pay_all_first

/** From the bag. A second tap with the same key gives the same order. */
export async function checkout(c: Call) {
  await limit(`order-ip:${c.ip}`, 200, 60)                    // many phones in India share one address
  const found = await findShop(c.params.shop), b = c.body, screenKey = uuid(b.screenKey, 'screenKey')
  await limit(`order:${found.id}:${phone(b.phone)}`, 10, 60)
  return inShop(found.id, async db => {
    const before = await one<{ id: string }>(db, 'select id from orders where screen_key = $1', [screenKey])
    if (before) return { link: await linkTo(db, 'order', before.id) }
    // Two taps at the same moment: the second one waits here for the first, and then finds its order.
    const customerId = await customer(db, b), now = await one<{ id: string }>(db, 'select id from orders where screen_key = $1', [screenKey])
    if (now) return { link: await linkTo(db, 'order', now.id) }
    const shop = await takingOrders(db), to = readHandover(b, shop), bag = await readBag(db, shop, b, to.handover)
    const { offer } = await offerFor(db, bag, { storeId: found.id, ip: c.ip, code: codeFrom(b.code), customerId, lock: true })
    const total = totalOf(bag) - (offer?.paise ?? 0), first = await paysAllFirst(db, customerId) ? { advancePaise: totalOf(bag) } : {}
    if (b.expectedPaise !== undefined && b.expectedPaise !== total) throw new AppError('PRICE_CHANGED', { totalPaise: total })
    const id = await placeOrder(db, shop, {
      ...bag, ...first, ...to, offer, screenKey, customerId, day: day(b.day),
      hour: to.handover === 'courier' ? null : time(b.hour, 'hour'), notes: maybe(b.notes, v => text(v, 'notes', 1000)),
    })
    // They came from a link in an automatic message, so the seller can see what it brings.
    if (isUuid(b.from)) await db.query(`update orders set run_id = (select id from flow_runs where id = $2 and created_at > now() - interval '30 days') where id = $1`, [id, b.from])
    return { link: await linkTo(db, 'order', id) }
  })
}

/** The shop's rules, if it takes orders right now. They cannot change until this order is saved. */
export async function takingOrders(db: Db): Promise<Shop> {
  const shop = await shopRules(db, true)
  if (shop.status !== 'live' || shop.licenceOver || !await one(db, 'select from money_ways where is_on')) throw new AppError('NOT_TAKING_ORDERS')
  return shop
}

export async function placeOrder(db: Db, shop: Shop, o: NewOrder): Promise<string> {
  const own = await dayRow(db, o.day), { dueAt, dueTo } = windowOf(shop, o.day, o.hour, own), noticeHours = o.noticeHours && Math.max(o.noticeHours, own?.noticeHours ?? 0)
  await mustBeFree(db, o.day, o.hour)
  // With a courier the whole day counts, because it only has to leave on that day.
  if ((o.hour === null ? dueTo : dueAt).getTime() < Date.now() + noticeHours * HOUR) throw new AppError('TOO_SOON', { earliest: new Date(Date.now() + noticeHours * HOUR) })
  if (o.day > addDays(today(), FARTHEST_DAYS)) throw new AppError('TOO_FAR')
  const whole = totalOf(o), saved = o.offer?.paise ?? 0, total = whole - saved, points = o.lines.reduce((n, l) => n + l.points * l.quantity, 0)
  if (whole > MOST_PAISE) throw bad('items')
  // One after the other for one buyer, so two phones cannot open more than allowed.
  await db.query('select from customers where id = $1 for update', [o.customerId])
  if ((await one<{ n: number }>(db, `select count(*) n from orders where customer_id = $1 and state = 'pending_payment'`, [o.customerId]))!.n >= UNPAID_AT_ONCE) throw new AppError('TOO_MANY_UNPAID')

  const id = randomUUID()
  await db.query(`insert into orders (id, store_id, customer_id, ref, screen_key, quote_id, handover, ship_to, due_at, due_to, total_paise, advance_paise, courier_paise, pay_until, cancel_hours, free_until, design_first, notes, code_key, offer_id, offer_name, saved_paise)
    values ($1, current_shop(), $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, now() + make_interval(mins => $13), $14, $8::timestamptz - make_interval(hours => $14), $15, $16, $17, $18, $19, $20)`,
  [id, o.customerId, reference(), o.screenKey, o.quoteId ?? null, o.handover, o.shipTo, dueAt, dueTo, total,
  firstOf(o.advancePaise, whole, saved), o.courierPaise, MINUTES_TO_PAY, shop.cancelHours, o.designFirst, o.notes, codeKeyNo(), o.offer?.id ?? null, o.offer?.name ?? null, saved])
  for (const l of o.lines) await db.query(
    'insert into order_items (store_id, order_id, variant_id, title, price_paise, quantity, points, answers) values (current_shop(), $1, $2, $3, $4, $5, $6, $7)',
    [id, l.variantId, l.title, l.pricePaise, l.quantity, l.points, l.answers])
  await db.query('select take_stock($1)', [id])
  await db.query('select hold_day($1, $2, $3)', [id, o.day, points])
  await planWork(db, { id, dueAt, courier: o.handover === 'courier', points, freshDays: o.freshDays, steps: o.steps })
  await watchWords(db, [o.notes, ...o.lines.flatMap(l => Object.values(l.answers))], { about: id, order: id })
  await refresh(db)
  return id
}

const LETTERS = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'
/** What people say on the phone. Without letters that look alike. */
const reference = () => [...randomBytes(7)].map(x => LETTERS[x % LETTERS.length]).join('')
export const orderDay = (o: { due_at: Date }) => dayOf(o.due_at)

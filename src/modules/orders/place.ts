// Placing an order. Prices, notice and places come from the database, never from the page.
import { randomBytes, randomUUID } from 'node:crypto'
import { type Db, inShop, one } from '../../core/db.ts'
import { AppError } from '../../core/errors.ts'
import { type Body, day, maybe, MOST_PAISE, name, object, objects, oneOf, phone, text, time, uuid, whole } from '../../core/input.ts'
import { limit } from '../../core/limits.ts'
import { linkTo } from '../../core/links.ts'
import { codeKeyNo } from '../../core/secret.ts'
import { addDays, dayOf, HOUR, today } from '../../core/time.ts'
import type { Call } from '../../http/route.ts'
import { type Handover, kindOfShop } from '../../rules/kinds.ts'
import { advanceOf } from '../../rules/money.ts'
import { type Item, itemRows } from '../items/index.ts'
import { refresh } from '../news/index.ts'
import { planWork } from '../plan/index.ts'
import { findShop, type Shop, shopRules } from '../shops/index.ts'
import { FARTHEST_DAYS, windowOf } from './days.ts'

const bad = (field: string) => new AppError('BAD_INPUT', { field })
/** Time to pay. With UPI the buyer changes the app, pays, and copies a number. */
const MINUTES_TO_PAY = 30, UNPAID_AT_ONCE = 2

export type Line = { variantId: string | null; title: string; pricePaise: number; quantity: number; points: number; answers: Record<string, string> }
export type NewOrder = {
  screenKey: string; customerId: string; quoteId?: string; lines: Line[]; advancePaise: number; courierPaise: number
  day: string; hour: string | null; handover: Handover; shipTo: object | null; noticeHours: number; designFirst: boolean; steps: string[]; freshDays: number; notes: string | null
}

/** The buyer as this shop knows them. A stranger who types a proven number cannot change the name on it. */
export async function customer(db: Db, b: Body): Promise<string> {
  const row = await one<{ id: string }>(db, `insert into customers as c (store_id, phone, name) values (current_shop(), $1, $2) on conflict (store_id, phone)
    do update set name = case when c.proven_at is null then excluded.name else c.name end returning id`, [phone(b.phone), name(b.name, 'name', 60)])
  return row!.id
}
export function readHandover(b: Body, shop: Shop): { handover: Handover; shipTo: object | null } {
  const handover = oneOf(b.handover, 'handover', kindOfShop(shop.kind).handover)
  if (handover !== 'courier') return { handover, shipTo: null }
  const a = object(b.shipTo, 'shipTo'), pincode = text(a.pincode, 'shipTo.pincode', 6)
  if (!/^[1-9]\d{5}$/.test(pincode)) throw bad('shipTo.pincode')
  return { handover, shipTo: { name: name(a.name ?? b.name, 'shipTo.name', 60), address: text(a.address, 'shipTo.address', 300), city: name(a.city, 'shipTo.city', 60), pincode } }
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
    if (!said && q.must) throw new AppError('ANSWER_NEEDED', { field: q.key, question: q.name, item: item.id })
    if (said) answers[q.name] = said
  }
  return { answers, extraPaise }
}

async function readBag(db: Db, shop: Shop, b: Body, handover: Handover) {
  const bag = objects(b.items, 'items', 20, 1).map(i => ({ sizeId: uuid(i.sizeId, 'items.sizeId'), quantity: whole(i.quantity ?? 1, 'items.quantity', 1, 100), answers: i.answers }))
  const items = await itemRows(db), lines: Line[] = []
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
    advancePaise += advanceOf(pricePaise * line.quantity, item.advancePercent ?? shop.advancePercent)
    if (!made) continue
    noticeHours = Math.max(noticeHours, item.noticeHours ?? shop.noticeHours)
    freshDays = Math.min(freshDays, item.freshDays)
    designFirst ||= item.designFirst
    if (item.steps.length > steps.length) steps = item.steps
  }
  if (courierPaise) advancePaise += advanceOf(courierPaise, shop.advancePercent)
  return { lines, advancePaise, courierPaise, noticeHours, freshDays, designFirst, steps }
}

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
    const total = bag.lines.reduce((n, l) => n + l.pricePaise * l.quantity, 0) + bag.courierPaise
    if (b.expectedPaise !== undefined && b.expectedPaise !== total) throw new AppError('PRICE_CHANGED', { totalPaise: total })
    const id = await placeOrder(db, shop, {
      ...bag, ...to, screenKey, customerId, day: day(b.day),
      hour: to.handover === 'courier' ? null : time(b.hour, 'hour'), notes: maybe(b.notes, v => text(v, 'notes', 1000)),
    })
    return { link: await linkTo(db, 'order', id) }
  })
}

/** The shop's rules, if it takes orders right now. They cannot change until this order is saved. */
export async function takingOrders(db: Db): Promise<Shop> {
  const shop = await shopRules(db, true)
  if (shop.status !== 'live' || !await one(db, 'select from money_ways where is_on')) throw new AppError('NOT_TAKING_ORDERS')
  return shop
}

export async function placeOrder(db: Db, shop: Shop, o: NewOrder): Promise<string> {
  const { dueAt, dueTo } = windowOf(shop, o.day, o.hour)
  // With a courier the whole day counts, because it only has to leave on that day.
  if ((o.hour === null ? dueTo : dueAt).getTime() < Date.now() + o.noticeHours * HOUR) throw new AppError('TOO_SOON', { earliest: new Date(Date.now() + o.noticeHours * HOUR) })
  if (o.day > addDays(today(), FARTHEST_DAYS)) throw new AppError('TOO_FAR')
  const total = o.lines.reduce((n, l) => n + l.pricePaise * l.quantity, 0) + o.courierPaise, points = o.lines.reduce((n, l) => n + l.points * l.quantity, 0)
  if (total > MOST_PAISE) throw bad('items')
  // One after the other for one buyer, so two phones cannot open more than allowed.
  await db.query('select from customers where id = $1 for update', [o.customerId])
  if ((await one<{ n: number }>(db, `select count(*) n from orders where customer_id = $1 and state = 'pending_payment'`, [o.customerId]))!.n >= UNPAID_AT_ONCE) throw new AppError('TOO_MANY_UNPAID')

  const id = randomUUID()
  await db.query(`insert into orders (id, store_id, customer_id, ref, screen_key, quote_id, handover, ship_to, due_at, due_to, total_paise, advance_paise, courier_paise, pay_until, cancel_hours, free_until, design_first, notes, code_key)
    values ($1, current_shop(), $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, now() + make_interval(mins => $13), $14, $8::timestamptz - make_interval(hours => $14), $15, $16, $17)`,
  [id, o.customerId, reference(), o.screenKey, o.quoteId ?? null, o.handover, o.shipTo, dueAt, dueTo, total,
  Math.min(total, o.advancePaise), o.courierPaise, MINUTES_TO_PAY, shop.cancelHours, o.designFirst, o.notes, codeKeyNo()])
  for (const l of o.lines) await db.query(
    'insert into order_items (store_id, order_id, variant_id, title, price_paise, quantity, points, answers) values (current_shop(), $1, $2, $3, $4, $5, $6, $7)',
    [id, l.variantId, l.title, l.pricePaise, l.quantity, l.points, l.answers])
  await db.query('select take_stock($1)', [id])
  await db.query('select hold_day($1, $2, $3)', [id, o.day, points])
  await planWork(db, { id, dueAt, courier: o.handover === 'courier', points, freshDays: o.freshDays, steps: o.steps })
  await refresh(db)
  return id
}

const LETTERS = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'
/** What people say on the phone. Without letters that look alike. */
const reference = () => [...randomBytes(7)].map(x => LETTERS[x % LETTERS.length]).join('')
export const orderDay = (o: { due_at: Date }) => dayOf(o.due_at)

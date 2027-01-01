// "What would this cost?" The buyer describes it, the shop names one price, and the buyer's yes makes it an order.
import { randomUUID } from 'node:crypto'
import { type Db, did, inShop, many, one } from '../../core/db.ts'
import { AppError } from '../../core/errors.ts'
import { type Body, day, list, maybe, name, paise, text, time, uuid, whole } from '../../core/input.ts'
import { limit } from '../../core/limits.ts'
import { linkTo, openLink } from '../../core/links.ts'
import { addDays, today } from '../../core/time.ts'
import type { Call, Member } from '../../http/route.ts'
import { kindOfShop } from '../../rules/kinds.ts'
import { advanceOf } from '../../rules/money.ts'
import { may } from '../../rules/rights.ts'
import { hears, refresh, tell, watchWords } from '../news/index.ts'
import { usePhotos } from '../photos/index.ts'
import { cancelRule, findShop, shopRules } from '../shops/index.ts'
import { FARTHEST_DAYS } from './days.ts'
import { customer, placeOrder, readHandover, takingOrders } from './place.ts'

const OPEN_HOURS = 48, OPEN_AT_ONCE = 3

export async function ask(c: Call) {
  await limit(`quote-ip:${c.ip}`, 60, 60)
  const found = await findShop(c.params.shop), b = c.body, key = uuid(b.screenKey, 'screenKey')
  return inShop(found.id, async db => {
    const before = await one<{ id: string }>(db, 'select id from quotes where screen_key = $1', [key])
    if (before) return { link: await linkTo(db, 'quote', before.id) }
    const customerId = await customer(db, b), now = await one<{ id: string }>(db, 'select id from quotes where screen_key = $1', [key])      // the second of two taps
    if (now) return { link: await linkTo(db, 'quote', now.id) }
    const shop = await shopRules(db), on = day(b.day), photos = list(b.photos ?? [], 'photos', 4).map(p => uuid(p, 'photos'))
    if (shop.status !== 'live' || shop.licenceOver) throw new AppError('NOT_TAKING_ORDERS')
    if (on < today()) throw new AppError('TOO_SOON')
    if (on > addDays(today(), FARTHEST_DAYS)) throw new AppError('TOO_FAR')
    if ((await one<{ n: number }>(db, `select count(*) n from quotes where customer_id = $1 and status = 'asked'`, [customerId]))!.n >= OPEN_AT_ONCE) throw new AppError('QUESTION_OPEN')
    await usePhotos(db, photos, 'order')
    const q = await one<{ id: string }>(db,
      'insert into quotes (store_id, customer_id, offering_id, screen_key, wish, photos, wanted_on) values (current_shop(), $1, $2, $3, $4, $5, $6) returning id', 
      [customerId, maybe(b.item, v => uuid(v, 'item')), key, text(b.wish, 'wish', 1000), photos, on])
    await watchWords(db, [b.wish], { about: q!.id, quote: q!.id })
    await tell(db, 'shop', 'quote_asked', { about: q!.id, quote: q!.id })
    return { link: await linkTo(db, 'quote', q!.id) }
  })
}

const ROW = `q.id, q.status, q.wish, q.photos, q.wanted_on "wantedOn", q.title, q.total_paise "totalPaise", q.advance_paise "advancePaise", q.words, q.sent_at "sentAt", q.ends_at "endsAt", q.asked_at "askedAt"`
/** The order that came from a price. One that ended unpaid does not count: the price can be booked again while it is open. */
const BOOKED = `select id from orders where quote_id = $1 and state not in ('expired', 'cancelled')`
export async function quotePage(link: string | undefined) {
  const l = await openLink('quote', link)
  return inShop(l.storeId, async db => {
    const q = (await one(db, `select ${ROW} from quotes q where q.id = $1`, [l.id]))!, order = await one<{ id: string }>(db, BOOKED, [l.id]), shop = await shopRules(db), k = kindOfShop(shop.kind)
    const { id: _id, ...shown } = q, open = shown.status === 'sent' || (shown.status === 'accepted' && !order)
    return { ...shown, status: !open ? shown.status : shown.endsAt < new Date() ? 'ended' : 'sent', order: order ? new URL(await linkTo(db, 'order', order.id)).pathname : null,
      shop: { name: shop.name, handle: shop.handle }, handover: k.handover, questions: k.questions, cancelRule: cancelRule(shop.cancelHours) }
  })
}

/** Yes: with the day, the hour and the exact words. Then it is paid like every other order. */
export async function accept(c: Call) {
  const l = await openLink('quote', c.params.link), b = c.body
  return inShop(l.storeId, async db => {
    const shop = await takingOrders(db), q = (await one(db, 'select * from quotes where id = $1 for update', [l.id]))!
    const before = await one<{ id: string }>(db, BOOKED, [l.id])
    if (before) return { link: await linkTo(db, 'order', before.id) }
    if (!['sent', 'accepted'].includes(q.status) || q.ends_at < new Date()) throw new AppError('QUOTE_ENDED')
    const to = readHandover(b, shop), words = kindOfShop(shop.kind).questions.find(x => x.key === 'words')!
    if (!b.words) throw new AppError('ANSWER_NEEDED', { field: 'words', question: words.name })
    const id = await placeOrder(db, shop, {
      ...to, screenKey: randomUUID(), customerId: q.customer_id, quoteId: q.id, advancePaise: q.advance_paise,
      courierPaise: 0, day: day(b.day), hour: to.handover === 'courier' ? null : time(b.hour, 'hour'),
      lines: [{ variantId: null, title: q.title, pricePaise: q.total_paise, quantity: 1, points: q.points, answers: { [words.name]: text(b.words, 'words', words.max) } }],
      // The shop has named the price for this day itself. Another day needs the usual notice.
      noticeHours: day(b.day) === q.wanted_on ? 0 : shop.noticeHours, designFirst: kindOfShop(shop.kind).designFirst,
      steps: kindOfShop(shop.kind).steps[0]!.steps, freshDays: 2, notes: q.wish,
    })
    await db.query(`update quotes set status = 'accepted' where id = $1`, [q.id])
    return { link: await linkTo(db, 'order', id) }
  })
}
export async function refuse(c: Call) {
  const l = await openLink('quote', c.params.link)
  await inShop(l.storeId, async db => {
    if (!await did(db, `update quotes set status = 'refused' where id = $1 and status in ('asked', 'sent')`, [l.id])) throw new AppError('QUESTION_CLOSED')
    await tell(db, 'shop', 'quote_refused', { about: l.id, quote: l.id })
  })
  return quotePage(c.params.link)
}

// ── the shop's side ──
/** A helper sees the wish, but no amount. */
const forShop = async (db: Db, me: Member, id: string | null) => (await many(db, `select ${ROW}, q.points, c.name "buyer", ${hears('c')} "hears", (select id from chats where customer_id = q.customer_id and proven order by account_id nulls first limit 1) "chat" from quotes q join customers c on c.id = q.customer_id
  where q.store_id = current_shop() and ($1::uuid is null or q.id = $1) order by q.status = 'asked' desc, q.asked_at desc limit 50`, [id])).map(({ totalPaise, advancePaise, ...q }) => may(me.role, 'see_money') ? { ...q, totalPaise, advancePaise } : q)
export const quotes = (me: Member) => inShop(me.storeId, db => forShop(db, me, null), true)
export const quote = (me: Member, id: string) => inShop(me.storeId, async db => {
  const q = (await forShop(db, me, id))[0]
  if (!q) throw new AppError('NOT_FOUND')
  return q
}, true)
/** The shop has read the wish and decided, so nothing about it rings any more. */
const answered = (db: Db, me: Member, id: string) => db.query(
  `update notices set done_at = now(), done_by = $2 where event in ('quote_asked', 'hurt') and about_id = $1 and done_at is null`, [id, me.userId])
export const sendPrice = (me: Member, id: string, b: Body) => inShop(me.storeId, async db => {
  const total = paise(b.totalPaise, 'totalPaise'), shop = await shopRules(db), advance = advanceOf(total, maybe(b.advancePercent, v => whole(v, 'advancePercent', 25, 100)) ?? shop.advancePercent)
  if (!await did(db, `update quotes set status = 'sent', title = $2, total_paise = $3, advance_paise = $4, points = $5, words = $6, sent_at = now(), ends_at = now() + make_interval(hours => $7) where id = $1 and status = 'asked'`,
    [id, name(b.title, 'title'), total, advance, whole(b.points ?? 1, 'points', 0, 100),
    maybe(b.words, v => text(v, 'words', 500)), OPEN_HOURS])) throw new AppError('QUOTE_FROZEN')
  await answered(db, me, id)
  await tell(db, 'buyer', 'quote_sent', { about: id, quote: id })
  await refresh(db)
  return (await forShop(db, me, id))[0]
})
/** "Sorry, not this time." */
export const noPrice = (me: Member, id: string) => inShop(me.storeId, async db => {
  if (!await did(db, `update quotes set status = 'ended' where id = $1 and status in ('asked', 'sent')`, [id])) throw new AppError('QUESTION_CLOSED')
  await answered(db, me, id)
  await refresh(db)
  await refresh(db, id)
  return { ok: true }
})

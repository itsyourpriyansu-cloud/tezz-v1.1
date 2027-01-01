// What the shop does with an order: look, work, show a design, hand over.
import { type Db, did, inShop, many, one } from '../../core/db.ts'
import { AppError } from '../../core/errors.ts'
import { type Body, day, maybe, oneOf, paise, text, typed, uuid, whole } from '../../core/input.ts'
import { limit } from '../../core/limits.ts'
import { today } from '../../core/time.ts'
import { pickupCode, same } from '../../core/secret.ts'
import type { Member } from '../../http/route.ts'
import { kindOfShop } from '../../rules/kinds.ts'
import { may } from '../../rules/rights.ts'
import { hears, refresh, tell } from '../news/index.ts'
import { usePhotos } from '../photos/index.ts'
import { tasksOf } from '../plan/index.ts'
import { type Actor, actAs, addToStory, lockOrder, type Locked } from './common.ts'
import { leftOf, LIVE, stageOf } from './page.ts'

/** Every task of an order, however far away its day is. */
const FARTHEST = '2099-12-31'
export const actor = (me: Member): Actor => ({ who: 'shop', person: me.userId })
/** Does one thing with an order, tells the open pages, and shows the order as it is now. */
export const change = (me: Member, id: string, states: readonly string[], work: (db: Db, o: Locked) => Promise<unknown>) => inShop(me.storeId, async db => {
  const o = await lockOrder(db, id, states)
  await work(db, o)
  await refresh(db)
  await refresh(db, id)
  return detail(db, me, id)
})

const GROUPS = { open: LIVE, unpaid: ['pending_payment'], done: ['handed_over'], ended: ['cancelled', 'expired'], past: ['handed_over', 'cancelled', 'expired'] }
const LINE = `o.id, o.ref, o.state, o.due_at "due", o.due_to "until", o.handover, c.name "buyer", (select string_agg(title || case when quantity > 1 then ' × ' || quantity else '' end, ', ' order by title) from order_items where order_id = o.id) "item"`

export const list = (me: Member, query: URLSearchParams) => inShop(me.storeId, async db => {
  const show = oneOf(query.get('show') ?? 'open', 'show', ['open', 'unpaid', 'done', 'ended', 'past']), money = may(me.role, 'see_money')
  const page = whole(Number(query.get('page') ?? 1), 'page', 1, 1000), outside = maybe(query.get('outside'), v => day(v, 'outside')), find = query.get('find')?.trim().slice(0, 40) || null
  const soonest = show === 'open' || show === 'unpaid'
  const rows = await many(db, `select ${LINE}, o.total_paise - o.paid_paise - o.cash_paise "leftPaise"${money ? ', o.total_paise "totalPaise"' : ''} from orders o join customers c on c.id = o.customer_id
    where o.store_id = current_shop() and o.state = any($1) and ($3::text is null or o.ref = upper($3) or c.name ilike '%' || $4 || '%' or exists (select from order_items i where i.order_id = o.id and i.title ilike '%' || $4 || '%'))
      and ($5::date is null or (o.due_at at time zone 'Asia/Kolkata')::date not between $6 and $5) order by o.due_at ${soonest ? '' : 'desc'}, o.id limit 31 offset $2`, [GROUPS[show], (page - 1) * 30, find, find?.replace(/[\\%_]/g, '\\$&') ?? null, outside, today()])
  return { orders: rows.slice(0, 30), more: rows.length > 30 }
}, true)

export const show = (me: Member, id: string) => inShop(me.storeId, db => detail(db, me, id), true)
/** Everything about one order, except the pickup code: the shop has to hear that from the buyer. A helper sees what is left to pay, and no other amount. */
async function detail(db: Db, me: Member, id: string) {
  const money = may(me.role, 'see_money')
  const o = await one(db, `select ${LINE}, o.total_paise, o.advance_paise, o.courier_paise, o.saved_paise, o.offer_name, o.paid_paise, o.cash_paise, o.pay_until, o.ship_to, o.tracking, o.notes, o.design_first, o.design_ok_at, o.cancel_reason, o.cancelled_by, o.checked_at, o.created_at, c.id buyer_id, c.phone, ${hears('c')} hears, s.kind,
      (select id from chats where from_order = o.id or (proven and customer_id = o.customer_id) order by from_order = o.id desc nulls last limit 1) "chat", (select photos from quotes where id = o.quote_id) "wishPhotos", (select wish from quotes where id = o.quote_id) "wish"
    from orders o join customers c on c.id = o.customer_id join stores s on s.id = o.store_id where o.id = $1`, [id])
  if (!o) throw new AppError('ORDER_NOT_FOUND')
  const left = leftOf(o), words = kindOfShop(o.kind).questions.find(q => q.key === 'words')?.name ?? null
  return {
    id, ref: o.ref, state: o.state, stage: stageOf(o), due: o.due, until: o.until, handover: o.handover, shipTo: o.ship_to,
    tracking: o.tracking, notes: o.notes, buyer: { id: o.buyer_id, name: o.buyer, phone: o.phone, hears: o.hears }, chat: o.chat,
    said: o.chat ? await one(db, `select m.who, m.body "words", m.at from messages m where m.chat_id = $1 order by m.seq desc limit 1`, [o.chat]) ?? null : null, wish: o.wish, wishPhotos: o.wishPhotos ?? [],
    bookedAt: o.created_at, payUntil: o.state === 'pending_payment' ? o.pay_until : null, checkedByBuyer: o.checked_at,
    cancelReason: o.cancel_reason, cancelledBy: o.cancelled_by, leftPaise: left,
    items: await many(db, `select title, quantity, answers - coalesce($2, '') "answers", answers->>$2 "words"${money ? ', price_paise "pricePaise"' : ''} from order_items where order_id = $1 order by title`, [id, words]),
    work: await many(db, `select id, step, name, work_on "day", first_on "first", last_on "last", fixed, done_at is not null "done" from order_work where order_id = $1 order by step`, [id]),
    tasks: await tasksOf(db, today(), FARTHEST, id),
    design: o.design_first ? { ok: o.design_ok_at !== null } : null,
    questions: {
      date: await one(db, `select q.id, q.new_due_at "due", q.reason, q.asked_at "at", q.ends_at "endsAt", person_name(q.asked_by) "by" from date_questions q where q.order_id = $1 and q.status = 'asked'`, [id]) ?? null,
      price: money ? await one(db, `select id, new_total_paise "totalPaise", reason from price_changes where order_id = $1 and status = 'asked'`, [id]) ?? null : null,
      change: await one(db, `select id, field, becomes, new_due_at "due" from order_changes where order_id = $1 and status = 'asked'`, [id]) ?? null,
    },
    changes: await many(db, 'select field, was, becomes, status, asked_at "at" from order_changes where order_id = $1 order by asked_at', [id]),
    story: await many(db, `select e.kind, e.who, person_name(e.person) "person", e.data${money ? '' : ` - 'paise'`} "data", e.photo, e.at from order_events e where e.order_id = $1 order by e.id`, [id]),
    review: await one(db, 'select stars, words, reply from reviews where order_id = $1', [id]) ?? null,
    money: money ? {
      totalPaise: o.total_paise, advancePaise: o.advance_paise, courierPaise: o.courier_paise, paidPaise: o.paid_paise, cashPaise: o.cash_paise, savedPaise: o.saved_paise, offer: o.offer_name,
      payments: await many(db, `select p.id, p.purpose, p.paise, p.status, p.way, p.buyer_ref "ref", p.paid_at "at", (select jsonb_build_object('id', r.id, 'paise', r.paise, 'status', r.status) from refunds r where r.payment_id = p.id) "refund" from payments p where p.order_id = $1 and p.status <> 'open' order by p.opened_at`, [id]),
    } : null,
  }
}

/** Starts the work, or says it is ready. A photo of the finished thing is shown to the buyer. */
export const step = (me: Member, id: string, b: Body) => change(me, id, ['confirmed', 'in_progress'], async (db, o) => {
  const to = oneOf(b.to, 'to', ['in_progress', 'ready']), photo = maybe(b.photo, v => uuid(v, 'photo'))
  if (photo) await usePhotos(db, [photo], 'order')
  await actAs(db, actor(me))
  await db.query('update orders set state = $2 where id = $1', [id, to])
  if (photo) await addToStory(db, id, actor(me), 'photo', {}, photo)
  if (to !== 'ready') return
  await db.query('update order_work set done_at = now() where order_id = $1 and done_at is null', [id])
  await tell(db, 'buyer', 'ready', { about: id, order: o.id })
})

export const showDesign = (me: Member, id: string, b: Body) => change(me, id, ['confirmed'], async (db, o) => {
  if (!o.design_first || o.design_ok_at) throw new AppError('BAD_ORDER_STEP')
  const photo = uuid(b.photo, 'photo')
  await usePhotos(db, [photo], 'order')
  await addToStory(db, id, actor(me), 'design', { words: maybe(b.words, v => text(v, 'words', 500)) }, photo)
  await tell(db, 'buyer', 'design_ready', { about: photo, order: id })
})

/** Cash in the hand, or from the buyer's hand later. Only as much as is left. */
export const cash = (me: Member, id: string, b: Body) => change(me, id, LIVE, async (db, o) => {
  const amount = paise(b.paise, 'paise'), left = leftOf(o)
  // The page sends what it showed. So a double tap is not counted twice.
  if (b.leftPaise !== left) throw new AppError('ORDER_CHANGED')
  if (amount > left) throw new AppError('MORE_THAN_LEFT', { leftPaise: left })
  await db.query('update orders set cash_paise = cash_paise + $2 where id = $1', [id, amount])
  await addToStory(db, id, actor(me), 'cash', { paise: amount })
})

/**
 * In person the buyer, or their driver, reads out four digits. By courier there is a number of the parcel.
 * `known`: the phone is empty or the link is lost, and the owner knows the person. It stands in the story for ever.
 */
export async function handOver(me: Member, id: string, b: Body) {
  const known = b.known === true
  if (known && !may(me.role, 'change_deal')) throw new AppError('OWNER_ONLY')
  if (b.tracking === undefined && !known) {
    await limit(`pickup:${id}`, 5, 15)                       // four digits must not be found by trying
    await limit(`pickup-day:${id}`, 20, 1440)
  }
  return change(me, id, ['ready'], async (db, o) => {
    if (leftOf(o) > 0) throw new AppError('BALANCE_DUE', { leftPaise: leftOf(o) })
    if (o.handover === 'courier') {
      const tracking = text(b.tracking, 'tracking', 60)
      if (!/^[A-Za-z0-9 -]{5,60}$/.test(tracking)) throw new AppError('BAD_INPUT', { field: 'tracking' })
      await db.query('update orders set tracking = $2 where id = $1', [id, tracking])
      await tell(db, 'buyer', 'sent', { about: id, order: id })
    } else if (known) await addToStory(db, id, actor(me), 'no_code')
    else if (!same(typed(b.code), pickupCode(id, o.code_key))) throw new AppError('WRONG_CODE')
    await actAs(db, actor(me))
    await db.query(`update orders set state = 'handed_over' where id = $1`, [id])
  })
}

export const replyReview = (me: Member, id: string, b: Body) => inShop(me.storeId, async db => {
  if (!await did(db, 'update reviews set reply = $2 where order_id = $1', [id, text(b.reply, 'reply', 500)])) throw new AppError('NOT_FOUND')
  return { ok: true }
})

// What a buyer does with an order after placing it. Every address starts with the private link.
import { randomUUID } from 'node:crypto'
import { type Db, did, inShop, many, one, pool } from '../../core/db.ts'
import { AppError } from '../../core/errors.ts'
import { type Body, day, maybe, oneOf, phone, text, time, uuid, whole, yes } from '../../core/input.ts'
import { limit } from '../../core/limits.ts'
import { linkTo, type Opened, openLink } from '../../core/links.ts'
import { addDays, clockOf, dayOf, HOUR, today } from '../../core/time.ts'
import type { Call, Person } from '../../http/route.ts'
import { kindOfShop } from '../../rules/kinds.ts'
import { refresh, tell, watchWords } from '../news/index.ts'
import { checkCode, sendCode } from '../people/index.ts'
import { usePhotos } from '../photos/index.ts'
import { shopRules } from '../shops/index.ts'
import { type Actor, addToStory, endOrder, lockOrder, newestLine } from './common.ts'
import { dayRow, FARTHEST_DAYS, mustBeFree, rebook, windowOf } from './days.ts'
import { replan } from './deal.ts'
import { canCancel, CHANGED_SINCE, LIVE, pageOf, REPORT_HOURS } from './page.ts'

const BUYER: Actor = { who: 'buyer' }
/** Does one thing with the order behind the link, then shows the order as it is now. */
const act = (work: (db: Db, l: Opened, b: Body, c: Call) => Promise<unknown>) => async (c: Call) => {
  const l = await openLink('order', c.params.link)
  await limit(`order-act:${l.id}`, 60, 60)
  await inShop(l.storeId, async db => {
    await work(db, l, c.body, c)
    await watchWords(db, Object.values(c.body), { about: randomUUID(), order: l.id })
    await refresh(db)
    await refresh(db, l.id)
  })
  return pageOf(l)
}

export const cancel = act(async (db, l, b) => {
  const o = await lockOrder(db, l.id, ['pending_payment', 'confirmed', 'in_progress', 'ready'])
  if (!canCancel(o)) throw new AppError('TOO_LATE_TO_CANCEL')
  await endOrder(db, o, BUYER, maybe(b.reason, v => text(v, 'reason', 300)) ?? 'changed their mind')
  if (o.state !== 'pending_payment') await tell(db, 'shop', 'buyer_cancelled', { about: l.id, order: l.id })
})

/** New words count at once. Another hour or anything else needs the shop's yes. All of it ends when the work starts. */
export const change = act(async (db, l, b) => {
  const o = await lockOrder(db, l.id, ['confirmed', 'in_progress', 'ready'])
  if (o.state !== 'confirmed') throw new AppError('TOO_LATE_TO_CHANGE')
  const field = oneOf(b.field, 'field', ['words', 'hour', 'other'])
  if (field === 'words') return changeWords(db, o.id, o.design_ok_at, b)
  if (await one(db, `select from order_changes where order_id = $1 and status = 'asked'`, [l.id])) throw new AppError('QUESTION_OPEN')
  const w = field === 'hour' ? windowOf(await shopRules(db), day(b.day), time(b.hour, 'hour'), await dayRow(db, day(b.day))) : null
  if (w) await mustBeFree(db, dayOf(w.dueAt), clockOf(w.dueAt))
  if (w && w.dueAt.getTime() === o.due_at.getTime()) throw new AppError('SAME_DATE')
  if (w && w.dueAt.getTime() < Date.now()) throw new AppError('TOO_SOON')
  if (w && dayOf(w.dueAt) > addDays(today(), FARTHEST_DAYS)) throw new AppError('TOO_FAR')
  const made = await one<{ id: string }>(db, `insert into order_changes (store_id, order_id, field, was, becomes, new_due_at, status) values (current_shop(), $1, $2, $3, $4, $5, 'asked') returning id`,
    [l.id, field, w ? o.due_at.toISOString() : null, w ? w.dueAt.toISOString() : text(b.text, 'text', 500), w?.dueAt ?? null])
  await tell(db, 'shop', 'change_asked', { about: made!.id, order: l.id })
})
async function changeWords(db: Db, orderId: string, designOk: Date | null, b: Body) {
  const question = kindOfShop((await shopRules(db)).kind).questions.find(q => q.key === 'words')!, becomes = text(b.text, 'text', question.max)
  const items = await many<{ id: string; was: string | null }>(db, 'select id, answers->>$2 was from order_items where order_id = $1 order by title', [orderId, question.name])
  const item = b.item == null ? items.find(i => i.was !== null) : items[whole(b.item, 'item', 0, 20)]
  if (!item || item.was === null) throw new AppError('BAD_INPUT', { field: 'item' })
  await db.query('update order_items set answers = jsonb_set(answers, array[$2], to_jsonb($3::text)) where id = $1', [item.id, question.name, becomes])
  // A yes to a design was a yes to the old words.
  if (designOk) await db.query('update orders set design_ok_at = null where id = $1', [orderId])
  const made = await one<{ id: string }>(db, `insert into order_changes (store_id, order_id, field, was, becomes, status, answered_at) values (current_shop(), $1, 'words', $2, $3, 'yes', now()) returning id`, [orderId, item.was, becomes])
  await tell(db, 'shop', 'words_changed', { about: made!.id, order: orderId })
}

/** "Sunday instead of Saturday?" Yes, no, or, if the owner offered it, "cancel, and all my money back". */
export const answerDate = act(async (db, l, b) => {
  const answer = oneOf(b.answer, 'answer', ['yes', 'no', 'cancel']), o = await lockOrder(db, l.id, LIVE)
  const q = await one(db, `select * from date_questions where id = $1 and order_id = $2 and status = 'asked' and ends_at > now()`, [uuid(b.question, 'question'), l.id])
  if (!q || (answer === 'cancel' && !q.can_cancel)) throw new AppError('QUESTION_CLOSED')
  await db.query('update date_questions set status = $2 where id = $1', [q.id, answer === 'yes' ? 'yes' : 'no'])
  const oldDay = dayOf(o.due_at), newDay = dayOf(q.new_due_at)
  if (answer === 'yes') {
    await rebook(db, l.id, q.new_due_at, q.new_due_to, oldDay, newDay)
    await replan(db, l.id)
  }
  if (answer === 'no' && newDay !== oldDay) await db.query('select free_day($1, $2)', [l.id, newDay])
  await addToStory(db, l.id, BUYER, `date_${answer}`, { from: o.due_at, to: q.new_due_at })
  if (answer === 'cancel') await endOrder(db, o, BUYER, 'the new date does not fit')
  await tell(db, 'shop', answer === 'yes' ? 'date_yes' : answer === 'no' ? 'date_no' : 'buyer_cancelled', { about: answer === 'cancel' ? l.id : q.id, order: l.id })
})

export const answerPrice = act(async (db, l, b) => {
  await lockOrder(db, l.id, LIVE)
  const id = uuid(b.question, 'question'), agreed = yes(b.yes, 'yes')
  if (!await one(db, `select from price_changes where id = $1 and order_id = $2 and status = 'asked'`, [id, l.id])) throw new AppError('QUESTION_CLOSED')
  await db.query('select answer_price($1, $2)', [id, agreed])
  await addToStory(db, l.id, BUYER, agreed ? 'price_yes' : 'price_no')
  await tell(db, 'shop', agreed ? 'price_yes' : 'price_no', { about: id, order: l.id })
})

export const answerDesign = act(async (db, l, b) => {
  const o = await lockOrder(db, l.id, ['confirmed']), good = yes(b.yes, 'yes')
  const shown = await one<{ id: number }>(db, `select max(id) id from order_events where order_id = $1 and kind = 'design'`, [l.id])
  // The yes has to be for the newest design, not for one that was open on an old page.
  // And words that changed after it are not in it.
  const newer = await one(db, `select ${CHANGED_SINCE} from order_events e where e.id = $1`, [shown?.id ?? 0])
  if (!o.design_first || o.design_ok_at || !shown?.id || shown.id !== b.design || newer?.changed) throw new AppError('QUESTION_CLOSED')
  await addToStory(db, l.id, BUYER, good ? 'design_yes' : 'design_no', good ? {} : { words: text(b.text, 'text', 500) })
  if (good) await db.query('update orders set design_ok_at = now() where id = $1', [l.id])
  await tell(db, 'shop', good ? 'design_yes' : 'design_no', { about: await newestLine(db, l.id), order: l.id })
})

export const allRight = act(async (db, l) => {
  await lockOrder(db, l.id, ['confirmed'])
  await db.query('update orders set checked_at = now() where id = $1', [l.id])
  await addToStory(db, l.id, BUYER, 'checked')
})

/** Something is wrong, within a day. Somebody who feels ill always comes first, and the answer is never written by a machine. */
export const report = act(async (db, l, b) => {
  const o = await lockOrder(db, l.id, ['handed_over'])
  await limit(`report:${l.id}`, 10, 1440)
  if (Date.now() - o.state_at.getTime() > REPORT_HOURS * HOUR) throw new AppError('TOO_LATE_TO_CHANGE')
  const ill = yes(b.ill ?? false, 'ill'), photo = maybe(b.photo, v => uuid(v, 'photo'))
  if (photo) await usePhotos(db, [photo], 'order')
  await addToStory(db, l.id, BUYER, ill ? 'ill' : 'problem', { words: text(b.text, 'text', 1000) }, photo)
  await tell(db, 'shop', ill ? 'danger' : 'problem', { about: await newestLine(db, l.id), order: l.id })
})

export const review = act(async (db, l, b) => {
  const o = await lockOrder(db, l.id, ['handed_over', 'confirmed', 'in_progress', 'ready'])
  if (o.state !== 'handed_over') throw new AppError('NOT_FINISHED_YET')
  if (!await did(db,
    'insert into reviews (order_id, store_id, stars, words) values ($1, current_shop(), $2, $3) on conflict (order_id) do nothing',
    [l.id, whole(b.stars, 'stars', 1, 5), maybe(b.words, v => text(v, 'words', 1000)) ?? ''])) throw new AppError('ALREADY_REVIEWED')
  await tell(db, 'shop', 'review', { about: l.id, order: l.id })
})

// ── WhatsApp, and a lost link ──
const phoneOf = (l: Opened) => inShop(l.storeId, async db => (await one<{ phone: string }>(db,
  'select c.phone from orders o join customers c on c.id = o.customer_id where o.id = $1', [l.id]))!.phone, true)
export async function askUpdates(c: Call) {
  const to = await phoneOf(await openLink('order', c.params.link))
  return { sentTo: to.slice(-4), ask: await sendCode(to, 'updates', c.ip, 'buyer') }
}
/** The code shows that the number is theirs, and that they want this. */
export async function allowUpdates(c: Call) {
  const l = await openLink('order', c.params.link), from = await phoneOf(l)
  await checkCode(from, 'updates', c.body, c.ip)
  await pool.query('select prove_phone($1)', [from])
  await inShop(l.storeId, db => db.query('update customers set updates_at = now(), stopped_at = null where phone = $1', [from]))
  return pageOf(l)
}
export async function stopUpdates(c: Call) {
  const l = await openLink('order', c.params.link), from = await phoneOf(l)
  await inShop(l.storeId, db => db.query('update customers set stopped_at = now() where phone = $1', [from]))
  return pageOf(l)
}
/** The link goes to the number on the order. The page always says the same, so nobody can find out which orders exist. */
export async function lostLink(c: Call) {
  const from = phone(c.body.phone), ref = text(c.body.ref, 'ref', 12).toUpperCase()
  await limit(`lost:${from}`, 3, 1440)
  await limit(`lost-ip:${c.ip}`, 60, 1440)
  const o = await one(pool, 'select * from order_by_ref($1, $2)', [ref, from])
  if (o) await inShop(o.store_id, async db => {
    await db.query(`delete from notices where event = 'lost_link' and about_id = $1`, [o.order_id])
    await tell(db, 'buyer', 'lost_link', { about: o.order_id, order: o.order_id })
  })
  return { ok: true }
}
/** All orders of a proven number, in every shop, each with its link. */
export async function myOrders(me: Person) {
  const rows = await many<{ store_id: string; order_id: string } & Record<string, unknown>>(pool, 'select * from orders_of($1)', [me.id]), links = new Map<string, string>()
  for (const [shop, own] of Map.groupBy(rows, o => o.store_id)) {
    await inShop(shop, async db => { for (const o of own) links.set(o.order_id, new URL(await linkTo(db, 'order', o.order_id)).pathname) })
  }
  return rows.map(o => ({ ref: o.ref, state: o.state, due: o.due_at, shop: o.shop, handle: o.handle, title: o.title, link: links.get(o.order_id) }))
}

// Changing what was agreed: the date, the price, or the whole order. The buyer's yes is needed, and silence is never a yes.
import { type Db, inShop, one } from '../../core/db.ts'
import { AppError } from '../../core/errors.ts'
import { type Body, day, maybe, paise, text, time, uuid, yes } from '../../core/input.ts'
import { addDays, clockOf, dayOf, HOUR, today } from '../../core/time.ts'
import type { Member } from '../../http/route.ts'
import { may } from '../../rules/rights.ts'
import { refresh, tell } from '../news/index.ts'
import { planWork } from '../plan/index.ts'
import { shopRules } from '../shops/index.ts'
import { addToStory, endOrder, type Locked } from './common.ts'
import { dayRow, FARTHEST_DAYS, lockDaysOf, rebook, windowOf } from './days.ts'
import { LIVE } from './page.ts'
import { actor, change } from './seller.ts'

const ANSWER_HOURS = 24, REFUND_DAYS = 7

/** Keeps a place on the new day while the old one stays promised. Owner and helper may ask. Two boxes are for the owner alone. */
export const askDate = (me: Member, id: string, b: Body) => change(me, id, LIVE, async (db, o) => {
  const canCancel = yes(b.canCancel ?? false, 'canCancel'), agreed = yes(b.agreed ?? false, 'agreed')
  if ((canCancel || agreed) && !may(me.role, 'change_deal')) throw new AppError('OWNER_ONLY')
  const w = windowOf(await shopRules(db), day(b.day), o.handover === 'courier' ? null : time(b.hour, 'hour'), await dayRow(db, day(b.day))), oldDay = dayOf(o.due_at), newDay = dayOf(w.dueAt)
  if (w.dueAt.getTime() === o.due_at.getTime()) throw new AppError('SAME_DATE')
  if (w.dueTo.getTime() < Date.now()) throw new AppError('TOO_SOON')
  if (newDay > addDays(today(), FARTHEST_DAYS)) throw new AppError('TOO_FAR')
  const reason = maybe(b.reason, v => text(v, 'reason', 300))
  await lockDaysOf(db, id, newDay)
  await closeDateQuestion(db, o)
  if (agreed) {
    // They spoke on the phone. The buyer still gets one message with the new date.
    await rebook(db, id, w.dueAt, w.dueTo, oldDay, newDay)
    await replan(db, id)
    await addToStory(db, id, actor(me), 'date_agreed', { from: o.due_at, to: w.dueAt })
    const about = await one<{ id: string }>(db, 'select md5($1 || $2)::uuid id', [id, w.dueAt.toISOString()])
    return tell(db, 'buyer', 'date_moved', { about: about!.id, order: id })
  }
  if (newDay !== oldDay) await db.query(`select hold_day($1, $2, case when $3 then 0 else coalesce((select points from day_holds where order_id = $1 order by day limit 1), 0) end)`, [id, newDay, o.state === 'ready'])
  const q = await one<{ id: string }>(db, `insert into date_questions (store_id, order_id, new_due_at, new_due_to, reason, asked_by, can_cancel, ends_at) values (current_shop(), $1, $2, $3, $4, $5, $6, least(now() + make_interval(hours => $7), $8)) returning id`,
    [id, w.dueAt, w.dueTo, reason, me.userId, canCancel, ANSWER_HOURS, new Date(Math.min(w.dueTo.getTime(), Math.max(o.due_at.getTime(), Date.now() + HOUR)))])
  await addToStory(db, id, actor(me), 'date_asked', { from: o.due_at, to: w.dueAt, reason })
  return tell(db, 'buyer', 'date_asked', { about: q!.id, order: id })
})
/** The shop does not want another date any more. The promised one stays, and the kept place goes back. */
export const dropDate = (me: Member, id: string) => change(me, id, LIVE, async (db, o) => {
  if (await closeDateQuestion(db, o)) await addToStory(db, id, actor(me), 'date_back', {})
})
/** A new question replaces the old one, and its place goes back. */
async function closeDateQuestion(db: Db, o: Locked): Promise<boolean> {
  const q = await one<{ new_due_at: Date }>(db, `update date_questions set status = 'replaced' where order_id = $1 and status = 'asked' returning new_due_at`, [o.id])
  if (q && dayOf(q.new_due_at) !== dayOf(o.due_at)) await db.query('select free_day($1, $2)', [o.id, dayOf(q.new_due_at)])
  return !!q
}
/** The promised day changed, so the steps that are not done look for new days. */
export async function replan(db: Db, id: string) {
  const o = await one(db, `select o.due_at, o.handover, (select coalesce(sum(points * quantity), 0) from order_items where order_id = o.id) points, (select array_agg(name order by step) from order_work where order_id = o.id) steps,
    coalesce((select min(f.fresh_days) from order_items i join offering_variants v on v.id = i.variant_id join offerings f on f.id = v.offering_id where i.order_id = o.id and i.points > 0), 2) fresh from orders o where o.id = $1`, [id])
  if (o?.steps) await planWork(db, { id, dueAt: o.due_at, courier: o.handover === 'courier', points: o.points, freshDays: o.fresh, steps: o.steps })
}

export const askPrice = (me: Member, id: string, b: Body) => change(me, id, LIVE, async (db, o) => {
  const total = paise(b.totalPaise, 'totalPaise')
  if (total === o.total_paise) throw new AppError('SAME_PRICE')
  if (total < o.paid_paise + o.cash_paise) throw new AppError('BELOW_PAID')
  await db.query(`update price_changes set status = 'replaced' where order_id = $1 and status = 'asked'`, [id])
  const q = await one<{ id: string }>(db,
    'insert into price_changes (store_id, order_id, new_total_paise, reason) values (current_shop(), $1, $2, $3) returning id', [id, total, text(b.reason, 'reason', 300)])
  await addToStory(db, id, actor(me), 'price_asked', { paise: total })
  await tell(db, 'buyer', 'price_asked', { about: q!.id, order: id })
})

/** The buyer wants another hour, or something else. */
export const answerChange = (me: Member, id: string, b: Body) => change(me, id, LIVE, async (db, o) => {
  const good = yes(b.yes, 'yes'), q = await one(db, `update order_changes set status = $3, answered_at = now() where id = $1 and order_id = $2 and status = 'asked' returning id, field, becomes, new_due_at`, [uuid(b.question, 'question'), id, good ? 'yes' : 'no'])
  if (!q) throw new AppError('QUESTION_CLOSED')
  if (good && q.new_due_at) {
    const w = windowOf(await shopRules(db), dayOf(q.new_due_at), clockOf(q.new_due_at), await dayRow(db, dayOf(q.new_due_at)))
    await rebook(db, id, w.dueAt, w.dueTo, dayOf(o.due_at), dayOf(w.dueAt))
    await replan(db, id)
  }
  await addToStory(db, id, actor(me), good ? 'change_yes' : 'change_no', { field: q.field, becomes: q.becomes })
  await tell(db, 'buyer', good ? 'change_yes' : 'change_no', { about: q.id, order: id })
})

export const cancel = (me: Member, id: string, b: Body) => change(me, id, ['pending_payment', ...LIVE], async (db, o) => {
  await endOrder(db, o, actor(me), text(b.reason, 'reason', 300))
  await tell(db, 'buyer', 'cancelled', { about: id, order: id })
})

/** Nobody came. After closing time of the promised day the owner may end it, and keeps what was paid first, or gives a part of that back. The rest goes back, in cash too. */
export const notCollected = (me: Member, id: string, b: Body = {}) => change(me, id, ['ready'], async (db, o) => {
  const from = new Date(o.due_to.getTime() + 24 * HOUR)
  if (from.getTime() > Date.now()) throw new AppError('TOO_EARLY', { from })
  if (o.handover === 'courier') throw new AppError('BAD_ORDER_STEP')
  const part = maybe(b.backPaise, v => paise(v, 'backPaise')), reason = maybe(b.reason, v => text(v, 'reason', 300))
  await endOrder(db, o, actor(me), reason ?? 'not collected', 'not_collected')
  if (part) {
    const p = await one<{ id: string; paise: number; way: string }>(db, `select id, paise, way from payments where order_id = $1 and status = 'paid' and purpose = 'advance' order by paid_at limit 1`, [id])
    if (!p || part > p.paise) throw new AppError('MORE_THAN_PAID', { paidPaise: p?.paise ?? 0 })
    await db.query(`select give_back($1, $2, 'not_collected')`, [p.id, part])
    if (p.way === 'upi') await tell(db, 'owner', 'give_back', { about: p.id, order: id })
  }
  await tell(db, 'buyer', 'cancelled', { about: id, order: id })
})

/** Something was wrong with it. A part, or all, of one payment goes back, once, within a week. */
export const partBack = (me: Member, paymentId: string, b: Body) => inShop(me.storeId, async db => {
  const amount = paise(b.paise, 'paise'), p = await one(db, `select p.paise, p.way, o.id order_id, o.state, o.state_at from payments p join orders o on o.id = p.order_id where p.id = $1 and p.status = 'paid' for update of o`, [paymentId])
  if (!p) throw new AppError('PAYMENT_NOT_FOUND')
  if (p.state !== 'handed_over' || Date.now() - p.state_at.getTime() > REFUND_DAYS * 24 * HOUR) throw new AppError('TOO_LATE_TO_REFUND')
  if (amount > p.paise) throw new AppError('MORE_THAN_PAID', { paidPaise: p.paise })
  if (!(await one<{ made: string | null }>(db, `select give_back($1, $2, 'part') made`, [paymentId, amount]))!.made) throw new AppError('REFUND_ONCE')
  await addToStory(db, p.order_id, actor(me), 'part_back', { paise: amount })
  if (p.way === 'upi') await tell(db, 'owner', 'give_back', { about: paymentId, order: p.order_id })
  await refresh(db)
  return { ok: true }
})

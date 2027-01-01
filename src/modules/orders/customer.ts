// One buyer as this shop knows them: what they ordered, where they wrote, and the shop's own note. No other shop sees any of it.
import { did, inShop, many, one } from '../../core/db.ts'
import { AppError } from '../../core/errors.ts'
import { type Body, maybe, text, yes } from '../../core/input.ts'
import type { Member } from '../../http/route.ts'
import { may } from '../../rules/rights.ts'
import { hears, refresh } from '../news/index.ts'

export const buyerPage = (me: Member, id: string) => inShop(me.storeId, async db => {
  const money = may(me.role, 'see_money')
  const c = await one(db, `select c.id, c.name, c.phone, c.note, c.pay_all_first "allFirst", ${hears('c')} "hears" from customers c where c.id = $1`, [id])
  if (!c) throw new AppError('NOT_FOUND')
  const sums = (await one<{ orders: number; missed: number; paidPaise: number; since: Date | null }>(db, `select count(*) filter (where state not in ('pending_payment', 'expired', 'cancelled')) "orders", count(*) filter (where cancelled_by = 'not_collected') "missed",
    coalesce(sum(paid_paise + cash_paise) filter (where state not in ('cancelled', 'expired')), 0)::bigint "paidPaise", min(created_at) "since" from orders where customer_id = $1`, [id]))!
  const { paidPaise, ...counts } = sums
  return {
    ...c, ...counts, ...money ? { paidPaise } : {},
    list: await many(db, `select o.id, o.ref, o.state, o.due_at "due", o.due_to "until", o.handover, o.total_paise - o.paid_paise - o.cash_paise "leftPaise", r.stars, (select string_agg(title, ', ' order by title) from order_items where order_id = o.id) "item"
      from orders o left join reviews r on r.order_id = o.id where o.customer_id = $1 and o.state <> 'expired' order by o.state in ('pending_payment', 'confirmed', 'in_progress', 'ready') desc, o.due_at desc limit 50`, [id]),
    talks: await many(db, `select id, last_at "at", from_order is null and not proven "typed" from chats where customer_id = $1 order by last_at desc limit 10`, [id]),
  }
}, true)
export const saveNote = (me: Member, id: string, b: Body) => inShop(me.storeId, async db => {
  if (!await did(db, 'update customers set note = $2 where id = $1', [id, maybe(b.note, v => text(v, 'note', 1000))])) throw new AppError('NOT_FOUND')
  return { ok: true }
})
/** Everything first, for somebody who did not come before. Counts for their next order, and never for one they have. */
export const saveAllFirst = (me: Member, id: string, b: Body) => inShop(me.storeId, async db => {
  if (!await did(db, 'update customers set pay_all_first = $2 where id = $1', [id, yes(b.on, 'on')])) throw new AppError('NOT_FOUND')
  await refresh(db)
  return { ok: true }
})

// What the buyer's side and the shop's side of an order share.
import { type Db, one } from '../../core/db.ts'
import { AppError } from '../../core/errors.ts'
import { giveBack } from '../money/index.ts'
import { refresh } from '../news/index.ts'
import type { Row } from './page.ts'

export type Locked = Row & {
  id: string; ref: string; handover: string; design_first: boolean; design_ok_at: Date | null
  advance_paise: number; code_key: number; checked_at: Date | null; cancel_hours: number
}
/** One person after the other. `states`: otherwise this step is not possible now. */
export async function lockOrder(db: Db, id: string, states: readonly string[]): Promise<Locked> {
  const o = await one<Locked>(db, 'select * from orders where id = $1 for update', [id])
  if (!o) throw new AppError('ORDER_NOT_FOUND')
  if (!states.includes(o.state)) throw new AppError('BAD_ORDER_STEP', { state: o.state })
  return o
}

export type Actor = { who: 'buyer' | 'shop'; person?: string }
/** From here on, the story of the order says who did it. */
export const actAs = (db: Db, a: Actor) => db.query(`select set_config('app.who', $1, true), set_config('app.person', $2, true)`, [a.who, a.person ?? ''])
export const addToStory = (db: Db, orderId: string, a: Actor, kind: string, data: object = {}, photo: string | null = null) =>
  db.query('insert into order_events (store_id, order_id, kind, who, person, data, photo) values (current_shop(), $1, $2, $3, $4, $5, $6)',
  [orderId, kind, a.who, a.person ?? null, data, photo])

/** One number for the newest line of the story, for a notice. Two reports about one order are two pieces of news. */
export const newestLine = async (db: Db, orderId: string) => (await one<{ id: string }>(db, `select md5(order_id || ':' || max(id))::uuid id from order_events where order_id = $1 group by order_id`, [orderId]))!.id

/** Ends an order: the day and the boxes are free again, and the money goes back. */
export async function endOrder(db: Db, o: Locked, a: Actor, reason: string, why: 'cancelled' | 'not_collected' = 'cancelled') {
  if (await one(db, `select from payments where order_id = $1 and status = 'claimed'`, [o.id])) throw new AppError('PAYMENT_BEING_CHECKED')
  await actAs(db, a)
  await db.query(`update orders set state = 'cancelled', cancel_reason = $2, cancelled_by = $3 where id = $1`, [o.id, reason, why === 'not_collected' ? 'not_collected' : a.who])
  const back = await giveBack(db, o.id, why)
  await refresh(db, o.id)
  return back
}

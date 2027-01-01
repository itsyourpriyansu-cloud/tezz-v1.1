// Money that goes back to the buyer. Once for each payment, whatever happens.
import { bank } from '../../connections/bank.ts'
import { type Db, inShop, many, one, pool } from '../../core/db.ts'
import { AppError } from '../../core/errors.ts'
import { info, kindOf, problem } from '../../core/log.ts'
import { DAY } from '../../core/time.ts'
import type { Member } from '../../http/route.ts'
import { refresh, tell } from '../news/index.ts'

/**
 * Sends the payments of an order back. `keepAdvance`: finished work that nobody collected.
 * With UPI the owner sends it by hand, because the money never was with us. Cash stays between the two people, and a task reminds the shop.
 */
export async function giveBack(db: Db, orderId: string, why: 'cancelled' | 'not_collected'): Promise<{ paise: number; cashPaise: number }> {
  const o = (await one<{ cash_paise: number; ref: string }>(db, 'select cash_paise, ref from orders where id = $1', [orderId]))!
  let paise = 0
  for (const p of await many<{ id: string; paise: number; way: string }>(db, `select id, paise, way from payments where order_id = $1 and status = 'paid' and ($2 or purpose <> 'advance') order by paid_at`, [orderId, why === 'cancelled'])) {
    if (!(await one<{ made: string | null }>(db, 'select give_back($1, $2, $3) made', [p.id, p.paise, why]))!.made) continue
    paise += p.paise
    if (p.way === 'upi') await tell(db, 'owner', 'give_back', { about: p.id, order: orderId })
  }
  const cashPaise = o.cash_paise                             // cash is always the rest, never what was paid first
  // Helpers see this list, so it holds no amount.
  if (cashPaise) await db.query(`insert into tasks (store_id, order_id, title) values (current_shop(), $1, $2)`, [orderId, `Give the cash back for ${o.ref}`])
  return { paise, cashPaise }
}

/** The owner sent it from their UPI app. */
export const refundedByHand = (me: Member, refundId: string) => inShop(me.storeId, async db => {
  const r = await one<{ order_id: string; payment_id: string }>(db, `update refunds r set status = 'sent', sent_at = now() from payments p where r.id = $1 and r.status = 'by_hand' and p.id = r.payment_id returning p.order_id, r.payment_id`, [refundId])
  if (!r) throw new AppError('NOTHING_TO_DECIDE')
  await db.query(`update notices set done_at = now(), done_by = $2 where event = 'give_back' and about_id = $1`, [r.payment_id, me.userId])
  await db.query(`insert into audit_log (store_id, who, action, data) values (current_shop(), $1, 'refund.by_hand', jsonb_build_object('refund', $2::text))`, [me.userId, refundId])
  await tell(db, 'buyer', 'paid_back', { about: r.payment_id, order: r.order_id })
  await refresh(db)                                          // the line on the page of the shop is over too
  return { ok: true }
})

const TRIES = 8, LONG_DAYS = 10
/** Sends the next refund that is due, through the bank. False when there is none. */
export async function sendNextRefund(): Promise<boolean> {
  const job = await one<{ id: string; store_id: string; about: { refund: string }; tries: number }>(pool, `select * from take_job('refund')`)
  if (!job) return false
  const r = (await inShop(job.store_id, db => one(db,
    'select r.id, r.paise, r.status, r.created_at, p.id payment, p.order_id, p.bank_ref from refunds r join payments p on p.id = r.payment_id where r.id = $1', [job.about.refund]), true))!
  let done = r.status === 'sent', failed = false, waits = false
  // The bank knows our number of the refund, so asking twice never pays twice.
  if (!done && bank) try {
    const said = await bank.refund({ id: r.id, billId: r.payment, bankRef: r.bank_ref, paise: r.paise })
    done = said === 'sent'
    waits = said === 'waiting'
  } catch (err) { problem('refund_try_failed', kindOf(err)) }
  if (waits) {     // the bank is working on it, and that can take days. This is no failed try
    if (Date.now() - r.created_at.getTime() > LONG_DAYS * DAY) problem('refund_waits_long', { refund: r.id })
    await inShop(job.store_id, db => db.query(`update jobs set tries = tries - 1, run_at = now() + interval '1 hour' where id = $1`, [job.id]))
  } else if (!done && job.tries >= TRIES) { failed = true; problem('refund_failed', { refund: r.id }) }
  if (done || failed) await inShop(job.store_id, async db => {
    await db.query(`update refunds set status = $2, sent_at = case when $2 = 'sent' then now() end where id = $1 and status <> 'sent'`, [r.id, done ? 'sent' : 'failed'])
    await db.query('update jobs set done_at = now(), outcome = $2 where id = $1', [job.id, done ? 'SENT' : 'FAILED'])
    if (done) await tell(db, 'buyer', 'paid_back', { about: r.payment, order: r.order_id })
    await refresh(db)
  })
  info('refund', { refund: r.id, done, tries: job.tries })
  return true
}

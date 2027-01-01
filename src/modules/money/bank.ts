// What the bank says happened. Every way in, a message, a question from the buyer's page or the clock, ends in the same function.
import type { IncomingHttpHeaders } from 'node:http'
import { bank } from '../../connections/bank.ts'
import { type Db, did, inShop, many, one, pool } from '../../core/db.ts'
import { AppError } from '../../core/errors.ts'
import { isUuid } from '../../core/input.ts'
import { info, kindOf, problem } from '../../core/log.ts'
import { refresh, tell } from '../news/index.ts'

/** Writes one real payment down and tells both sides. */
export async function arrived(db: Db, paymentId: string, bankRef: string): Promise<string> {
  const r = (await one<{ result: string }>(db, 'select money_arrived($1, $2) result', [paymentId, bankRef]))!.result
  const p = (await one<{ order_id: string; way: string }>(db, 'select order_id, way from payments where id = $1', [paymentId]))!, order = p.order_id
  if (r === 'booked') {
    await tell(db, 'shop', 'order_booked', { about: order, order })
    await tell(db, 'buyer', 'booked', { about: order, order })
  } else if (r === 'rest_paid') await tell(db, 'shop', 'rest_paid', { about: paymentId, order })
  else if (r === 'given_back' && p.way === 'upi') await tell(db, 'owner', 'give_back', { about: paymentId, order })
  if (r !== 'already') await refresh(db, order)
  info('payment', { payment: paymentId, result: r })
  return r
}

/** Asks the bank about one bill and writes down what is new. Safe to run any number of times. */
export async function settle(storeId: string, paymentId: string): Promise<void> {
  if (!bank) return
  const bill = await inShop(storeId, db => one<{ paise: number; order_id: string }>(db, 'select paise, order_id from payments where id = $1 and at_bank', [paymentId]), true)
  if (!bill) return
  const tries = await bank.payments(paymentId)
  if (!tries.length) return
  await inShop(storeId, async db => {
    await one(db, 'select from orders where id = $1 for update', [bill.order_id])
    for (const t of tries) if (t.status === 'paid') {
      if (t.paise === bill.paise) await arrived(db, paymentId, t.id)
      else if (t.paise < 100) problem('payment_other_amount', { payment: paymentId })       // less than a rupee, no bank sends that back
      else if ((await one<{ made: boolean }>(db, 'select other_amount($1, $2, $3) made', [paymentId, t.id, t.paise]))!.made) {
        problem('payment_other_amount', { payment: paymentId })
        await refresh(db, bill.order_id)
      }
    }
    if (tries.at(-1)!.status === 'failed') await db.query(`update payments set status = 'failed' where id = $1 and status = 'open'`, [paymentId])
  })
}

/** A message from the bank is only a nudge. We check who signed it, and then ask the bank ourselves. */
export async function readBankNews(raw: Buffer, headers: IncomingHttpHeaders) {
  const news = bank?.read(raw, headers)
  if (!news || !isUuid(news.billId)) throw new AppError('BAD_SIGNATURE')
  const storeId = (await one<{ s: string | null }>(pool, 'select shop_of_payment($1) s', [news.billId]))!.s
  if (!storeId) return { ok: true }                          // not ours. Saying "no" would only make them repeat it
  await pool.query('insert into bank_news (id, payment_id) values ($1, $2) on conflict (id) do nothing', [news.id, news.billId])
  if (!await did(pool, 'select from bank_news where id = $1 and done_at is null', [news.id])) return { ok: true }
  await settle(storeId, news.billId)
  await pool.query('update bank_news set done_at = now() where id = $1', [news.id])
  return { ok: true }
}

/** For the worker: bills we heard nothing about, because a message can get lost. */
export async function askBank(): Promise<void> {
  if (!bank) return
  for (const p of await many(pool, 'select * from payments_to_ask()')) await settle(p.store_id, p.payment_id).catch(err => problem('ask_bank_failed', kindOf(err)))
}

// Money. Only the bank's own answer, or the owner looking at their own bank app, can say "paid". A screen never can.
import { bank } from '../../connections/bank.ts'
import { type Db, inShop, one } from '../../core/db.ts'
import { AppError } from '../../core/errors.ts'
import { type Body, typed, uuid, yes } from '../../core/input.ts'
import { openLink } from '../../core/links.ts'
import { limit } from '../../core/limits.ts'
import { anyone, type Call, type Member, member, type Route } from '../../http/route.ts'
import { upiLink } from '../../rules/money.ts'
import { refresh, tell } from '../news/index.ts'
import { arrived, readBankNews, settle } from './bank.ts'
import { refundedByHand } from './back.ts'
import { numbers, payments, paymentsFile } from './list.ts'

export { askBank } from './bank.ts'
export { giveBack, sendNextRefund } from './back.ts'

type Bill = { id: string; paise: number; way: 'upi' | 'bank'; status: 'open' | 'claimed'; purpose: 'advance' | 'rest'; upi?: string; link?: string; ticket?: string }

/** The bill for what is due: first the advance, later the rest, at any time after booking. Asked for twice, it is the same bill. */
export async function openBill(storeId: string, orderId: string, backTo: string): Promise<Bill> {
  const { bill, ref } = await inShop(storeId, async db => {
    const o = (await one(db, `select o.*, s.name shop, m.way, m.upi, m.is_on from orders o join stores s on s.id = o.store_id left join money_ways m on m.store_id = o.store_id where o.id = $1 for update of o`, [orderId]))
    if (!o) throw new AppError('ORDER_NOT_FOUND')
    const claimed = await one(db, `select id, paise, way, purpose from payments where order_id = $1 and status = 'claimed'`, [orderId])
    if (claimed) return { ref: o.ref, bill: { ...claimed, status: 'claimed' } as Bill }
    if (!o.is_on) throw new AppError('NOT_TAKING_ORDERS')
    const purpose = o.state === 'pending_payment' ? 'advance' : 'rest'
    if (o.state === 'expired' || (purpose === 'advance' && o.pay_until < new Date())) throw new AppError('HOLD_ENDED')
    // Somebody who opens the payment in the last minute gets time for it. Two hours after ordering it is over for good.
    if (purpose === 'advance') await db.query(`update orders set pay_until = greatest(pay_until, least(now() + interval '15 minutes', created_at + interval '2 hours')) where id = $1`, [orderId])
    const paise = purpose === 'advance' ? o.advance_paise : o.total_paise - o.paid_paise - o.cash_paise
    if (!paise || !['pending_payment', 'confirmed', 'in_progress', 'ready'].includes(o.state)) throw new AppError(paise ? 'NOTHING_TO_PAY' : 'ALREADY_PAID')
    const same = `order_id = $1 and purpose = $2 and paise = $3 and way = $4`, values = [orderId, purpose, paise, o.way]
    const p = await one(db, `update payments set status = 'open', opened_at = now() where id = (select id from payments where ${same} and status in ('open', 'failed') order by opened_at desc limit 1) returning id`, values)
      ?? await one(db, 'insert into payments (store_id, order_id, purpose, paise, way) values (current_shop(), $1, $2, $3, $4) returning id', values)
    const toUpi = o.way === 'upi' ? { upi: o.upi, link: upiLink({ upi: o.upi, shop: o.shop, paise, ref: o.ref }) } : {}
    return { ref: o.ref, bill: { id: p.id, paise, way: o.way, status: 'open', purpose, ...toUpi } as Bill }
  })
  if (bill.way !== 'bank' || bill.status === 'claimed') return bill
  if (!bank) throw new AppError('NOT_CONNECTED')
  const { ticket } = await bank.open({ id: bill.id, paise: bill.paise, ref, backTo })      // outside the step, so a slow bank keeps nothing locked
  await inShop(storeId, db => db.query(`update payments set at_bank = true, asks = 0, ask_at = now() + interval '1 minute' where id = $1`, [bill.id]))
  return { ...bill, ticket }
}

/**
 * "I paid", with the 12 digits from the UPI app. It proves nothing: the owner looks. Until then the day stays kept.
 * It also works when the time to pay is over, because the money may have gone in the last minute.
 */
async function claim(c: Call) {
  const o = await openLink('order', c.params.link), ref = typed(c.body.ref).replace(/\s/g, '')
  if (!/^\d{12}$/.test(ref)) throw new AppError('BAD_INPUT', { field: 'ref' })
  await limit(`claim:${o.id}`, 6, 60)
  return inShop(o.storeId, async db => {
    await one(db, 'select from orders where id = $1 for update', [o.id])
    if (await one(db, `select from payments where order_id = $1 and status = 'claimed'`, [o.id])) return { status: 'claimed' }      // said already, and the answer was lost
    const p = await one<{ id: string }>(db, `update payments set status = 'claimed', claimed_at = now(), buyer_ref = $2 where id = (select p.id from payments p join orders o on o.id = p.order_id where p.order_id = $1 and p.way = 'upi' and p.status in ('open', 'failed')
      and (o.state in ('pending_payment', 'confirmed', 'in_progress', 'ready') or (o.state = 'expired' and o.due_to > now())) order by p.opened_at desc limit 1) returning id`, [o.id, ref])
    if (!p) throw new AppError('NOTHING_TO_PAY')
    await db.query(`delete from notices where event in ('claimed', 'claim_waiting', 'not_found') and about_id = $1`, [p.id])      // a second try after "not found" is news again
    await tell(db, 'owner', 'claimed', { about: p.id, order: o.id })
    return { status: 'claimed' }
  })
}

/** The owner looked in the bank app: it is there, or it is not. */
const answerClaim = (me: Member, paymentId: string, b: Body) => inShop(me.storeId, async db => {
  const there = yes(b.there, 'there'), p = await one<{ order_id: string }>(db, 'select order_id from payments where id = $1', [paymentId])
  if (!p) throw new AppError('PAYMENT_NOT_FOUND')
  await one(db, 'select from orders where id = $1 for update', [p.order_id])
  if (!await one(db, `select from payments where id = $1 and status = 'claimed'`, [paymentId])) throw new AppError('NOTHING_TO_DECIDE')
  await db.query(`update notices set done_at = now(), done_by = $2 where event in ('claimed', 'claim_waiting') and about_id = $1`, [paymentId, me.userId])
  await db.query(`insert into audit_log (store_id, who, action, data) values (current_shop(), $1, $2, jsonb_build_object('payment', $3::text))`,
  [me.userId, there ? 'payment.found' : 'payment.not_found', paymentId])
  if (there) return { result: await arrived(db, paymentId, `by-hand:${paymentId}`) }
  await db.query(`update payments set status = 'failed' where id = $1`, [paymentId])
  await db.query(`update orders set pay_until = now() + interval '30 minutes' where id = $1 and state = 'pending_payment'`, [p.order_id])      // time to try again
  await tell(db, 'buyer', 'not_found', { about: paymentId, order: p.order_id })
  await refresh(db)
  return { result: 'not_found' }
})

/** What came in and what went back, for the owner. */
const earnings = (me: Member) => inShop(me.storeId, async db => ({
  months: (await db.query(`select to_char(date_trunc('month', p.paid_at at time zone 'Asia/Kolkata'), 'YYYY-MM') "month", sum(p.paise) "inPaise", count(distinct p.order_id) "orders", coalesce(sum(r.paise), 0) "backPaise"
    from payments p left join refunds r on r.payment_id = p.id and r.status <> 'failed' where p.store_id = current_shop() and p.status = 'paid' and p.paid_at > now() - interval '13 months' group by 1 order by 1 desc`)).rows,
  cash: (await one(db, `select coalesce(sum(cash_paise), 0) "paise" from orders where store_id = current_shop() and state <> 'cancelled' and cash_paise > 0 and created_at > now() - interval '13 months'`))!.paise,
  toCome: (await db.query(`select o.id "order", o.due_at "due", o.due_to "until", o.handover, o.total_paise - o.paid_paise - o.cash_paise "paise", c.name "buyer", c.phone, (select string_agg(title, ', ' order by title) from order_items where order_id = o.id) "item"
    from orders o join customers c on c.id = o.customer_id where o.store_id = current_shop() and o.state in ('confirmed', 'in_progress', 'ready') and o.total_paise > o.paid_paise + o.cash_paise order by o.due_at limit 100`)).rows,
  toCheck: (await db.query(`select p.id, p.paise, p.buyer_ref "ref", p.order_id "order", o.ref "orderRef", c.name "buyer", p.opened_at "at" from payments p join orders o on o.id = p.order_id join customers c on c.id = o.customer_id where p.status = 'claimed' order by p.opened_at`)).rows,
  toSendBack: (await db.query(`select r.id, r.paise, r.why, o.id "order", o.ref "orderRef", c.name "buyer", c.phone from refunds r join payments p on p.id = r.payment_id join orders o on o.id = p.order_id join customers c on c.id = o.customer_id where r.status = 'by_hand' order by r.created_at`)).rows,
}), true)

/** What the buyer sees of money that goes back. */
export const refundsOf = (db: Db, orderId: string) => db.query(`select r.paise, r.status, r.why, r.created_at "at", r.sent_at "sentAt" from refunds r join payments p on p.id = r.payment_id where p.order_id = $1 order by r.created_at`, [orderId]).then(r => r.rows)

/** The screen says "I paid". So we ask the bank ourselves. */
async function checkNow(c: Call) {
  const o = await openLink('order', c.params.link)
  await limit(`check:${o.id}`, 30, 5)
  const open = await inShop(o.storeId, db => one<{ id: string }>(db, `select id from payments where order_id = $1 and at_bank and status in ('open', 'failed') order by opened_at desc limit 1`, [o.id]), true)
  if (open) await settle(o.storeId, open.id)
  return { ok: true }
}

export const routes: Route[] = [
  anyone('buyer', 'POST', '/api/o/:link/paid', claim),
  anyone('buyer', 'POST', '/api/o/:link/check', checkNow),
  anyone('buyer', 'POST', '/api/bank', c => readBankNews(c.raw, c.headers)),
  member('see_money', 'GET', '/money', c => earnings(c.me)),
  member('see_money', 'GET', '/payments', c => payments(c.me, c.query)),
  member('see_money', 'GET', '/payments/file', c => paymentsFile(c.me)),
  member('see_money', 'GET', '/numbers', c => numbers(c.me)),
  member('handle_money', 'POST', '/payments/:id/answer', c => answerClaim(c.me, uuid(c.params.id, 'id'), c.body)),
  member('handle_money', 'POST', '/refunds/:id/sent', c => refundedByHand(c.me, uuid(c.params.id, 'id'))),
]

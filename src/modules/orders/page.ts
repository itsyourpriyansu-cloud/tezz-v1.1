// The order page behind the private link: what the buyer ordered, what comes next, and what they may do now.
import { type Db, did, inShop, many, one } from '../../core/db.ts'
import { AppError } from '../../core/errors.ts'
import { type Opened, openLink } from '../../core/links.ts'
import { pickupCode } from '../../core/secret.ts'
import { DAY, HOUR } from '../../core/time.ts'
import { kindOfShop } from '../../rules/kinds.ts'
import { refundsOf } from '../money/index.ts'
import { cancelRule } from '../shops/index.ts'

export const REPORT_HOURS = 24, LIVE = ['confirmed', 'in_progress', 'ready']
export type Row = { state: string; free_until: Date; state_at: Date; due_at: Date; due_to: Date; total_paise: number; paid_paise: number; cash_paise: number }

/** Before the work starts, and before the agreed hour. Unpaid orders can always be closed. */
export const canCancel = (o: Row) => o.state === 'pending_payment' || (o.state === 'confirmed' && o.free_until.getTime() > Date.now())
export const leftOf = (o: Pick<Row, 'total_paise' | 'paid_paise' | 'cash_paise'>) => o.total_paise - o.paid_paise - o.cash_paise

/** Words or wishes that changed after a design was shown are not in it, so a yes to it would be a yes to the wrong thing. */
export const CHANGED_SINCE = `exists (select from order_changes c where c.order_id = e.order_id and c.status = 'yes' and c.field <> 'hour' and c.answered_at > e.at) "changed"`

// The name on this number is not shown: a stranger could have typed the number of somebody else.
export const orderPage = async (link: string | undefined) => pageOf(await openLink('order', link))
export const pageOf = (l: Opened) => inShop(l.storeId, async db => {
  const o = await one(db, `select o.*, s.name shop, s.handle, s.kind, s.whatsapp, c.phone, c.proven_at is not null proven, c.updates_at is not null and c.stopped_at is null updates from orders o join stores s on s.id = o.store_id join customers c on c.id = o.customer_id where o.id = $1`, [l.id])
  if (!o) throw new AppError('ORDER_NOT_FOUND')
  // Paid in the last minute, and then the time was over: they can still tell us.
  const paidLate = o.state === 'expired' && o.due_to > new Date() && await did(db, `select from payments where order_id = $1 and way = 'upi' and status in ('open', 'failed')`, [l.id])
  const left = leftOf(o), claimed = await did(db, `select from payments where order_id = $1 and status = 'claimed'`, [l.id])
  const address = o.handover === 'courier' ? undefined : await one(db, 'select address, map_url "map", gate_note "note" from address_for_buyer($1)', [l.hash])
  const review = await one(db, 'select stars, words, reply from reviews where order_id = $1', [l.id])
  const handedOver = o.state === 'handed_over', late = Date.now() - o.state_at.getTime()
  return {
    ref: o.ref, state: o.state, stage: stageOf(o), shop: { name: o.shop, handle: o.handle, whatsapp: o.whatsapp, kind: o.kind },
    phoneEnds: o.phone.slice(-4), proven: o.proven, updates: o.updates,
    due: o.due_at, until: o.due_to, since: o.state_at, handover: o.handover, shipTo: o.ship_to, tracking: o.tracking, notes: o.notes, payUntil: o.state === 'pending_payment' ? o.pay_until : null,
    items: await many(db, `select i.title, i.quantity, i.price_paise "pricePaise", i.answers, i.answers ? $2 "hasWords", (select f.photos[1] from offering_variants v join offerings f on f.id = v.offering_id where v.id = i.variant_id) "photo" from order_items i where i.order_id = $1 order by i.title`, [l.id, kindOfShop(o.kind).questions.find(q => q.key === 'words')!.name]),
    money: { totalPaise: o.total_paise, advancePaise: o.advance_paise, courierPaise: o.courier_paise, paidPaise: o.paid_paise, cashPaise: o.cash_paise, leftPaise: left,
      savedPaise: o.saved_paise, offer: o.offer_name },
    paymentBeingChecked: claimed, notFound: (await one(db, `select buyer_ref from payments where order_id = $1 and status in ('open', 'failed') and buyer_ref is not null order by claimed_at desc limit 1`, [l.id]))?.buyer_ref ?? null,
    refunds: await refundsOf(db, l.id), cancelReason: o.cancel_reason,
    cancelRule: cancelRule(o.cancel_hours), freeUntil: o.state === 'confirmed' ? o.free_until : null,
    address: address ?? null, code: o.state === 'ready' && left === 0 && o.handover !== 'courier' ? pickupCode(l.id, o.code_key) : null,      // the buyer reads it out, the seller types it
    questions: {
      date: await one(db, `select id, new_due_at "due", new_due_to "until", reason, can_cancel "canCancel", ends_at "endsAt" from date_questions where order_id = $1 and status = 'asked'`, [l.id]) ?? null,
      price: await one(db, `select id, new_total_paise "totalPaise", reason from price_changes where order_id = $1 and status = 'asked'`, [l.id]) ?? null,
      design: o.design_first && !o.design_ok_at && ['confirmed'].includes(o.state) ? await designOf(db, l.id) : null,
    },
    changes: await many(db, `select id, field, was, becomes, new_due_at "due", status, asked_at "at" from order_changes where order_id = $1 order by asked_at`, [l.id]),
    story: await many(db, `select kind, data, photo, at from order_events where order_id = $1 order by id`, [l.id]), review: review ?? null,
    can: {
      pay: !claimed && (o.state === 'pending_payment' ? o.pay_until.getTime() > Date.now() : LIVE.includes(o.state) && left > 0),
      claim: paidLate && !claimed, cancel: canCancel(o) && !claimed, change: o.state === 'confirmed', check: o.state === 'confirmed' && !o.checked_at && o.due_at.getTime() - Date.now() < 2 * DAY,
      report: handedOver && late < REPORT_HOURS * HOUR, review: handedOver && !review,
    },
  }
}, true)

/** The newest design the shop showed, if it still waits for a yes. */
async function designOf(db: Db, orderId: string) {
  const d = await one(db, `select id, photo, at, data->>'words' "words", ${CHANGED_SINCE} from order_events e where order_id = $1 and kind = 'design'
    and not exists (select from order_events x where x.order_id = e.order_id and x.kind = 'design_no' and x.id > e.id) order by id desc limit 1`, [orderId])
  return d && !d.changed ? { id: d.id, photo: d.photo, at: d.at, words: d.words } : null
}

/** Where the order is, in the words of the line with the dots. */
export function stageOf(o: { state: string; handover: string; kind: string }): string {
  const made = kindOfShop(o.kind).food ? 'Being made' : 'In the works'
  if (o.state === 'ready') return o.handover === 'courier' ? 'Packed' : 'Ready'
  const given = o.handover === 'courier' ? 'On its way' : 'Handed over'
  const words: Record<string, string> = { pending_payment: 'Waiting for payment', confirmed: 'Booked', in_progress: made, handed_over: given, cancelled: 'Cancelled', expired: 'Over' }
  return words[o.state] ?? o.state
}

/** Photos this link may open: the ones in the story of this order. */
export async function mayOpenPhoto(link: string | undefined, photo: string): Promise<string> {
  const l = await openLink('order', link)
  if (!await inShop(l.storeId, db => did(db, 'select from order_events where order_id = $1 and photo = $2 limit 1', [l.id, photo]), true)) throw new AppError('NOT_FOUND')
  return l.storeId
}

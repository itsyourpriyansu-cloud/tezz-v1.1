// Every payment in one list, and the shop's numbers of 30 days. Counted from our own data only, and only for the owner.
import { type Db, inShop, many, one } from '../../core/db.ts'
import { oneOf, whole } from '../../core/input.ts'
import { settings } from '../../core/settings.ts'
import { today } from '../../core/time.ts'
import { HEAD, TITLE, workbook } from '../../core/xlsx-write.ts'
import type { Member } from '../../http/route.ts'

type Line = {
  at: Date; kind: 'in' | 'back'; way: 'upi' | 'bank' | 'cash'; paise: number; order: string; ref: string; buyer: string; item: string
  by: string | null; why: string | null; status: string; utr: string | null
}
/** What came in by UPI or through the bank, cash as it was written down, and what went back. */
const LINES = `select p.paid_at at, 'in' kind, p.way, p.paise, p.order_id, null::uuid person, null::text why, 'paid' status, p.buyer_ref utr from payments p where p.store_id = current_shop() and p.status = 'paid'
  union all select e.at, 'in', 'cash', (e.data->>'paise')::bigint, e.order_id, e.person, null, 'paid', null from order_events e where e.store_id = current_shop() and e.kind = 'cash'
  union all select coalesce(r.sent_at, r.created_at), 'back', p.way, r.paise, p.order_id, null, r.why, r.status, null from refunds r join payments p on p.id = r.payment_id where r.store_id = current_shop()`
const lines = (db: Db, kind: string | null, most: number, skip: number) => many<Line>(db, `select l.at, l.kind, l.way, l.paise, l.why, l.status, l.utr, person_name(l.person) "by", o.id "order", o.ref, c.name "buyer",
    (select string_agg(title, ', ' order by title) from order_items where order_id = o.id) "item"
  from (${LINES}) l join orders o on o.id = l.order_id join customers c on c.id = o.customer_id where $1::text is null or l.kind = $1 order by l.at desc, o.id limit $2 offset $3`, [kind, most, skip])

export const payments = (me: Member, query: URLSearchParams) => inShop(me.storeId, async db => {
  const show = oneOf(query.get('show') ?? 'all', 'show', ['all', 'in', 'back']), page = whole(Number(query.get('page') ?? 1), 'page', 1, 1000)
  const rows = await lines(db, show === 'all' ? null : show, 31, (page - 1) * 30)
  const month = await one(db, `select coalesce(sum(paise) filter (where kind = 'in'), 0)::bigint "inPaise", coalesce(sum(paise) filter (where kind = 'back' and status = 'sent'), 0)::bigint "backPaise", coalesce(sum(paise) filter (where kind = 'back' and status <> 'sent'), 0)::bigint "waitingPaise"
    from (${LINES}) l where l.at >= date_trunc('month', now() at time zone 'Asia/Kolkata') at time zone 'Asia/Kolkata'`)
  return { lines: rows.slice(0, 30), more: rows.length > 30, month }
}, true)
const WAY = { upi: 'UPI', bank: 'Bank', cash: 'Cash' }, MOST = 5000
/** For the person who does the books. shortcut: the newest 5,000 lines, enough until a shop has more than that in all its time here. */
export const paymentsFile = (me: Member) => inShop(me.storeId, async db => {
  const day = new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Kolkata', dateStyle: 'medium', timeStyle: 'short' }), rows = await lines(db, null, MOST, 0)
  const bytes = workbook([{ name: 'Payments', widths: [22, 12, 12, 10, 14, 30, 40, 18], frozen: 2, rows: [[['Every payment. Money that went back has a minus.', TITLE]],
    ['When', 'Rupees', 'In or back', 'How', 'Order', 'Buyer', 'What', 'UPI number'].map(t => [t, HEAD]),
    ...rows.map(l => [day.format(l.at), `${l.kind === 'back' ? '-' : ''}${l.paise / 100}`, l.kind === 'in' ? 'In' : l.status === 'sent' ? 'Back' : 'Back, not sent yet', WAY[l.way], l.ref, l.buyer, l.item, l.utr ?? ''].map((t): [string] => [t]))] }])
  return { bytes, name: `payments-${today()}.xlsx`, type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }
}, true)

/** Thirty days. Nobody counts who opened an item, so that is not here. */
export const numbers = (me: Member) => inShop(me.storeId, async db => {
  const SINCE = `now() - interval '30 days'`, PAID = `o.store_id = current_shop() and o.created_at > ${SINCE} and o.state not in ('pending_payment', 'expired', 'cancelled')`
  return {
    talks: await one(db, `select count(distinct c.customer_id) "wrote", count(distinct c.customer_id) filter (where exists (select from messages a where a.chat_id = c.id and a.who = 'shop' and a.at > ${SINCE})) "answered"
      from chats c where c.store_id = current_shop() and c.last_at > ${SINCE} and exists (select from messages m where m.chat_id = c.id and m.who = 'buyer' and m.at > ${SINCE})`),
    commented: (await one<{ n: number }>(db, `select count(distinct from_id) n from comments where store_id = current_shop() and at > ${SINCE}`))!.n,
    paid: await one(db, `select count(*) "orders", count(distinct o.customer_id) "buyers", coalesce(sum(o.paid_paise + o.cash_paise), 0)::bigint "paise" from orders o where ${PAID}`),
    from: await many(db, `select left(p.words, 60) "words", f.post_id is not null "post", count(*) "orders", sum(o.paid_paise + o.cash_paise)::bigint "paise" from orders o left join flow_runs f on f.id = o.run_id
      left join flows w on w.id = f.flow_id left join lateral (select words from posts where external_id = f.post_id and store_id = o.store_id limit 1) p on true where ${PAID} group by 1, 2, f.post_id order by 4 desc limit 10`),
    replies: await one(db, `select count(*) filter (where prepared) "asWritten", count(*) filter (where not prepared and auto is null) "own", count(*) filter (where auto <> 'app') "alone" from messages where store_id = current_shop() and who = 'shop' and at > ${SINCE}`),
    messages: { used: (await one<{ n: number }>(db, 'select alerts_this_month($1) n', [me.storeId]))!.n, most: settings.alertsAMonthForAShop },
  }
}, true)

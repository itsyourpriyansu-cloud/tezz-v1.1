// The seller's first page in one answer: what waits for them, what is made today, what is handed over today.
import { inShop, many, one } from '../../core/db.ts'
import { today } from '../../core/time.ts'
import type { Member } from '../../http/route.ts'
import { may } from '../../rules/rights.ts'
import { COMES, tasksOf } from '../plan/index.ts'

export const todayPage = (me: Member) => inShop(me.storeId, async db => {
  const day = today(), money = may(me.role, 'handle_money')
  const line = `o.id, o.ref, o.state, o.due_at "due", o.handover, c.name "buyer", o.total_paise - o.paid_paise - o.cash_paise "leftPaise", (select string_agg(title, ', ' order by title) from order_items where order_id = o.id) "item"`
  const orders = (where: string, values: unknown[] = []) => many(db, `select ${line} from orders o join customers c on c.id = o.customer_id where o.store_id = current_shop() and ${where} order by o.due_at limit 50`, values)
  return {
    day, tasks: await tasksOf(db, day, day),
    make: await many(db, `select w.id, w.order_id "order", w.name, o.state, w.work_on < $1 "late", o.due_at "due", o.due_to "until", o.handover, c.name "buyer", (select string_agg(title, ', ' order by title) from order_items where order_id = o.id) "item"
      from order_work w join orders o on o.id = w.order_id join customers c on c.id = o.customer_id where w.store_id = current_shop() and w.done_at is null and w.work_on <= $1 and o.state in ('confirmed', 'in_progress') order by w.work_on, o.due_at, w.step limit 50`, [day]),
    handOver: await orders(`${COMES} and (o.due_at at time zone 'Asia/Kolkata')::date = $1`, [day]),
    notCollected: await orders(`o.state = 'ready' and o.due_to < now() and (o.due_at at time zone 'Asia/Kolkata')::date < $1`, [day]),
    prices: await many(db, `select q.id, q.wish, q.wanted_on "wantedOn", q.asked_at "at", c.name "buyer" from quotes q join customers c on c.id = q.customer_id where q.store_id = current_shop() and q.status = 'asked' order by q.asked_at limit 20`),
    changes: await many(db, `select x.id, x.order_id "order", x.field, x.becomes, c.name "buyer" from order_changes x join orders o on o.id = x.order_id join customers c on c.id = o.customer_id where x.store_id = current_shop() and x.status = 'asked' order by x.asked_at limit 20`),
    waitingForBuyers: await many(db, `select q.order_id "order", q.new_due_at "due", q.asked_at "at", c.name "buyer" from date_questions q join orders o on o.id = q.order_id join customers c on c.id = o.customer_id where q.store_id = current_shop() and q.status = 'asked' order by q.ends_at limit 20`),
    chats: (await one<{ n: number }>(db, 'select count(*) n from chats where store_id = current_shop() and waiting_since is not null'))!.n,
    payments: money ? await many(db, `select p.id, p.paise, p.buyer_ref "ref", p.order_id "order", c.name "buyer", p.opened_at "at" from payments p join orders o on o.id = p.order_id join customers c on c.id = o.customer_id where p.store_id = current_shop() and p.status = 'claimed' order by p.opened_at`) : [],
    sendBack: money ? await many(db, `select r.id, r.paise, c.name "buyer", c.phone, o.id "order" from refunds r join payments p on p.id = r.payment_id join orders o on o.id = p.order_id join customers c on c.id = o.customer_id where r.store_id = current_shop() and r.status = 'by_hand' order by r.created_at`) : [],
  }
}, true)

// Questions are answered at once. Everything here only reads, and an amount of money is for the owner alone.
import { type Db, inShop, many, one } from '../../core/db.ts'
import { addDays, clockOf, dayOf, today } from '../../core/time.ts'
import { rupees } from '../ai/index.ts'
import { itemRows } from '../items/index.ts'
import { LIVE, todayPage } from '../orders/index.ts'
import { plan } from '../plan/index.ts'
import { missing } from '../shops/index.ts'
import { type Ask, buyersIn, count, dayWords, findOrder, hourWords, isReply, itemsIn, type Question, type Reply, taskRows, WORDS } from './find.ts'
import { span } from './values.ts'

const look = <T>(ask: Ask, work: (db: Db) => Promise<T>) => inShop(ask.me.storeId, work, true)
const short = (lines: string[], most = 8) => lines.length > most ? [...lines.slice(0, most), `and ${lines.length - most} more`] : lines
const lists = (...all: [title: string, lines: string[]][]) => all.filter(([, l]) => l.length).map(([title, l]) => ({ title, lines: short(l) }))
const taskWords = (t: { title: string; day: string | null; time: string | null }) => `${t.title}${t.day ? `, ${dayWords(t.day)}` : ''}${t.time ? `, ${hourWords(t.time)}` : ''}`
const inMonth = (s: { from: string; to: string }) => [`${s.from}T00:00:00+05:30`, `${addDays(s.to, 1)}T00:00:00+05:30`]

/** One day, or several: what is made, what is handed over, and whether there is room. */
async function days(ask: Ask): Promise<Reply> {
  const s = span(ask.plain) ?? { from: today(), to: today(), label: 'today' }, from = s.from < today() ? today() : s.from,
    n = Math.min(14, Math.max(1, Math.round((Date.parse(s.to) - Date.parse(from)) / 86_400_000) + 1))
  if (s.to < today()) return { text: 'That day is over. You find its orders on the orders page.', link: { to: '/orders', words: 'Open the orders' } }
  const p = await plan(ask.me, new URLSearchParams({ from, days: String(n) })), one = n === 1, name = (d: string) => one ? '' : `${dayWords(d)}: `
  const shut = p.days.filter(d => d.closed), free = p.days.filter(d => !d.closed && d.used < d.holds)
  const room = one ? shut.length ? 'You are closed.' : free.length ? `Room for ${count(free[0]!.holds - free[0]!.used, 'more place')}.` : 'The day is full.' : free.length ? `Free places on ${free.map(d => dayWords(d.day)).join(', ')}.` : 'No day has room.'
  const due = p.days.flatMap(d => d.due.map(o => `${name(d.day)}${hourWords(clockOf(o.due))}, ${o.buyer}: ${o.item}, ${WORDS[o.state]}`)), make = p.days.flatMap(d => d.work.filter(w => !w.done).map(w => `${name(d.day)}${w.name}, ${w.item} for ${w.buyer}`))
  const tasks = p.tasks.filter(t => !t.done && t.day && t.day >= from && t.day <= s.to).map(t => taskWords(t))
  return { text: `${one ? dayWords(from) : s.label[0]!.toUpperCase() + s.label.slice(1)}: ${due.length ? `${count(due.length, 'order')} to hand over` : 'nothing to hand over'}. ${room}`,
    lists: lists(['Hand over', due], ['Make', make], ['Your list', tasks]), link: { to: `/days?day=${from}`, words: 'Open the calendar' } }
}
async function now(ask: Ask): Promise<Reply> {
  const s = span(ask.plain)
  if (s && s.label !== 'today') return days(ask)
  const t = await todayPage(ask.me), own = (await look(ask, taskRowsOpen)).filter(x => !x.day || x.day <= today()),
    waits = [t.payments.length && count(t.payments.length, 'payment to look for', 'payments to look for'), t.prices.length && count(t.prices.length, 'price to send', 'prices to send'),
      t.changes.length && count(t.changes.length, 'wish to answer', 'wishes to answer'),
        t.chats && count(t.chats, 'buyer waiting for a reply', 'buyers waiting for a reply')].filter(Boolean) as string[]
  const make = t.make.map(w => `${w.name}, ${w.item} for ${w.buyer}${w.late ? ', late' : ''}`), hand = t.handOver.map(o => `${hourWords(clockOf(o.due))}, ${o.buyer}: ${o.item}, ${WORDS[o.state]}`)
  return { text: make.length + hand.length + waits.length + own.length ? 'This is your day.' : 'Nothing waits for you today.',
    lists: lists(['Waits for you', waits], ['Make', make], ['Hand over', hand], ['Your list', own.map(taskWords)]), link: { to: '', words: 'Open today' } }
}
const taskRowsOpen = async (db: Db) => (await taskRows(db)).filter(t => !t.done)

type Line = { id: string; ref: string; buyer: string; item: string; due: Date; state: string; leftPaise: number }
const open = (db: Db, more = '', values: unknown[] = []) => many<Line>(db, `select o.id, o.ref, o.state, o.due_at "due", c.name "buyer", o.total_paise - o.paid_paise - o.cash_paise "leftPaise", (select string_agg(title, ', ' order by title) from order_items where order_id = o.id) "item"
  from orders o join customers c on c.id = o.customer_id where o.store_id = current_shop() and o.state = any($1) ${more} order by o.due_at limit 100`, [LIVE, ...values])
const orders = async (ask: Ask): Promise<Reply> => {
  if (span(ask.plain)) return days(ask)
  const rows = await look(ask, db => open(db))
  return { text: rows.length ? `${count(rows.length, 'order is', 'orders are')} open.` : 'No order is open right now.', lists: lists(['Open orders', rows.map(o => `${dayWords(dayOf(o.due))}, ${o.buyer}: ${o.item}, ${WORDS[o.state]}`)]), link: { to: '/orders', words: 'Open the orders' } }
}
const order = async (ask: Ask): Promise<Reply> => look(ask, async db => {
  const o = await findOrder(db, ask, [...LIVE, 'pending_payment'])
  if (isReply(o)) return o
  return { text: `${o.item} for ${o.buyer} is ${WORDS[o.state]}. It is for ${dayWords(dayOf(o.due))}${o.handover === 'courier' ? '' : `, ${hourWords(clockOf(o.due))}`}.${o.leftPaise > 0 ? ` ${rupees(o.leftPaise)} is left to pay.` : ' It is paid.'}`, link: { to: `/orders/${o.id}`, words: 'Open the order' }, pick: { order: o.id } }
})
const waiting = async (ask: Ask): Promise<Reply> => {
  const rows = await look(ask, db => many<{ id: string; name: string; last: string | null }>(db, `select t.id, c.name, (select left(body, 60) from messages where chat_id = t.id and seq = t.last_seq) "last" from chats t join customers c on c.id = t.customer_id where t.store_id = current_shop() and t.waiting_since is not null order by t.waiting_since limit 50`))
  return { text: rows.length ? `${count(rows.length, 'buyer waits', 'buyers wait')} for your reply.` : 'Nobody waits for a reply.', lists: lists(['Longest first', rows.map(r => `${r.name}: ${r.last ?? 'a photo'}`)]), link: { to: '/inbox', words: 'Open the messages' } }
}
const owed = async (ask: Ask): Promise<Reply> => {
  const who = await look(ask, db => buyersIn(db, ask.plain)),
    rows = await look(ask, db => open(db, 'and o.total_paise > o.paid_paise + o.cash_paise and (cardinality($2::uuid[]) = 0 or c.id = any($2))', [who.map(p => p.id)]))
  return { text: rows.length ? `${rupees(rows.reduce((n, o) => n + o.leftPaise, 0))} is still to come, from ${count(rows.length, 'order')}.` : 'Everybody has paid.', lists: lists(['Still to pay', rows.map(o => `${o.buyer}: ${rupees(o.leftPaise)}, ${o.item}, ${dayWords(dayOf(o.due))}`)]), link: { to: '/orders', words: 'Open the orders' } }
}
const money = async (ask: Ask): Promise<Reply> => {
  const s = span(ask.plain, true) ?? span('this month', true)!, r = (await look(ask, db => one<{ paid: number; cash: number; back: number; orders: number }>(db, `select (select coalesce(sum(paise), 0) from payments where store_id = current_shop() and status = 'paid' and paid_at >= $1 and paid_at < $2) "paid",
      (select coalesce(sum((data->>'paise')::bigint), 0) from order_events where store_id = current_shop() and kind = 'cash' and at >= $1 and at < $2) "cash",
        (select coalesce(sum(paise), 0) from refunds where store_id = current_shop() and sent_at >= $1 and sent_at < $2) "back",
      (select count(*) from orders where store_id = current_shop() and state in ('confirmed', 'in_progress', 'ready', 'handed_over') and created_at >= $1 and created_at < $2) "orders"`, inMonth(s))))!
  return { text: `${rupees(r.paid + r.cash - r.back)} came in ${s.label}.`, lists: lists(['How it adds up', [`${rupees(r.paid)} into your account`, ...(r.cash ? [`${rupees(r.cash)} in cash`] : []), ...(r.back ? [`${rupees(r.back)} went back`] : []), count(r.orders, 'new order')]]), link: { to: '/money', words: 'Open the money page' } }
}
const items = (shelf: boolean) => async (ask: Ask): Promise<Reply> => {
  const all = await look(ask, db => itemRows(db, { hidden: true })), found = itemsIn(ask.plain, all),
    some = found.length && (found.length < all.length || all.length === 1) ? found : shelf ? all.filter(i => i.sizes.some(s => s.stock !== null)) : all
  if (!all.length) return { text: 'You have no items yet.', link: { to: '/items', words: 'Open the items' } }
  const line = (i: typeof all[number]) => `${i.title}${i.live ? '' : ' (hidden)'}: ${i.sizes.length ? i.sizes.map(s => `${i.sizes.length > 1 ? `${s.label} ` : ''}${shelf ? s.stock === null ? 'made for each order' : `${s.stock} left` : rupees(s.pricePaise)}`).join(', ') : i.fromPaise ? `from ${rupees(i.fromPaise)}` : 'no price yet'}`
  return { text: !some.length ? 'Nothing is counted. Everything is made for each order.' : some.length === 1 ? `${line(some[0]!)}.` : shelf ? 'This is on the shelf.' : 'These are your items.', lists: some.length > 1 ? lists(['Items', some.map(line)]) : [], link: { to: some.length === 1 ? `/items/${some[0]!.id}` : '/items', words: some.length === 1 ? 'Open the item' : 'Open the items' }, pick: some.length === 1 ? { item: some[0]!.id } : undefined }
}
const list = async (ask: Ask): Promise<Reply> => {
  const rows = await look(ask, taskRowsOpen)
  return { text: rows.length ? `${count(rows.length, 'thing is', 'things are')} on your list.` : 'Your list is empty.', lists: lists(['Your list', rows.map(taskWords)]), link: { to: '/days', words: 'Open the calendar' } }
}
const LEFT: Record<string, string> = { item: 'An item that buyers can see', money: 'Your UPI name, so buyers can pay', address: 'The address where buyers come',
  about: 'Your city and WhatsApp number', fssai: 'Your food licence number' }
const gaps = async (ask: Ask): Promise<Reply> => {
  const { shop, all, answers } = await look(ask, async db => ({ shop: await missing(db), all: await itemRows(db, { hidden: true }),
    answers: (await one<{ n: number }>(db, 'select count(*) n from store_answers where store_id = current_shop() and answer is null'))!.n }))
  const bad = all.flatMap(i => [!i.photos.length && `${i.title}: no photo`, !i.sizes.length && !i.fromPaise && `${i.title}: no price`, !i.about && `${i.title}: nothing about it`].filter(Boolean) as string[]), more = answers ? [count(answers, 'question without an answer', 'questions without an answer')] : []
  return { text: shop.length + bad.length + more.length ? 'This is missing.' : 'Nothing is missing.', lists: lists(['For the shop', [...shop.map(m => LEFT[m]!), ...more]], ['Items', bad]),
    link: { to: bad.length ? '/items' : '/settings', words: bad.length ? 'Open the items' : 'Open the settings' } }
}
export const questions: Record<string, Question> = {
  today: { right: 'see_shop', answer: now }, capacity: { right: 'see_shop', answer: days }, orders: { right: 'see_shop', answer: orders }, order_status: { right: 'see_shop', answer: order },
    customer: { right: 'see_shop', answer: orders },
  waiting: { right: 'see_shop', answer: waiting }, owed: { right: 'see_money', answer: owed }, money: { right: 'see_money', answer: money }, items: { right: 'see_shop', answer: items(false) },
    stock: { right: 'see_shop', answer: items(true) },
  task_list: { right: 'see_shop', answer: list }, missing: { right: 'see_shop', answer: gaps },
}

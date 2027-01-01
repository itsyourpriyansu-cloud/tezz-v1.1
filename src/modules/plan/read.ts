// The plan as a person reads it: what is left from before, each day, what is handed over, and the own list.
import { type Db, inShop, many, one } from '../../core/db.ts'
import { day, whole } from '../../core/input.ts'
import { addDays, today, weekday } from '../../core/time.ts'
import type { Member } from '../../http/route.ts'
import { nextEvents } from '../../rules/events.ts'
import { shopRules } from '../shops/index.ts'
import { roomOfDays } from './days.ts'
import { planNumber } from './move.ts'
import { tasksOf } from './tasks.ts'

/** Orders that somebody comes for. Also one whose payment the shop still has to look for: the buyer thinks it is settled. */
export const COMES = `(o.state in ('confirmed', 'in_progress', 'ready') or (o.state = 'pending_payment' and exists (select from payments p where p.order_id = o.id and p.status = 'claimed')))`

export const plan = (me: Member, query: URLSearchParams) => inShop(me.storeId, async db => {
  const now = today(), from = day(query.get('from') ?? now, 'from'), count = whole(Number(query.get('days') ?? 1), 'days', 1, 42), to = addDays(from, count - 1)
  const work = await many(db, `select w.id, w.order_id "order", w.name, w.step, w.work_on "day", w.first_on "first", w.last_on "last", w.size, w.fixed, w.done_at is not null "done", o.ref, o.state, o.due_at "due", c.name "buyer", i.item
    from order_work w join orders o on o.id = w.order_id join customers c on c.id = o.customer_id
      left join lateral (select string_agg(title || case when quantity > 1 then ' × ' || quantity else '' end, ', ' order by title) item from order_items where order_id = o.id) i on true
    where w.store_id = current_shop() and o.state in ('confirmed', 'in_progress',
    'ready') and (w.work_on between $1 and $2 or (w.work_on < $3 and $3 between $1 and $2 and w.done_at is null))
    order by w.work_on, w.place nulls last, o.due_at, w.step`, [from, to, now])
  const due = await many(db, `select o.id, o.ref, o.state, o.due_at "due", o.due_to "until", (o.due_at at time zone 'Asia/Kolkata')::date "day", o.handover, c.name "buyer", o.total_paise - o.paid_paise - o.cash_paise "leftPaise",
      (select string_agg(title, ', ' order by title) from order_items where order_id = o.id) "item"
    from orders o join customers c on c.id = o.customer_id where o.store_id = current_shop() and ${COMES} and (o.due_at at time zone 'Asia/Kolkata')::date between $1 and $2 order by o.due_at`, [from, to])
  const tasks = await tasksOf(db, from, to), touched = await daysOf(db, from, to)
  // A price somebody waits for, and a new date a buyer was asked for.
  const asks = await many<{ day: string }>(db, `select 'price' "kind", q.id, null::uuid "order", q.wanted_on "day", c.name "buyer" from quotes q join customers c on c.id = q.customer_id
      where q.store_id = current_shop() and q.status = 'asked' and q.wanted_on between $1 and $2
    union all select 'answer', d.id, d.order_id, (d.new_due_at at time zone 'Asia/Kolkata')::date, c.name
      from date_questions d join orders o on o.id = d.order_id join customers c on c.id = o.customer_id
      where d.store_id = current_shop() and d.status = 'asked' and (d.new_due_at at time zone 'Asia/Kolkata')::date between $1 and $2 limit 200`, [from, to])
  const room = await roomOfDays(db, from)
  const canUndo = await one(db, `select who, person_name(who) "by", created_at "at" from plan_changes where store_id = current_shop() and undone_at is null and why in ('pulled', 'by_hand')
    and (created_at at time zone 'Asia/Kolkata')::date = (now() at time zone 'Asia/Kolkata')::date order by id desc limit 1`)
  const days = Array.from({ length: count }, (_, i) => addDays(from, i)).map(d => {
    const own = work.filter(w => w.day === d || (d === now && w.day < now && !w.done))
    return { day: d, holds: room(d), ...touched(d), used: own.reduce((n, w) => w.done ? n : n + w.size, 0), work: own, due: due.filter(o => o.day === d), asks: asks.filter(a => a.day === d) }
  })
  return { today: now, plan: await planNumber(db), days, tasks, undo: canUndo ?? null }
}, true)

/** What was changed by hand on single days. `holds` of a day is what is left after that, so a closed one holds nothing. */
async function daysOf(db: Db, from: string, to: string) {
  const shut = (await shopRules(db)).closedWeekdays, rows = new Map((await many<{ day: string }>(db, `select day, closed, to_char(opens, 'HH24:MI') "opens", to_char(closes, 'HH24:MI') "closes", notice_hours "noticeHours"
    from store_days where store_id = current_shop() and day between $1 and $2`, [from, to])).map(({ day: d, ...r }) => [d, r]))
  return (d: string) => ({ closed: false, opens: null, closes: null, noticeHours: null, ...rows.get(d), weekly: shut.includes(weekday(d)) })
}

/** A month in numbers only, because a phone should not load thirty days of orders to draw thirty small boxes. And the next festivals, so nobody is surprised by them. */
export const planMonth = (me: Member, query: URLSearchParams) => inShop(me.storeId, async db => {
  const now = today(), from = day(query.get('from') ?? now, 'from'), count = whole(Number(query.get('days') ?? 31), 'days', 1, 42), to = addDays(from, count - 1)
  const number = async (sql: string) => new Map((await many<{ day: string; n: number }>(db, sql, [from, to])).map(r => [r.day, r.n]))
  const used = await number(`select w.work_on "day", sum(w.size) n from order_work w join orders o on o.id = w.order_id where w.store_id = current_shop() and w.done_at is null and o.state in ('confirmed', 'in_progress') and w.work_on between $1 and $2 group by 1`)
  const due = await number(`select (o.due_at at time zone 'Asia/Kolkata')::date "day", count(*) n from orders o where o.store_id = current_shop() and ${COMES} and (o.due_at at time zone 'Asia/Kolkata')::date between $1 and $2 group by 1`)
  const tasks = await tasksOf(db, from, to), room = await roomOfDays(db, from), touched = await daysOf(db, from, to), soon = addDays(now, 45)
  return {
    today: now, events: nextEvents(now, 3).filter(e => e.day <= soon),
    days: Array.from({ length: count }, (_, i) => addDays(from, i)).map(d => ({ day: d, holds: room(d), ...touched(d), used: used.get(d) ?? 0,
      due: due.get(d) ?? 0, tasks: tasks.filter(t => t.day === d && !t.done).length })),
  }
}, true)

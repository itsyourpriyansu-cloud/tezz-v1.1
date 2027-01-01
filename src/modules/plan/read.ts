// The plan as a person reads it: what is left from before, each day, what is handed over, and the own list.
import { did, inShop, many, one } from '../../core/db.ts'
import { AppError } from '../../core/errors.ts'
import { type Body, day, maybe, text, uuid, whole, yes } from '../../core/input.ts'
import { addDays, today } from '../../core/time.ts'
import type { Member } from '../../http/route.ts'
import { refresh } from '../news/index.ts'
import { roomOfDays } from './days.ts'
import { planNumber } from './move.ts'

export const plan = (me: Member, query: URLSearchParams) => inShop(me.storeId, async db => {
  const now = today(), from = day(query.get('from') ?? now, 'from'), count = whole(Number(query.get('days') ?? 1), 'days', 1, 42), to = addDays(from, count - 1)
  const work = await many(db, `select w.id, w.order_id "order", w.name, w.step, w.work_on "day", w.first_on "first", w.last_on "last", w.size, w.fixed, w.done_at is not null "done", o.ref, o.state, o.due_at "due", c.name "buyer", i.item, i.answers
    from order_work w join orders o on o.id = w.order_id join customers c on c.id = o.customer_id
      left join lateral (select string_agg(title || case when quantity > 1 then ' × ' || quantity else '' end, ', ' order by title) item,
      jsonb_agg(answers) answers from order_items where order_id = o.id) i on true
    where w.store_id = current_shop() and o.state in ('confirmed', 'in_progress',
    'ready') and (w.work_on between $1 and $2 or (w.work_on < $3 and $3 between $1 and $2 and w.done_at is null))
    order by w.work_on, w.place nulls last, o.due_at, w.step`, [from, to, now])
  const due = await many(db, `select o.id, o.ref, o.state, o.due_at "due", o.due_to "until", (o.due_at at time zone 'Asia/Kolkata')::date "day", o.handover, c.name "buyer", o.total_paise - o.paid_paise - o.cash_paise "leftPaise",
      (select string_agg(title, ', ' order by title) from order_items where order_id = o.id) "item"
    from orders o join customers c on c.id = o.customer_id where o.store_id = current_shop() and o.state in ('confirmed', 'in_progress', 'ready') and (o.due_at at time zone 'Asia/Kolkata')::date between $1 and $2 order by o.due_at`, [from, to])
  const tasks = await many(db, `select t.id, t.title, t.day, t.done_at is not null "done", t.order_id "order" from tasks t where t.store_id = current_shop() and (t.done_at is null or t.done_at > now() - interval '12 hours') and (t.day is null or t.day <= $1) order by t.day nulls last, t.created_at limit 100`, [to])
  const closed = new Map((await many<{ day: string; closed: boolean }>(db,
    'select day, closed from store_days where store_id = current_shop() and day between $1 and $2', [from, to])).map(d => [d.day, d.closed]))
  const room = await roomOfDays(db, from)
  const canUndo = await one(db, `select who, person_name(who) "by", created_at "at" from plan_changes where store_id = current_shop() and undone_at is null and why in ('pulled', 'by_hand')
    and (created_at at time zone 'Asia/Kolkata')::date = (now() at time zone 'Asia/Kolkata')::date order by id desc limit 1`)
  const days = Array.from({ length: count }, (_, i) => addDays(from, i)).map(d => {
    const own = work.filter(w => w.day === d || (d === now && w.day < now && !w.done))
    return { day: d, holds: room(d), closed: closed.get(d) ?? false, used: own.reduce((n, w) => w.done ? n : n + w.size, 0), work: own, due: due.filter(o => o.day === d) }
  })
  return { today: now, plan: await planNumber(db), days, tasks, undo: canUndo ?? null }
}, true)

export const addTask = (me: Member, b: Body) => inShop(me.storeId, async db => {
  const made = await one(db, `insert into tasks (store_id, title, day, order_id) values (current_shop(), $1, $2, $3) returning id`, [text(b.title, 'title', 120), maybe(b.day, v => day(v)), maybe(b.order, v => uuid(v, 'order'))])
  await refresh(db)
  return made
})
export const doneTask = (me: Member, id: string, b: Body) => inShop(me.storeId, async db => {
  if (!await did(db, 'update tasks set done_at = case when $2 then now() end where id = $1', [id, yes(b.done ?? true, 'done')])) throw new AppError('NOT_FOUND')
  await refresh(db)
  return { ok: true }
})

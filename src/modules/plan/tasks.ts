// The shop's own list: what to remember, with an hour, a reminder, for one order, or again and again. Owner and helpers share it.
import { type Db, did, inShop, many, one } from '../../core/db.ts'
import { AppError } from '../../core/errors.ts'
import { type Body, day, list, maybe, oneOf, text, time, uuid, whole, yes } from '../../core/input.ts'
import { addDays, DAY, dayOf, minutes, moment, today } from '../../core/time.ts'
import type { Member } from '../../http/route.ts'
import { comesOn, newestDay, nextDay, type Repeat } from '../../rules/repeat.ts'
import { may } from '../../rules/rights.ts'
import { refresh, tell } from '../news/index.ts'

type Row = {
  id: string; title: string; day: string | null; time: string | null; minutes: number | null; note: string | null; repeats: Repeat['repeats'] | null; weekdays: number[]; first: string | null
  remindBefore: number | null; order: string | null; done: boolean; hides: boolean; skips: string[]
}
export type Task = Omit<Row, 'first' | 'skips'> & { buyer: string | null; over: boolean }
const ROW = `t.id, t.title, t.day, to_char(t.at_time, 'HH24:MI') "time", t.minutes, t.note, t.repeats, t.weekdays, t.first_day "first", t.remind_before "remindBefore", t.order_id "order", t.done_at is not null "done", t.hides,
  coalesce((select array_agg(s.day::text) from task_skips s where s.task_id = t.id), '{}') "skips"`
const bad = (field: string) => new AppError('BAD_INPUT', { field })
/** Without an hour the day begins at 9, for a reminder. */
const MORNING = '09:00'
const rhythm = (t: Row): Repeat | null => t.repeats && { repeats: t.repeats, first: t.first!, weekdays: t.weekdays }
const waiting = (t: Row, now: string) => newestDay(rhythm(t)!, t.day!, now, t.skips)

/** Everything up to `to`, also what was left from before. One that repeats stands on each of its days. `over`: its order ended, so the page asks if it is still needed. */
export async function tasksOf(db: Db, from: string, to: string, order: string | null = null, hides = false): Promise<Task[]> {
  const rows = await many<Row & { buyer: string | null; over: boolean }>(db, `select ${ROW}, c.name "buyer", coalesce(o.state in ('cancelled', 'expired') and t.created_at < o.state_at, false) "over"
    from tasks t left join orders o on o.id = t.order_id left join customers c on c.id = o.customer_id where t.store_id = current_shop() and ($2::uuid is null or t.order_id = $2) and (t.hides or not $3)
    and (t.done_at is null or t.done_at > now() - interval '12 hours') and (t.day is null or t.day <= $1) order by t.day nulls last, t.at_time nulls first, t.created_at limit 200`, [to, order, hides])
  return rows.flatMap(row => {
    const { first: _, skips, ...t } = row, r = rhythm(row)
    if (!r) return [t]
    const now = waiting(row, today()), days = now <= to ? [now] : []
    for (let d = nextDay(r, now < from ? from : addDays(now, 1), skips); d && d <= to; d = nextDay(r, addDays(d, 1), skips)) days.push(d)
    return days.map(d => ({ ...t, day: d }))
  })
}

/** The hours in which the owner is not free, for the days a buyer may choose. Without an hour it is the whole day. */
export async function hiddenHours(db: Db, from: string, to: string): Promise<(on: string, hour: string | null) => boolean> {
  const away = (await tasksOf(db, from, to, null, true)).filter(t => !t.done)
  return (on, hour) => away.some(t => t.day === on && (!t.time || (hour !== null && minutes(hour) < minutes(t.time) + (t.minutes ?? 60) && minutes(t.time) < minutes(hour) + 60)))
}

function read(me: Member, b: Body) {
  const hides = b.hides === undefined ? null : yes(b.hides, 'hides')
  if (hides && !may(me.role, 'edit_shop')) throw new AppError('OWNER_ONLY')
  const on = maybe(b.day, v => day(v)), at = maybe(b.time, v => time(v)), repeats = maybe(b.repeats, v => oneOf(v, 'repeats', ['day', 'week', 'month'])), order = maybe(b.order, v => uuid(v, 'order'))
  if (!on && (at || repeats || hides || b.remindBefore != null)) throw bad('day')
  // A task of an order moves with the order, so it cannot have a rhythm of its own.
  if (repeats && order) throw bad('repeats')
  return {
    title: text(b.title, 'title', 120), day: on, time: at, minutes: at ? maybe(b.minutes, v => whole(v, 'minutes', 5, 720)) : null, note: maybe(b.note, v => text(v, 'note', 1000)),
      repeats, order, hides,
    weekdays: repeats === 'week' ? [...new Set(list(b.weekdays ?? [], 'weekdays', 7).map(d => whole(d, 'weekdays', 0, 6)))].sort() : [],
    remindBefore: on ? maybe(b.remindBefore, v => whole(v, 'remindBefore', 0, 2880)) : null,
  }
}
type Wanted = ReturnType<typeof read>
/** The first day it really falls on: "every Monday, from Thursday on" begins on Monday. */
const firstDay = (t: Wanted) => t.repeats ? nextDay({ repeats: t.repeats, first: t.day!, weekdays: t.weekdays }, t.day!)! : t.day
async function insert(db: Db, t: Wanted): Promise<{ id: string }> {
  const on = firstDay(t), made = (await one<{ id: string }>(db, `insert into tasks (store_id, title, day, order_id, at_time, minutes, note, repeats, weekdays, first_day, remind_before, hides) values (current_shop(), $1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11) returning id`,
    [t.title, on, t.order, t.time, t.minutes, t.note, t.repeats, t.weekdays, t.repeats ? on : null, t.remindBefore, t.hides ?? false]))!
  await ring(db, made.id)
  return made
}
async function locked(db: Db, id: string): Promise<Row> {
  await db.query('select from tasks where id = $1 for update', [id])
  const t = await one<Row>(db, `select ${ROW} from tasks t where t.id = $1`, [id])
  if (!t) throw new AppError('NOT_FOUND')
  return t
}
const skip = (db: Db, id: string, on: string) => db.query('insert into task_skips (store_id, task_id, day) values (current_shop(), $1, $2) on conflict do nothing', [id, on])
/** One day of a task that repeats is over. The task goes on to its next one. */
async function pass(db: Db, t: Row, on: string): Promise<void> {
  if (on > waiting(t, today())) { await skip(db, t.id, on); return }
  const next = nextDay(rhythm(t)!, addDays(on, 1), t.skips)
  await db.query('update tasks set day = coalesce($2, day), done_at = case when $2::date is null then now() end where id = $1', [t.id, next ?? null])
}
/** True while this day of it is still to come or to do. */
const open = (t: Row, on: string) => !t.done && on >= t.day! && comesOn(rhythm(t)!, on) && !t.skips.includes(on)

export const addTask = (me: Member, b: Body) => inShop(me.storeId, async db => {
  const made = await insert(db, read(me, b))
  await refresh(db)
  return made
})
/** `only`: just this one day of a task that repeats. That day becomes a task of its own, and the others stay as they are. */
export const changeTask = (me: Member, id: string, b: Body) => inShop(me.storeId, async db => {
  const was = await locked(db, id), t = read(me, b), only = maybe(b.only, v => day(v, 'only'))
  if (only && was.repeats) {
    if (!open(was, only)) throw new AppError('PLAN_CHANGED')
    await pass(db, was, only)
    await insert(db, { ...t, hides: t.hides ?? was.hides, repeats: null, weekdays: [] })
  } else {
    // The same rhythm and day: then it still counts from its first day, so the 31st stays the 31st.
    const same = was.repeats === t.repeats && String(was.weekdays) === String(t.weekdays) && was.repeats && t.day === waiting(was, today()), on = same ? was.day : firstDay(t)
    await db.query(`update tasks set title = $2, day = $3, order_id = $4, at_time = $5, minutes = $6, note = $7, repeats = $8, weekdays = $9, first_day = $10, remind_before = $11, hides = coalesce($12, hides) where id = $1`,
      [id, t.title, on, t.order, t.time, t.minutes, t.note, t.repeats, t.weekdays, same ? was.first : t.repeats ? on : null, t.remindBefore, t.hides])
    if (!same) await db.query('delete from task_skips where task_id = $1', [id])
  }
  await ring(db, id)
  await refresh(db)
  return { ok: true }
})
/** Off the list. With a day, a task that repeats is left out on that day only. */
export const dropTask = (me: Member, id: string, query: URLSearchParams) => inShop(me.storeId, async db => {
  const t = await locked(db, id), on = maybe(query.get('day'), v => day(v))
  if (on && t.repeats) {
    if (open(t, on)) await pass(db, t, on)
    await ring(db, id)
  } else {
    await db.query('update notices set done_at = now(), done_by = $2 where task_id = $1 and done_at is null', [id, me.userId])
    await db.query('delete from tasks where id = $1', [id])
  }
  await refresh(db)
  return { ok: true }
})
/** `day`: which day of a task that repeats. Without it the one that waits now. Two taps on the same one tick it once. */
export const doneTask = (me: Member, id: string, b: Body) => inShop(me.storeId, async db => {
  const done = yes(b.done ?? true, 'done'), t = await locked(db, id), now = today()
  if (!t.repeats) await db.query('update tasks set done_at = case when $2 then now() end where id = $1', [id, done])
  else if (done) {
    const at = waiting(t, now), on = maybe(b.day, v => day(v)) ?? (at <= now ? at : null)
    if (on && open(t, on)) await pass(db, t, on)
  } else {
    const on = day(b.day)
    if (!comesOn(rhythm(t)!, on)) throw bad('day')
    await db.query('delete from task_skips where task_id = $1 and day = $2', [id, on])
    await db.query('update tasks set day = least(day, $2), done_at = null where id = $1', [id, on])
  }
  if (done) await db.query('update notices set done_at = now(), done_by = $2 where task_id = $1 and done_at is null', [id, me.userId])
  await ring(db, id)
  await refresh(db)
  return { ok: true }
})
/** "Yes, I still need it": the order is over, the task stays and belongs to nobody. */
export const keepTask = (me: Member, id: string) => inShop(me.storeId, async db => {
  if (!await did(db, 'update tasks set order_id = null where id = $1', [id])) throw new AppError('NOT_FOUND')
  await refresh(db)
  return { ok: true }
})

/** When work or a promised day moves by some days, the tasks of that order go with it, but never into the past. */
export async function moveTasks(db: Db, orderId: string, days: number): Promise<void> {
  if (!days) return
  for (const { id } of await many<{ id: string }>(db,
    'update tasks set day = greatest(day + $2::int, $3::date) where order_id = $1 and done_at is null and day >= $3 returning id', [orderId, days, today()])) await ring(db, id)
}

/** Writes down when it rings next. What is already over does not ring. */
async function ring(db: Db, id: string): Promise<void> {
  const t = await one<Row>(db, `select ${ROW} from tasks t where t.id = $1`, [id])
  if (!t) return
  const at = (on: string) => moment(on, t.time ?? MORNING).getTime() - t.remindBefore! * 60_000, r = rhythm(t), now = Date.now()
  let on: string | null | undefined = t.done || t.remindBefore === null ? null : t.day
  if (r && on) for (on = nextDay(r, on > today() ? on : today(), t.skips); on && at(on) <= now;) on = nextDay(r, addDays(on, 1), t.skips)
  await db.query('update tasks set remind_at = $2 where id = $1', [id, on && at(on) > now ? new Date(at(on)) : null])
}
/** What the clock calls: tells about every task whose time has come, once for each day. */
export async function remindTasks(db: Db): Promise<void> {
  for (const t of await many<Row & { rings: Date }>(db, `select ${ROW}, t.remind_at "rings" from tasks t where t.store_id = current_shop() and t.remind_at <= now() for update of t skip locked`)) {
    const on = dayOf(new Date(t.rings.getTime() + (t.remindBefore ?? 0) * 60_000)), late = Date.now() - t.rings.getTime() > DAY
    if (!t.done && !late && !t.skips.includes(on)) {
      const about = (await one<{ id: string }>(db, `select md5($1 || ':' || $2)::uuid id`, [t.id, on]))!.id
      await tell(db, 'shop', 'task_due', { about })
      await db.query(`update notices set task_id = $2, task_day = $3 where event = 'task_due' and about_id = $1`, [about, t.id, on])
    }
    await ring(db, t.id)
  }
}

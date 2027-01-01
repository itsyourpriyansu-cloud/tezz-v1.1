// Moving work. The app suggests, a person taps, and it can be taken back. The buyer's date never changes here.
import { type Db, did, inShop, many, one } from '../../core/db.ts'
import { AppError } from '../../core/errors.ts'
import { type Body, day, objects, whole, yes } from '../../core/input.ts'
import { today } from '../../core/time.ts'
import type { Member } from '../../http/route.ts'
import { makeRoom } from '../../rules/make-room.ts'
import { type Move, whoWaits } from '../../rules/who-waits.ts'
import { refresh } from '../news/index.ts'
import { openWork, roomOfDays } from './days.ts'
import { moveTasks } from './tasks.ts'

/** The plan's number. It grows with every change, so a tap on an old picture of the plan is refused. */
export const planNumber = async (db: Db) => (await one<{ n: number }>(db, 'select coalesce(max(id), 0) n from plan_changes where store_id = current_shop()'))!.n

type Found = { moves: Move[]; over: { used: number; holds: number } | null }
/** `over`: nobody can wait, so the day would hold more than it should. Then the seller chooses. */
async function find(db: Db, id: string, to: string): Promise<Found> {
  const now = today(), works = await openWork(db), w = works.find(x => x.id === id)
  if (!w) throw new AppError('WORK_DONE')
  if (w.day === to || to < now || to < w.first || to > w.last) throw new AppError('CANNOT_MOVE', { first: w.first > now ? w.first : now, last: w.last })
  const siblings = works.filter(x => x.order === w.order)
  if (siblings.some(x => x.step < w.step ? x.day > to : x.step > w.step && x.day < to)) throw new AppError('CANNOT_MOVE', { first: w.first, last: w.last })
  const room = await roomOfDays(db, now), moves = whoWaits(works, id, to, now, room)
  if (moves) return { moves, over: null }
  const used = works.reduce((n, x) => x.day === to || x.id === id ? n + x.size : n, 0)
  return { moves: [{ work: id, from: w.day, to }], over: { used, holds: room(to) } }
}

/** Shows what would happen. Nothing is saved. */
export const tryMove = (me: Member, id: string, b: Body) => inShop(me.storeId, async db => {
  const number = await planNumber(db), { moves, over } = await find(db, id, day(b.to, 'to')), names = await namesOf(db, moves.map(m => m.work))
  return { plan: number, over, moves: moves.map(m => ({ ...m, ...names.get(m.work) })) }
}, true)
const namesOf = async (db: Db, works: string[]) => new Map((await many(db, `select w.id, w.name, w.order_id "order", w.fixed, c.name buyer, o.ref, o.due_at due, (select string_agg(title, ', ' order by title) from order_items where order_id = o.id) item
  from order_work w join orders o on o.id = w.order_id join customers c on c.id = o.customer_id where w.id = any($1)`, [works])).map(r => [r.id, r]))

/** A day is closed, or holds less: where could its work go? Nothing is saved. `left`: for these the buyer has to be asked. */
const findRoom = async (db: Db, on: string, keep: number) => { const now = today(); return makeRoom(await openWork(db), on, keep, now, await roomOfDays(db, now)) }
export const tryDay = (me: Member, on: string, b: Body) => inShop(me.storeId, async db => {
  const number = await planNumber(db), { moves, left } = await findRoom(db, on, whole(b.holds, 'holds', 0, 1000)), names = await namesOf(db, [...moves.map(m => m.work), ...left])
  return { plan: number, moves: moves.map(m => ({ ...m, ...names.get(m.work) })), left: left.map(id => names.get(id)) }
}, true)
/** Moves the work away as the person has seen it. Inside the same step as the change of the day itself. */
export async function emptyDay(db: Db, me: Member, on: string, keep: number, b: Body): Promise<void> {
  await lockPlan(db, whole(b.plan, 'plan', 0, Number.MAX_SAFE_INTEGER))
  const { moves } = await findRoom(db, on, keep), shown = objects(b.moves, 'moves', 500)
  if (shown.length !== moves.length || moves.some((m, i) => shown[i]!.work !== m.work || shown[i]!.to !== m.to)) throw new AppError('PLAN_CHANGED')
  for (const m of moves) await db.query('update order_work set work_on = $2, place = null where id = $1', [m.work, m.to])
  if (moves.length) await saved(db, me, 'pulled', moves)
}

export const move = (me: Member, id: string, b: Body) => inShop(me.storeId, async db => {
  await lockPlan(db, whole(b.plan, 'plan', 0, Number.MAX_SAFE_INTEGER))
  const { moves, over } = await find(db, id, day(b.to, 'to')), shown = objects(b.moves, 'moves', 500, 1)
  // The person said yes to what they saw. A new order in between can change who waits, so both have to be the same.
  if (shown.length !== moves.length || moves.some((m, i) => shown[i]!.work !== m.work || shown[i]!.to !== m.to)) throw new AppError('PLAN_CHANGED')
  // Too much on one day needs a clear yes.
  if (over && b.tooMuch !== true) throw new AppError('DAY_FULL', over)
  for (const m of moves) await db.query('update order_work set work_on = $2, place = null where id = $1', [m.work, m.to])
  return saved(db, me, moves.length > 1 ? 'pulled' : 'by_hand', moves)
})

export const pin = (me: Member, id: string, b: Body) => inShop(me.storeId, async db => {
  await lockPlan(db)
  if (!await did(db, 'update order_work set fixed = $2 where id = $1 and done_at is null', [id, yes(b.on, 'on')])) throw new AppError('WORK_DONE')
  return saved(db, me, 'pin', [])
})

/** One step is finished, or not after all. The first tick starts the order, and from then on its words are fixed. */
export const tick = (me: Member, id: string, b: Body) => inShop(me.storeId, async db => {
  const done = yes(b.done ?? true, 'done'), w = await one<{ order_id: string; state: string }>(db,
    'select w.order_id, o.state from order_work w join orders o on o.id = w.order_id where w.id = $1 for update of o', [id])
  if (!w || !['confirmed', 'in_progress'].includes(w.state)) throw new AppError('WORK_DONE')
  await lockPlan(db)
  await db.query('update order_work set done_at = case when $2 then now() end where id = $1', [id, done])
  if (done && w.state === 'confirmed') {
    await asPerson(db, me)
    await db.query(`update orders set state = 'in_progress' where id = $1`, [w.order_id])
  }
  const left = (await one<{ n: number }>(db, 'select count(*) n from order_work where order_id = $1 and done_at is null', [w.order_id]))!.n
  return { ...await saved(db, me, 'done', []), order: w.order_id, allDone: left === 0 }
})

/** Everything the last move changed goes back together, as long as it was today and nothing of it is finished. */
export const undo = (me: Member) => inShop(me.storeId, async db => {
  await lockPlan(db)
  const last = await one<{ id: number; moves: Move[] }>(db, `select id, moves from plan_changes where store_id = current_shop() and undone_at is null and why in ('pulled', 'by_hand')
    and (created_at at time zone 'Asia/Kolkata')::date = (now() at time zone 'Asia/Kolkata')::date order by id desc limit 1`)
  if (!last) throw new AppError('NOTHING_TO_UNDO')
  for (const m of last.moves) if (!await did(db,
    'update order_work set work_on = $2 where id = $1 and work_on = $3 and done_at is null and first_on <= $2 and last_on >= $2',
    [m.work, m.from, m.to])) throw new AppError('NOTHING_TO_UNDO')
  await db.query('update plan_changes set undone_at = now() where id = $1', [last.id])
  return saved(db, me, 'undo', last.moves.map(m => ({ work: m.work, from: m.to, to: m.from })))
})

async function lockPlan(db: Db, seen?: number) {
  await db.query('select from stores where id = current_shop() for no key update')
  if (seen !== undefined && await planNumber(db) !== seen) throw new AppError('PLAN_CHANGED')
}
async function saved(db: Db, me: Member, why: string, moves: Move[]) {
  const made = await one<{ id: number }>(db,
    'insert into plan_changes (store_id, who, why, moves) values (current_shop(), $1, $2, $3) returning id', [me.userId, why, JSON.stringify(moves)])
  // "Buy the ribbon" belongs to the work, so it moves by as many days as the first step of its order.
  if (moves.length) for (const o of await many<{ order_id: string; days: number }>(db, `select distinct on (w.order_id) w.order_id, x."to" - x."from" days from jsonb_to_recordset($1) x(work uuid, "from" date, "to" date)
    join order_work w on w.id = x.work order by w.order_id, w.step`, [JSON.stringify(moves)])) await moveTasks(db, o.order_id, o.days)
  await refresh(db)
  return { plan: made!.id }
}
/** So the story of the order says which person did it. */
export const asPerson = (db: Db, me: Member) => db.query(`select set_config('app.who', 'shop', true), set_config('app.person', $1, true)`, [me.userId])

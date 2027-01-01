// The seller does nothing to get a plan. It comes from the orders.
import type { Db } from '../../core/db.ts'
import { clockOf, dayOf, today } from '../../core/time.ts'
import { dayFor, stepsOf } from '../../rules/work-days.ts'
import { kindOfShop } from '../../rules/kinds.ts'
import { shopRules } from '../shops/index.ts'
import { openWork, roomOfDays } from './days.ts'

type Order = { id: string; dueAt: Date; courier: boolean; points: number; freshDays: number; steps: string[] }
/** Finds a day for each step. Called again when the promised day changes: what is done stays done. */
export async function planWork(db: Db, o: Order): Promise<void> {
  if (o.points < 1) return                                   // ready boxes need no work
  const makes = kindOfShop((await shopRules(db)).kind).makes, now = today(), room = await roomOfDays(db, now)
  const load = new Map<string, number>()
  for (const w of await openWork(db)) if (w.order !== o.id) load.set(w.day, (load.get(w.day) ?? 0) + w.size)
  let notBefore = now
  for (const s of stepsOf({ today: now, dueDay: dayOf(o.dueAt), dueHour: clockOf(o.dueAt), courier: o.courier, freshDays: o.freshDays, points: o.points, steps: o.steps, makes })) {
    const day = dayFor(s, makes, notBefore, d => room(d) - (load.get(d) ?? 0))
    load.set(day, (load.get(day) ?? 0) + s.size)
    notBefore = day
    await db.query(`insert into order_work (store_id, order_id, step, name, work_on, first_on, last_on, size) values (current_shop(), $1, $2, $3, $4, $5, $6, $7)
      on conflict (order_id, step) do update set work_on = excluded.work_on, first_on = excluded.first_on, last_on = excluded.last_on, fixed = false where order_work.done_at is null`, [o.id, s.step, s.name, day, s.first < day ? s.first : day, s.last > day ? s.last : day, Math.min(100, s.size)])
  }
}

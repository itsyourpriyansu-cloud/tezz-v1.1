// Time passes without anybody tapping: what was not paid, not answered or not looked at comes to an end.
import { type Db, inShop, many, one, pool } from '../../core/db.ts'
import { info, kindOf, problem } from '../../core/log.ts'
import { today } from '../../core/time.ts'
import { tell } from '../news/index.ts'
import { remindTasks } from '../plan/index.ts'

/** One short step for each shop. So a fault in one shop, or two workers at once, stop nobody else. */
export async function runTimers(): Promise<void> {
  for (const { id } of await many<{ id: string }>(pool, 'select * from shops_with_timers() id')) {
    try {
      for (let n = 0; n < 500; n++) {
        const { t } = (await inShop(id, db => one<{ t: Record<string, number> }>(db, 'select run_timers() t')))!
        if (Object.values(t).some(Boolean)) info('timers', t)
        if (!t.unpaid && !t.dates) break
      }
    } catch (err) { problem('timer_failed', kindOf(err)) }
  }
  for (const { id } of await many<{ id: string }>(pool, 'select * from shops_to_remind() id')) {
    try { await inShop(id, remind) } catch (err) { problem('reminder_failed', kindOf(err)) }
  }
}
/** What the shop should hear now: its own tasks, what nobody collected, a food licence that ends, and the evening before, what there is to make. */
async function remind(db: Db): Promise<void> {
  await remindTasks(db)
  for (const o of await many<{ id: string; decide: boolean }>(db, `select id, due_to < now() - interval '24 hours' as decide from orders where store_id = current_shop() and state = 'ready' and handover <> 'courier'
    and due_to between now() - interval '14 days' and now() - interval '1 hour'`)) await tell(db, o.decide ? 'owner' : 'shop', o.decide ? 'nobody_came' : 'not_collected', { about: o.id, order: o.id })
  const s = await one<{ over: boolean; step: string }>(db, `select fssai_ends_on < $1 as "over", licence_step(id, fssai_ends_on) as step from stores where id = current_shop() and status in ('live', 'paused') and fssai_ends_on <= $1::date + 30`, [today()])
  if (s) {
    // The next step takes the place of the last one.
    await db.query(`update notices set done_at = now() where event in ('licence_ends', 'licence_over') and about_id <> $1 and done_at is null`, [s.step])
    await tell(db, 'owner', s.over ? 'licence_over' : 'licence_ends', { about: s.step })
  }
  const evening = await one<{ id: string }>(db, `select md5(w.store_id || ':' || w.work_on)::uuid id from order_work w join orders o on o.id = w.order_id where w.store_id = current_shop() and w.done_at is null and w.work_on = $1::date + 1
    and o.state in ('confirmed', 'in_progress') and extract(hour from now() at time zone 'Asia/Kolkata') = 20 limit 1`, [today()])
  if (evening) await tell(db, 'shop', 'kitchen', { about: evening.id })
}

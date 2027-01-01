// Time passes without anybody tapping: what was not paid, not answered or not looked at comes to an end.
import { inShop, many, one, pool } from '../../core/db.ts'
import { info, kindOf, problem } from '../../core/log.ts'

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
}

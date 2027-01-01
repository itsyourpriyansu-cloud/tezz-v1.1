// How full the days are, and the open work on them.
import { type Db, many } from '../../core/db.ts'
import { weekday } from '../../core/time.ts'
import type { Room, Work } from '../../rules/who-waits.ts'
import { shopRules } from '../shops/index.ts'

/** What each day holds. A day nobody touched is a usual day. */
export async function roomOfDays(db: Db, from: string): Promise<Room> {
  const shop = await shopRules(db)
  const days = new Map((await many<{ day: string; holds: number | null; closed: boolean }>(db,
    'select day, holds, closed from store_days where store_id = current_shop() and day >= $1', [from])).map(d => [d.day, d]))
  return day => {
    const d = days.get(day)
    return d?.closed || shop.closedWeekdays.includes(weekday(day)) ? 0 : d?.holds ?? shop.dayHolds
  }
}
/** Work that is not done yet, of orders that are going on. An unpaid order counts, because its day is kept too. */
export const openWork = (db: Db): Promise<Work[]> => many<Work>(db, `select w.id, w.order_id "order", w.step, w.work_on "day", w.first_on "first", w.last_on "last", w.size, w.fixed,
    o.state = 'in_progress' and exists (select from order_work x where x.order_id = w.order_id and x.done_at is not null) "started"
  from order_work w join orders o on o.id = w.order_id where w.store_id = current_shop() and w.done_at is null and o.state in ('pending_payment', 'confirmed', 'in_progress') order by w.work_on, w.id`)

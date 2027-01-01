// On which days an own task comes again. Counted from its first day, so "every month on the 31st" is 28 February and then 31 March again.
import { addDays, weekday } from '../core/time.ts'

/** `weekdays`: only for every week. Empty is the weekday of the first day. */
export type Repeat = { repeats: 'day' | 'week' | 'month'; first: string; weekdays: number[] }
const daysInMonth = (day: string) => Number(addDays(`${addDays(`${day.slice(0, 7)}-01`, 31).slice(0, 7)}-01`, -1).slice(8))

export function comesOn(r: Repeat, day: string): boolean {
  if (day < r.first) return false
  if (r.repeats === 'day') return true
  if (r.repeats === 'week') return (r.weekdays.length ? r.weekdays : [weekday(r.first)]).includes(weekday(day))
  return Number(day.slice(8)) === Math.min(Number(r.first.slice(8)), daysInMonth(day))
}
/** The first day from `from` on that is not left out. Nothing, when a year and more of it was left out. */
export function nextDay(r: Repeat, from: string, skips: string[] = []): string | undefined {
  for (let i = 0, d = from < r.first ? r.first : from; i < 400; i++, d = addDays(d, 1)) if (comesOn(r, d) && !skips.includes(d)) return d
  return undefined
}
/** Somebody forgot it for a week: then only the newest one counts, and not seven of them. */
export function newestDay(r: Repeat, waiting: string, today: string, skips: string[] = []): string {
  for (let d = today; d > waiting; d = addDays(d, -1)) if (comesOn(r, d) && !skips.includes(d)) return d
  return waiting
}

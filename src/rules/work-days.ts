// When does the work for an order have to be done? From the promised hour back to the first possible day.
import { addDays } from '../core/time.ts'

export type Step = { step: number; name: string; first: string; last: string; size: number }
type Order = { today: string; dueDay: string; dueHour: string; courier: boolean; freshDays: number; points: number; steps: string[]; makes: 'late' | 'early' }

/** Food: as late as possible, and not before it would stop being fresh. Everything else: as soon as possible, and one day of reserve. */
export function stepsOf(o: Order): Step[] {
  const atLeast = (day: string, min: string) => day < min ? min : day
  const end = o.makes === 'late' ? (o.dueHour < '13:00' ? addDays(o.dueDay, -1) : o.dueDay) : addDays(o.dueDay, o.courier ? -2 : -1)
  const begin = atLeast(o.makes === 'late' ? addDays(o.dueDay, -o.freshDays) : o.today, o.today), n = o.steps.length
  return o.steps.map((name, i) => {
    // Each step has its own day when there is time for that.
    const last = atLeast(addDays(end, i + 1 - n), begin)
    return { step: i + 1, name, first: begin, last, size: Math.max(1, Math.round(o.points / n)) }
  })
}

/** The day to put it on: the latest with room, or the earliest. With no room anywhere it stays on the last day, and the plan shows that day as too full. */
export function dayFor(s: Step, makes: 'late' | 'early', notBefore: string, free: (day: string) => number): string {
  const days: string[] = []
  for (let d = s.first > notBefore ? s.first : notBefore; d <= s.last; d = addDays(d, 1)) days.push(d)
  if (makes === 'late') days.reverse()
  return days.find(d => free(d) >= s.size) ?? (s.last > notBefore ? s.last : notBefore)
}

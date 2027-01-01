// "Make this one today." When the day is full, who can wait? Only counting, so it is free, always the same, and can be explained.
// The five rules: move as few as possible. Whoever has the most time left waits first. Never past the last day, so nobody is late.
// Never touch what is pinned or started. And if the next day is full too, the same rule goes on there, for three orders at most.
import { addDays } from '../core/time.ts'

export type Work = { id: string; order: string; step: number; day: string; first: string; last: string; size: number; fixed: boolean; started: boolean }
export type Move = { work: string; from: string; to: string }
/** How much a day holds. A closed day holds nothing. */
export type Room = (day: string) => number

const MOST_MOVES = 3, MOST_TRIES = 3_000

/** Gives the moves, with the wanted work first, or nothing when nobody can wait. */
export function whoWaits(works: readonly Work[], wanted: string, to: string, today: string, room: Room): Move[] | undefined {
  const start = new Map(works.map(w => [w.id, w.day])), byId = new Map(works.map(w => [w.id, w])), target = byId.get(wanted)
  if (!target || target.day === to) return undefined
  const day = new Map(start).set(wanted, to)
  const load = (d: string) => works.reduce((n, w) => day.get(w.id) === d ? n + w.size : n, 0)
  /** A later step of one order never sits before an earlier one. */
  const inOrder = (w: Work) => works.every(o => o.order !== w.order || o.id === w.id || (o.step < w.step ? day.get(o.id)! <= day.get(w.id)! : day.get(o.id)! >= day.get(w.id)!))
  if (!inOrder(target)) return undefined
  let tries = 0

  const solve = (full: string[], left: number): boolean => {
    const over = full.find(d => load(d) > room(d))
    if (!over) return true
    if (!left) return false
    const canWait = works.filter(w => day.get(w.id) === over && w.id !== wanted && !w.fixed && !w.started && day.get(w.id) === start.get(w.id) && w.first <= w.last)
      .sort((a, b) => a.last === b.last ? a.size - b.size : a.last > b.last ? -1 : 1)
    for (const w of canWait) {
      for (const d of daysOf(w, over, today)) {
        if (++tries > MOST_TRIES) return false
        if (room(d) < w.size) continue
        day.set(w.id, d)
        if (inOrder(w) && solve([over, d, ...full], left - 1)) return true
        day.set(w.id, over)
      }
    }
    return false
  }
  // First with one move, then two, then three. So the answer is always the smallest one.
  for (let moves = 0; moves <= MOST_MOVES; moves++) {
    if (solve([to], moves)) {
      const moved = works.filter(w => w.id !== wanted && day.get(w.id) !== start.get(w.id))
      return [target, ...moved].map(w => ({ work: w.id, from: start.get(w.id)!, to: day.get(w.id)! }))
    }
  }
  return undefined
}

/** Later days first, the nearest one before the others. Then earlier ones. */
function daysOf(w: Work, now: string, today: string): string[] {
  const later: string[] = [], earlier: string[] = [], first = w.first > today ? w.first : today
  for (let d = addDays(now, 1); d <= w.last; d = addDays(d, 1)) later.push(d)
  for (let d = addDays(now, -1); d >= first; d = addDays(d, -1)) earlier.push(d)
  return [...later, ...earlier]
}

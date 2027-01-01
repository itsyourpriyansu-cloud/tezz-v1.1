// A day is closed, or gets less room. Which work goes to which other day? The promised days never change here.
import type { Move, Room, Work } from './who-waits.ts'

const apart = (a: string, b: string) => Math.abs(Date.parse(a) - Date.parse(b))
/**
 * `keep`: how much may stay on the day. `left`: no other day has room for these, or they are pinned, so a person has to decide.
 * shortcut: nobody on another day makes room for them, as they do when one work is moved by hand. Enough until days are full for weeks.
 */
export function makeRoom(works: Work[], day: string, keep: number, today: string, room: Room): { moves: Move[]; left: string[] } {
  const load = new Map<string, number>(), at = new Map(works.map(w => [w.id, w.day])), moves: Move[] = [], left: string[] = []
  for (const w of works) load.set(w.day, (load.get(w.day) ?? 0) + w.size)
  // When everything has to go, the one with the least time picks first. Otherwise the one that can wait longest goes.
  const on = works.filter(w => w.day === day).sort((a, b) => keep ? b.last.localeCompare(a.last) : a.last.localeCompare(b.last))
  for (const w of on) {
    if ((load.get(day) ?? 0) <= keep) break
    const near = works.filter(x => x.order === w.order && x.id !== w.id), days: string[] = []
    for (let d = new Date(`${w.first > today ? w.first : today}T00:00:00Z`), k = ''; (k = d.toISOString().slice(0, 10)) <= w.last; d.setUTCDate(d.getUTCDate() + 1)) {
      if (k !== day && (load.get(k) ?? 0) + w.size <= room(k) && near.every(x => x.step < w.step ? at.get(x.id)! <= k : at.get(x.id)! >= k)) days.push(k)
    }
    const to = w.fixed ? undefined : days.sort((a, b) => apart(a, day) - apart(b, day))[0]
    if (!to) { left.push(w.id); continue }
    load.set(day, load.get(day)! - w.size)
    load.set(to, (load.get(to) ?? 0) + w.size)
    at.set(w.id, to)
    moves.push({ work: w.id, from: day, to })
  }
  return { moves, left }
}

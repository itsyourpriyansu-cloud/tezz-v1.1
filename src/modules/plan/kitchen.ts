// The list for the kitchen: everything to make on one day, with the exact words and the allergies. Those two stand here and inside an order, never in the calendar.
import { inShop, many } from '../../core/db.ts'
import { day } from '../../core/input.ts'
import { DAY, today } from '../../core/time.ts'
import type { Member } from '../../http/route.ts'
import { type Egg, eggOf, isAllergy } from '../../rules/egg.ts'
import { kindOfShop } from '../../rules/kinds.ts'
import { shopRules } from '../shops/index.ts'
import { roomOfDays } from './days.ts'

type Item = { title: string; quantity: number; points: number; mark: 'veg' | 'egg' | 'nonveg' | null; answers: Record<string, string> }
type Line = {
  id: string; order: string; step: string; steps: number; no: number; size: number; day: string; done: Date | null
  ref: string; due: Date; until: Date; handover: string; notes: string | null; checked: Date | null
  asked: Date | null; buyer: string; phone: string | null; wish: string | null; photos: string[]; items: Item[]
}

export const kitchen = (me: Member, query: URLSearchParams) => inShop(me.storeId, async db => {
  const now = today(), on = day(query.get('day') ?? now), k = kindOfShop((await shopRules(db)).kind), named = (key: string) => k.questions.find(q => q.key === key)?.name ?? ''
  const rows = await many<Line>(db, `select w.id, w.order_id "order", w.name "step", w.step "no", w.size, w.work_on "day", w.done_at "done", (select count(*) from order_work x where x.order_id = o.id) "steps",
      o.ref, o.due_at "due", o.due_to "until", o.handover, o.notes, o.checked_at "checked", c.name "buyer", c.phone, q.wish, coalesce(q.photos, '{}') "photos",
      (select made_at from notices where event = 'please_check' and about_id = o.id limit 1) "asked",
      (select jsonb_agg(jsonb_build_object('title', i.title, 'quantity', i.quantity, 'points', i.points, 'answers', i.answers, 'mark', f.food_mark) order by i.title)
        from order_items i left join offering_variants v on v.id = i.variant_id left join offerings f on f.id = v.offering_id where i.order_id = o.id) "items"
    from order_work w join orders o on o.id = w.order_id join customers c on c.id = o.customer_id left join quotes q on q.id = o.quote_id
    where w.store_id = current_shop() and o.state in ('confirmed', 'in_progress', 'ready') and (w.work_on = $1 or (w.work_on < $1 and $1 = $2 and w.done_at is null)) order by o.due_at, w.step, w.id`, [on, now])
  const lines = rows.map(({ items, notes, wish, checked, asked, ...l }) => ({
    ...l, late: l.day < on, notes: notes === wish ? null : notes, wish,
    // Two days before, the buyer is asked to look at everything once more.
    unchecked: !checked && l.due.getTime() - Date.now() < 2 * DAY && !l.done ? { asked } : null,
    items: items.map(i => {
      const { [named('words')]: words, [named('allergy')]: allergy, ...rest } = i.answers, own = k.questions.map(q => q.name)
      const picked = Object.fromEntries(Object.entries(rest).filter(([name]) => !own.includes(name)))
      const egg = k.food ? eggOf(picked, i.mark) : null
      return { title: i.title, quantity: i.quantity, shelf: i.points === 0, egg, picked, more: Object.fromEntries(Object.entries(rest).filter(([name]) => own.includes(name))), words: words ?? null,
        allergy: isAllergy(allergy) ? allergy : null, clash: egg === 'with' && isAllergy(allergy) && /\begg/i.test(allergy) }
    }),
  }))
  // The same thing in the same size, with the same answer about egg, is one number. Boxes from the shelf are made already.
  const sums = new Map<string, { step: string; title: string; egg: Egg; quantity: number; done: number }>()
  for (const l of lines) for (const i of l.items) if (!i.shelf) {
    const key = JSON.stringify([l.step, i.title, i.egg]), s = sums.get(key) ?? { step: l.step, title: i.title, egg: i.egg, quantity: 0, done: 0 }
    sums.set(key, { ...s, quantity: s.quantity + i.quantity, done: s.done + (l.done ? i.quantity : 0) })
  }
  return { today: now, day: on, food: k.food, holds: (await roomOfDays(db, on < now ? on : now))(on), used: rows.reduce((n, l) => l.done ? n : n + l.size, 0),
    sums: [...sums.values()].sort((a, b) => a.step.localeCompare(b.step) || a.title.localeCompare(b.title)), lines }
}, true)

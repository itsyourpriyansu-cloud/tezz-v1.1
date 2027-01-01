// What the desk changes. The database asks who it is, writes the reason into the log and tells the shop, all in one step (db/changes/0015-desk.sql).
import { inShop, one, pool } from '../../core/db.ts'
import { AppError } from '../../core/errors.ts'
import { type Body, day, maybe, oneOf, text, typed, uuid, whole, yes } from '../../core/input.ts'
import { today } from '../../core/time.ts'
import type { Person } from '../../http/route.ts'
import { kindOfShop } from '../../rules/kinds.ts'
import { hidePrivate } from '../ai/index.ts'

/** A reason in words. Without it nothing changes here. */
export function why(b: Body): string {
  const reason = text(b.reason, 'reason', 500)
  if (reason.length < 3) throw new AppError('BAD_INPUT', { field: 'reason' })
  return reason
}
const run = async (name: string, ...values: unknown[]) => { await pool.query(`select ${name}(${values.map((_, i) => `$${i + 1}`).join(', ')})`, values); return { ok: true } }

/** Somebody looked the number up on the public page of FSSAI: it is there, for this shop, and it runs until this day. */
function licence(b: Body): [number: string, ends: string] {
  if (b.seen !== true) throw new AppError('BAD_INPUT', { field: 'seen' })
  const ends = day(b.endsOn, 'endsOn')
  if (ends < today()) throw new AppError('LICENCE_OVER', { field: 'endsOn' })
  return [typed(b.fssai), ends]
}
export async function onShop(me: Person, id: string, b: Body) {
  const what = oneOf(b.what, 'what', ['yes', 'no', 'licence', 'stop', 'go_on']), reason = why(b)
  if (what === 'stop' || what === 'go_on') return run('desk_stop', me.id, id, what === 'stop', reason)
  if (what === 'licence') return run('desk_licence', me.id, id, reason, ...licence(b))
  const s = await inShop(id, db => one<{ kind: string }>(db, 'select kind from stores where id = current_shop()'), true)
  if (!s) throw new AppError('NOT_FOUND')
  const [number, ends] = what === 'yes' && kindOfShop(s.kind).food ? licence(b) : [null, null]
  return run('desk_decide', me.id, id, what === 'yes', reason, number, ends)
}
export const onItem = (me: Person, shop: string, item: string, b: Body) => run('desk_item', me.id, shop, item, yes(b.off, 'off'), why(b))
export const phoneOf = (me: Person, shop: string, b: Body) => one(pool, 'select desk_phone($1, $2, $3) phone', [me.id, shop, why(b)])

/** The one message it is about, and the number of the shop. Nobody types a reason here, because somebody may be ill. */
export async function readDanger(me: Person, notice: string) {
  const d = (await one<{ words: string | null; phone: string | null }>(pool, 'select * from desk_read_danger($1, $2)', [me.id, notice]))!
  return { ...d, words: d.words && hidePrivate(d.words) }
}
export const onDanger = (me: Person, notice: string, b: Body) => run('desk_danger', me.id, notice, yes(b.over, 'over'), why(b))
export const refundAgain = (me: Person, b: Body) => run('desk_refund', me.id, maybe(b.id, v => uuid(v, 'id')), why(b))
/** Stops or starts the prepared replies, or the automatic ones, in every shop at once. Listening for danger has no switch. */
export const turn = (me: Person, b: Body) => run('desk_switch', me.id, oneOf(b.name, 'name', ['ready_replies', 'automatic_replies']), yes(b.on, 'on'), why(b))
export const problemSeen = (me: Person, b: Body) => run('desk_problem_seen', me.id, typed(b.event), whole(b.until, 'until', 1, Number.MAX_SAFE_INTEGER), why(b))
export const wrongSeen = (me: Person, id: string, b: Body) => run('desk_wrong_seen', me.id, id, why(b))
export const onPerson = (me: Person, id: string, b: Body) => run('desk_out', me.id, id, oneOf(b.what, 'what', ['out', 'away']) === 'away', why(b))

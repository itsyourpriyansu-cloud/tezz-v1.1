// A job is proposed, and then a person taps: yes, no, or undo. What was shown must still be true, and a second tap does nothing more.
import { isDeepStrictEqual } from 'node:util'
import { type Db, inShop, many, one, together } from '../../core/db.ts'
import { AppError, expected } from '../../core/errors.ts'
import type { Member } from '../../http/route.ts'
import { may } from '../../rules/rights.ts'
import { type Ask, isReply, type Job, type Pick, type Reply } from './find.ts'
import { itemJobs } from './jobs-items.ts'
import { orderJobs } from './jobs-orders.ts'
import { shopJobs } from './jobs-shop.ts'

export const JOBS: Record<string, Job> = { ...itemJobs, ...orderJobs, ...shopJobs }
const YES_MINUTES = 60, UNDO_HOURS = 24
/** As it comes back from the database, so two values can be compared. */
const plain = (v: unknown) => JSON.parse(JSON.stringify(v ?? null))
type Row = { id: string; user_id: string; tool: string; summary: string; shown: { from: string; to: string; note?: string; warning?: string; look?: true; message?: true }; input: any;
  was: unknown; becomes: unknown; final: boolean; state: string; made: any; why: string | null; old: boolean; late: boolean; done_at: Date | null; by: string }
const ROW = `id, user_id, tool, summary, shown, input, was, becomes, final, state, made, why, done_at, at < now() - interval '${YES_MINUTES} minutes' old, done_at < now() - interval '${UNDO_HOURS} hours' late, person_name(user_id) "by"`
const view = (j: Row) => ({ id: j.id, tool: j.tool, summary: j.summary, ...j.shown, final: j.final, state: j.state === 'waiting' && j.old ? 'over' : j.state, why: j.why,
  canUndo: j.state === 'done' && !j.final && !j.late })
export type Shown = ReturnType<typeof view>

/** Tries something and takes it back at once. What the page would refuse is then known before anybody taps. */
async function tried<T>(db: Db, work: () => Promise<T>, keep = false): Promise<T | AppError> {
  await db.query('savepoint job')
  try {
    const result = await work()
    await db.query(keep ? 'release savepoint job' : 'rollback to savepoint job')
    return result
  } catch (err) {
    await db.query('rollback to savepoint job')
    const no = expected(err)
    if (!no) throw err
    return no
  }
}

/** Makes a proposal. Nothing of the shop changes here. */
export async function propose(tool: string, ask: Ask): Promise<Reply | { job: string; pick?: Pick }> {
  const job = JOBS[tool]!, { me } = ask
  if (!may(me.role, job.right)) return { text: 'Only the owner of the shop can change this.' }
  return inShop(me.storeId, db => together(db, me.storeId, async () => {
    const p = await job.plan(db, ask)
    if (isReply(p)) return p
    const input = plain(p.input), was = plain(await job.now(db, input))
    const becomes = await tried(db, async () => plain(await job.now(db, input, await job.put(db, me, input, crypto.randomUUID()) ?? undefined)))
    if (becomes instanceof AppError) return { text: becomes.words, pick: p.pick }
    const shown = { from: p.show[0], to: p.show[1], note: p.note, warning: p.warning, look: p.look, message: p.message }
    const made = await one<{ id: string }>(db, `insert into helper_jobs (store_id, user_id, tool, summary, shown, input, was, becomes, final) values (current_shop(), $1, $2, $3, $4, $5, $6, $7, $8) returning id`,
      [me.userId, tool, p.summary.slice(0, 400), JSON.stringify(shown), JSON.stringify(input), JSON.stringify(was), JSON.stringify(becomes), !job.back])
    return { job: made!.id, pick: p.pick }
  }))
}

/** One job after one tap, in one step: the change and the note about it are saved together, or neither. */
export const decide = (me: Member, id: string, tap: 'yes' | 'no' | 'undo'): Promise<Shown> => inShop(me.storeId, async db => {
  const j = await one<Row>(db, `select ${ROW} from helper_jobs where id = $1 and (user_id = $2 or ($3 and $4)) for update`, [id, me.userId, tap === 'undo', me.role === 'owner'])
  if (!j) throw new AppError('NOT_FOUND')
  const job = JOBS[j.tool]!, goal = { yes: 'done', no: 'cancelled', undo: 'undone' }[tap]
  if (j.state === goal) return view(j)                         // the second of two taps
  if (j.state !== (tap === 'undo' ? 'done' : 'waiting')) throw new AppError(tap === 'undo' ? 'CANNOT_UNDO' : 'HELPER_CLOSED')
  if (tap === 'no') return end(db, id, `state = 'cancelled'`)
  if (!may(me.role, job.right)) throw new AppError('OWNER_ONLY')      // asked again: a role may have changed since
  if (tap === 'undo' && !job.back) throw new AppError('CANNOT_UNDO')
  if (tap === 'yes' ? j.old : j.late) throw new AppError('HELPER_TOO_OLD')
  const made = await tried(db, () => together(db, me.storeId, async () => {
    const now = plain(await job.now(db, j.input, tap === 'undo' ? j.made ?? undefined : undefined))
    if (!isDeepStrictEqual(now, tap === 'yes' ? j.was : j.becomes)) throw new AppError('HELPER_CHANGED')
    return tap === 'yes' ? job.put(db, me, j.input, id) : job.back!(db, me, j.input, j.was, j.made)
  }), true)
  if (tap === 'undo') {
    if (made instanceof AppError) throw made
    return end(db, id, `state = 'undone', undone_at = now(), undone_by = $2`, me.userId)
  }
  // Two people at the same moment: this one waits, and can be tapped again.
  if (made instanceof AppError) return made.code === 'BUSY' ? { ...view(j), why: made.words } : end(db, id, `state = 'failed', why = $2`, made.words)
  return end(db, id, `state = 'done', done_at = now(), made = $2::jsonb`, made === undefined ? null : JSON.stringify(made))
})
const end = async (db: Db, id: string, set: string, value?: unknown): Promise<Shown> => view((await one<Row>(db, `update helper_jobs set ${set} where id = $1 returning ${ROW}`, value === undefined ? [id] : [id, value]))!)

/** One tap does all that were ticked, each by itself. One that fails stops no other. */
export async function decideAll(me: Member, ids: string[], tap: 'yes' | 'no'): Promise<Shown[]> {
  const out: Shown[] = []
  for (const id of ids) {
    try { out.push(await decide(me, id, tap)) } catch (err) {
      const no = expected(err)
      if (!no || ids.length === 1) throw err
      const j = (await jobsOf(me, [id]))[0]
      if (j) out.push({ ...j, why: no.words })
    }
  }
  return out
}
export const jobsOf = (me: Member, ids: string[]) => inShop(me.storeId, async db => (await many<Row>(db, `select ${ROW} from helper_jobs where id = any($1) and user_id = $2`, [ids, me.userId])).map(view), true)
/** What was done, newest first. The owner sees everybody's, a helper of the shop their own. */
export const doneList = (me: Member, before: Date | null) => inShop(me.storeId, async db => (await many<Row>(db,
  `select ${ROW} from helper_jobs where store_id = current_shop() and done_at is not null and ($1 or user_id = $2) and ($3::timestamptz is null or done_at < $3) order by done_at desc limit 50`, [me.role === 'owner', me.userId, before]))
  .map(j => ({ ...view(j), at: j.done_at, by: j.by, mine: j.user_id === me.userId })), true)

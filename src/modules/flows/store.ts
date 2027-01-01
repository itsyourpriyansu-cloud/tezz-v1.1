// What every part of this module needs: which flow is on, stopping it, and whether the robot may speak at all.
import { type Db, did, many, one } from '../../core/db.ts'
import { today } from '../../core/time.ts'
import type { Flow } from '../../rules/flow.ts'
import { refresh, tell } from '../news/index.ts'

export const FOR_PERSON_A_DAY = 3
export type On = { id: string; flow: Flow; over: boolean }
/** The approved words of a flow that is on. The draft is never read here. */
export const onNow = (db: Db, id: string) => one<On>(db, `select f.id, v.flow, coalesce(f.ends_on < $2, false) "over" from flows f join flow_versions v on v.flow_id = f.id and v.version = f.live_version
  where f.id = $1 and f.is_on`, [id, today()])

/** Off at once, also for messages that still wait. */
export async function stop(db: Db, id: string, why: 'item' | 'stops' | 'over' | null = null): Promise<void> {
  await db.query('update flows set is_on = false, stopped_why = $2 where id = $1', [id, why])
  await db.query('delete from flow_posts where flow_id = $1', [id])
  await db.query(`update outbox set state = 'dropped', why = 'STOPPED', done_at = now() where state = 'waiting' and run_id in (select id from flow_runs where flow_id = $1)`, [id])
  await refresh(db)
}
/** It stopped by itself, and the seller hears it. */
export async function stopItself(db: Db, id: string, why: 'item' | 'stops'): Promise<void> {
  await stop(db, id, why)
  await ring(db, 'shop', 'flow_paused', id)
}
/** A notice about one flow. When it stands there from last time, it opens again. shortcut: the second time no message goes to the phone, until notices can ring twice. */
export async function ring(db: Db, to: 'shop' | 'owner', event: 'flow_paused' | 'flow_ready', flow: string): Promise<void> {
  if (!await did(db, 'update notices set done_at = null, done_by = null, made_at = now() where event = $1 and about_id = $2', [event, flow])) await tell(db, to, event, { about: flow })
  await refresh(db)
}
export const quietNotices = (db: Db, flow: string, person: string) =>
  db.query(`update notices set done_at = now(), done_by = $2 where event in ('flow_paused', 'flow_ready') and about_id = $1 and done_at is null`, [flow, person])

/** The flow under this post. One that is over ends here, and then the next one may answer. */
export async function flowUnder(db: Db, account: string, post: string, made: Date): Promise<On | undefined> {
  for (;;) {
    const id = (await one<{ id: string | null }>(db, 'select flow_for($1, $2, $3) id', [account, post, made]))!.id, f = id ? await onNow(db, id) : undefined
    if (!f?.over) return f
    await stop(db, f.id, 'over')
  }
}

/** Our switch for all shops, "stop" from this person, and at most three a day. */
/** For a query. Own short names inside, so `person` can be a column of the query outside. They said stop: with this number, or in a talk that began under this name. Facebook can call the same person differently in a comment and in a talk. */
export const STOPPED = (person: string) => `exists (select from customers sc where sc.stopped_at is not null and (sc.there_id = ${person} or sc.id in (select st.customer_id from flow_runs sr join chats st on st.id = sr.chat_id where sr.person_id = ${person})))`
export async function mayRobot(db: Db, person: string): Promise<boolean> {
  const r = (await one<{ on: boolean; stopped: boolean; n: number }>(db, `select coalesce((select is_on from switches where name = 'automatic_replies' and not exists (select from stores where id = current_shop() and status = 'suspended')), false) "on",
    ${STOPPED('$1')} stopped,
    (select count(*) from outbox o left join flow_runs r on r.id = o.run_id left join chats t on t.id = o.chat_id left join customers c on c.id = t.customer_id
      where o.auto is not null and o.lane <> 'public' and o.state in ('waiting', 'sending', 'sent', 'unknown') and o.created_at > now() - interval '24 hours' and $1 in (r.person_id, c.there_id))::int n`, [person]))!
  return r.on && !r.stopped && r.n < FOR_PERSON_A_DAY
}
/** A person of the shop wrote in this talk in the last 24 hours. Then the robot is quiet, until they let it speak again (`robot_from`). */
export const personIsHere = (db: Db, chat: string) => did(db, `select from messages m join chats t on t.id = m.chat_id where t.id = $1 and m.who = 'shop' and m.auto is null and m.at > greatest(now() - interval '24 hours', t.robot_from) limit 1`, [chat])

export type Recipe = 'story' | 'welcome' | 'away'
export const recipes = async (db: Db): Promise<Partial<Record<Recipe, string>>> =>
  Object.fromEntries((await many<{ recipe: Recipe; body: string }>(db, 'select recipe, body from auto_replies where is_on')).map(r => [r.recipe, r.body]))

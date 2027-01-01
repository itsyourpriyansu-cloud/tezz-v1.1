// What goes out by itself and still waits, where the shop can hold it back, and what went out or did not arrive.
import { type Db, inShop, many, one } from '../../core/db.ts'
import { AppError } from '../../core/errors.ts'
import { maybe, oneOf, text, uuid, whole } from '../../core/input.ts'
import { moment, today } from '../../core/time.ts'
import type { Call, Member } from '../../http/route.ts'
import { fill } from '../../rules/flow.ts'
import { shopRules } from '../shops/index.ts'
import { factsFor, itemNow } from './decide.ts'
import { over } from './send.ts'
import { onNow } from './store.ts'

const SHOWN = 30
/** One private message of the robot. The line under a post is not counted: it follows by itself. */
const ROBOT = `o.auto is not null and o.lane <> 'public'`, WHO = `coalesce(k.from_name, p.name) "name"`
const JOINS = `left join comments k on k.id = o.comment_id left join chats t on t.id = o.chat_id left join customers p on p.id = t.customer_id join channel_accounts a on a.id = o.account_id`
/** The last thing they had written before it. */
const ASKED = (chat: string, before: string) => `(select b.body from messages b where b.chat_id = ${chat} and b.who = 'buyer' and ${before} order by b.seq desc limit 1)`
const month = () => moment(`${today().slice(0, 8)}01`, '00:00')

type First = { auto: string; body: string | null; flow: string | null; name: string; run: string | null }
/** The words that the first of them gets, filled in as they would go out now. The first message of a flow stands in the flow itself. */
async function wordsOf(db: Db, row: First | undefined) {
  const f = row?.flow ? (await onNow(db, row.flow))?.flow : undefined, item = f && await itemNow(db, f.item), body = row?.auto === 'flow' ? f?.message : row?.body
  return !row || !body ? null : fill(body, await factsFor(db, (await shopRules(db)).handle, item, row.name, row.run ?? undefined))
}
export const going = (me: Member) => inShop(me.storeId, async db => {
  const waiting = await many(db, `select o.id, ${WHO}, coalesce(k.body, ${ASKED('o.chat_id', 'true')}) "text", o.auto, o.body, o.run_id "run", r.flow_id "flow", a.channel,
      row_number() over (partition by o.account_id, o.lane order by o.id)::int "turn", case when l.slowed > 0 and l.free_at > now() then l.free_at end "rests"
    from outbox o ${JOINS} left join flow_runs r on r.id = o.run_id join lanes l on l.account_id = o.account_id and l.lane = o.lane where ${ROBOT} and o.state = 'waiting' order by o.id limit 200`)
  const went = await many(db, `select o.id, ${WHO}, coalesce(k.body, ${ASKED('o.chat_id', 'b.at <= o.created_at')}) "text", o.state, o.why, o.done_at "at", o.chat_id "chat", o.comment_id "comment", a.channel,
      case when o.state = 'sent' and t.waiting_since > o.done_at then (select b.body from messages b where b.chat_id = t.id and b.seq = t.last_seq and b.who = 'buyer') end "wrote"
    from outbox o ${JOINS} where ${ROBOT} and o.state in ('sent', 'refused', 'unknown', 'dropped') and o.done_at > now() - interval '30 days' order by o.done_at desc, o.id desc limit ${SHOWN}`)
  const first = waiting[0] as First | undefined
  return {
    waiting: waiting.map(({ id, name, text, channel, turn, rests }) => ({ id, name, text, channel, turn, rests })), went, words: await wordsOf(db, first),
    same: waiting.every(w => w.body === first?.body && w.flow === first?.flow), yours: (await one<{ n: number }>(db, `select count(*)::int n from comments where state = 'yours'`))!.n,
    sent: (await one<{ n: number }>(db, `select count(*)::int n from outbox o where ${ROBOT} and o.state = 'sent' and o.done_at >= $1`, [month()]))!.n,
  }
}, true)
/** Held back before it went. The buyer then waits for a person. Without a number all of them stop. */
export const holdBack = (me: Member, id?: string) => inShop(me.storeId, async db => {
  const rows = await many<{ id: number; comment_id: string | null; person: string | null; lane: 'comment' | 'talk'; chat_id: string | null }>(db,
    `select o.id, o.comment_id, o.person, o.lane, o.chat_id from outbox o where ${ROBOT} and o.state = 'waiting' and ($1::bigint is null or o.id = $1) order by o.id for update`, [id === undefined ? null : whole(Number(id), 'id', 1, Number.MAX_SAFE_INTEGER)])
  if (!rows.length) throw new AppError('WORK_DONE')          // it has just gone out
  for (const row of rows) await over(db, row, 'dropped', 'HELD_BACK')
  await db.query(`insert into audit_log (store_id, who, action, data) values (current_shop(), $1, 'reply.held', jsonb_build_object('count', $2::int))`, [me.userId, rows.length])
  return { stopped: rows.length }
})

// ── what went out, by a person or by itself ──
const LOST = `(x.state in ('refused', 'unknown') or (x.state = 'dropped' and x.person is not null))`
/** `failed`: those that did not arrive, with the words, so nobody has to type them again. */
const lost = (db: Db, only = '') => many(db, `select x.id, coalesce(k.from_name, p.name) "buyer", coalesce(k.body, ${ASKED('x.chat_id', 'b.at <= x.created_at')}) "asked", coalesce(m.body, x.body) "body", x.auto, x.why,
    x.done_at "at", x.chat_id "chat", x.comment_id "comment", a.channel
  from outbox x left join messages m on m.id = x.message_id left join comments k on k.id = x.comment_id left join chats t on t.id = x.chat_id left join customers p on p.id = t.customer_id join channel_accounts a on a.id = x.account_id
  where ${LOST} and x.lane <> 'public' and x.done_at > now() - interval '30 days' ${only} order by x.done_at desc limit ${SHOWN}`)
const MESSAGE = `m.id, m.chat_id "chat", p.name "buyer", m.body, m.at, m.auto, m.prepared, person_name(m.person) "by", m.person = $1 "mine", t.buyer_seen >= m.seq "seen", (select channel from channel_accounts where id = t.account_id)`
export const wentOut = (me: Member, c: Call) => inShop(me.storeId, async db => {
  const show = oneOf(c.query.get('show') ?? 'all', 'show', ['all', 'mine', 'alone', 'failed']), before = maybe(c.query.get('before'), v => new Date(text(v, 'before', 40)))
  if (before && Number.isNaN(before.getTime())) throw new AppError('BAD_INPUT', { field: 'before' })
  const list = show === 'failed' ? [] : await many(db, `select ${MESSAGE} from messages m join chats t on t.id = m.chat_id join customers p on p.id = t.customer_id
    where m.store_id = current_shop() and m.who = 'shop' and ($2::timestamptz is null or m.at < $2) and ($3 <> 'mine' or m.person = $1) and ($3 <> 'alone' or m.auto is not null)
      and not exists (select from outbox x where x.message_id = m.id and ${LOST}) order by m.at desc limit ${SHOWN}`, [me.userId, before, show])
  if (before) return { list }
  const counts = await one(db, `select count(*) filter (where prepared)::int "ready", count(*) filter (where auto is null and not prepared)::int "own", count(*) filter (where auto is not null)::int "alone",
    (select count(*)::int from outbox x where ${LOST} and x.lane <> 'public' and x.done_at >= $1) "lost" from messages where store_id = current_shop() and who = 'shop' and at >= $1`, [month()])
  return { list, failed: await lost(db), month: counts }
}, true)
/** One message that went out, with what was asked before it. Looking at it here does not count as reading the talk. */
export const oneOut = (me: Member, id: string) => inShop(me.storeId, async db => {
  const m = await one(db, `select ${MESSAGE}, b.body "asked", b.at "askedAt" from messages m join chats t on t.id = m.chat_id join customers p on p.id = t.customer_id
    left join lateral (select body, at from messages where chat_id = m.chat_id and who = 'buyer' and seq < m.seq order by seq desc limit 1) b on true where m.id = $2 and m.who = 'shop'`, [me.userId, uuid(id, 'id')])
  if (!m) throw new AppError('NOT_FOUND')
  return m
}, true)

// The worker sends the next message to Instagram, Facebook or WhatsApp. Before each one it looks again: is it still on, is the item still there, and what does it cost now?
import type { Sent } from '../../connections/meta.ts'
import { type Db, did, inShop, one, pool } from '../../core/db.ts'
import { info, kindOf, problem } from '../../core/log.ts'
import { clockOf, DAY } from '../../core/time.ts'
import { AUTO_LINE, fill } from '../../rules/flow.ts'
import { type Account, accountOf, keyEnded, postSide, queue, sideOf } from '../instagram/index.ts'
import { refresh } from '../news/index.ts'
import { shopRules } from '../shops/index.ts'
import { closesAt, talkWith } from '../talks/index.ts'
import { factsFor, itemNow } from './decide.ts'
import { onNow, personIsHere, recipes, stopItself, STOPPED } from './store.ts'

/** How long a lane rests when Meta says "too many": longer each time. */
const REST = [15, 30, 60], PRIVATE_DAYS = 6
/** WhatsApp: too many messages to this one person in a short time. */
const TO_ONE_PERSON = '131056'
type Row = {
  id: number; account_id: string; lane: 'comment' | 'public' | 'talk'; run_id: string | null; comment_id: string | null; chat_id: string | null
  message_id: string | null; auto: string | null; person: string | null; body: string | null; tries: number; created_at: Date
  there: string | null; commenter: string | null; comment_name: string | null; comment_at: Date | null
  talker: string | null; talker_name: string | null; written: string | null; flow_id: string | null; stopped: boolean; robots: boolean
}
type Ready = { text: string; to: string }
type Drop = { drop: string }

/** False when nothing is due. */
export async function sendNext(): Promise<boolean> {
  const next = await one<{ id: number; store_id: string }>(pool, 'select * from take_send()')
  if (!next) return false
  const now = await inShop(next.store_id, async db => {
    const row = (await one<Row>(db, `select o.*, k.external_id there, k.from_id commenter, k.from_name comment_name, k.at comment_at, t.there talker, c.name talker_name, m.body written, r.flow_id,
        coalesce(c.stopped_at is not null, false) or ${STOPPED('r.person_id')} stopped, coalesce((select is_on from switches where name = 'automatic_replies' and not exists (select from stores where id = current_shop() and status = 'suspended')), false) robots
      from outbox o left join comments k on k.id = o.comment_id left join chats t on t.id = o.chat_id left join customers c on c.id = t.customer_id left join messages m on m.id = o.message_id left join flow_runs r on r.id = o.run_id
      where o.id = $1`, [next.id]))
    if (!row) return undefined                                // they asked us to forget them, just now
    const a = await accountOf(db, row.account_id), ready = a?.on && sideOf(a.channel) ? await prepare(db, row) : { drop: 'NOT_CONNECTED' }
    if ('drop' in ready) await over(db, row, 'dropped', ready.drop)
    return { a, row, ready }
  })
  if (!now || 'drop' in now.ready) return true
  const { row } = now, ready = now.ready, a = now.a!, at = a.there, side = sideOf(a.channel)!, posts = postSide(a.channel)!
  let sent: Sent | undefined
  try {
    sent = row.lane === 'comment' ? await posts.toCommenter(at, ready.to, ready.text)
      : row.lane === 'public' ? await posts.underComment(at, ready.to, ready.text) : await side.toPerson(at, ready.to, ready.text)
  } catch (err) { problem(`${a.channel}_no_answer`, kindOf(err)) }
  await inShop(next.store_id, db => finish(db, a, row, ready.text, sent))
  info(a.channel, { id: row.id, lane: row.lane, result: sent?.result ?? 'unknown', code: sent?.code })
  return true
}
export async function over(db: Db, row: Pick<Row, 'id' | 'comment_id' | 'person' | 'lane' | 'chat_id'>, state: 'dropped' | 'refused' | 'unknown', why: string): Promise<void> {
  await db.query('update outbox set state = $2, why = $3, done_at = now() where id = $1', [row.id, state, why])
  // A comment that got no answer comes back to the seller, unless they want none. After "unknown" nothing more may go, or it could arrive twice.
  if (row.comment_id && state !== 'unknown' && why !== 'THEY_SAID_STOP' && (row.person || row.lane === 'comment')) await db.query(`update comments set state = 'yours' where id = $1`, [row.comment_id])
  // The buyer still has no answer, so the talk waits for the seller again.
  if (row.lane === 'talk' && row.person && state !== 'unknown') await db.query('update chats set waiting_since = coalesce(waiting_since, now()) where id = $1', [row.chat_id])
  await refresh(db)
}

/** The words as they go out, or why they do not. */
async function prepare(db: Db, row: Row): Promise<Ready | Drop> {
  if (row.lane !== 'public' && row.comment_id && Date.now() - row.comment_at!.getTime() > PRIVATE_DAYS * DAY) return { drop: 'TOO_OLD' }
  if (row.lane === 'public' && Date.now() - row.created_at.getTime() > DAY) return { drop: 'TOO_OLD' }      // "today only" must not go out next week
  if (row.chat_id && row.lane === 'talk' && ((await closesAt(db, row.chat_id))?.getTime() ?? 0) < Date.now() + 60_000) return { drop: 'TALK_CLOSED' }
  if (row.person) return { text: (row.written ?? row.body)!, to: row.lane === 'talk' ? row.talker! : row.there! }
  if (!row.robots) return { drop: 'SWITCHED_OFF' }
  if (row.stopped) return { drop: 'THEY_SAID_STOP' }
  if (row.lane === 'talk' && await personIsHere(db, row.chat_id!)) return { drop: 'A_PERSON_ANSWERED' }
  const shop = await shopRules(db)
  if (!row.run_id) {                                          // one of the three fixed texts
    const now = (await recipes(db))[row.auto as 'away']
    return now === row.body ? { text: fill(now!, await factsFor(db, shop.handle, undefined, row.talker_name ?? undefined)), to: row.talker! } : { drop: 'STOPPED' }
  }
  const on = await onNow(db, row.flow_id!), f = on?.flow
  if (!f || on.over) return { drop: 'STOPPED' }
  if (row.lane === 'public') return f.lines.includes(row.body!) ? { text: row.body!, to: row.there! } : { drop: 'STOPPED' }
  const words = row.auto === 'flow' ? f.message : f.ways.find(w => w.text === row.body)?.text, item = await itemNow(db, f.item)
  if (words === undefined) return { drop: 'STOPPED' }
  if (row.auto === 'reminder' && (clockOf(new Date()) >= '21:00' || clockOf(new Date()) < '08:00')) return { drop: 'NIGHT' }
  if (f.item && (!item?.live || item.soldOut || (!item.priced && words.includes('{price}')))) { await stopItself(db, row.flow_id!, 'item'); return { drop: 'ITEM_GONE' } }
  const text = fill(words, await factsFor(db, shop.handle, item, row.talker_name ?? row.comment_name ?? undefined, row.run_id))
  return { text: row.auto === 'flow' ? `${text}\n${AUTO_LINE}` : text, to: row.lane === 'talk' ? row.talker! : row.there! }
}

async function finish(db: Db, a: Account, row: Row, text: string, sent: Sent | undefined): Promise<void> {
  const account = a.id
  if (!sent) return over(db, row, 'unknown', 'NO_ANSWER')
  if (sent.result === 'later' || sent.result === 'ended') {      // surely not sent. It waits, and this does not count as a try
    await db.query(`update outbox set state = 'waiting', taken_at = null, tries = tries - 1 where id = $1`, [row.id])
    if (sent.result === 'ended') return keyEnded(db, a)
    if (sent.code === TO_ONE_PERSON) {                         // only this talk rests, the others go on at once
      await db.query(`update outbox set not_before = now() + interval '2 minutes' where id = $1`, [row.id])
      await db.query('update lanes set free_at = now() where account_id = $1 and lane = $2', [account, row.lane])
      return
    }
    await db.query(`update lanes set free_at = now() + make_interval(mins => ($3::int[])[least(slowed + 1, 3)]), slowed = slowed + 1 where account_id = $1 and lane = $2`, [account, row.lane, REST])
    return
  }
  if (sent.result === 'no') return over(db, row, 'refused', sent.code ?? 'NO')
  // They told us meanwhile to stop, or the seller turned it off: it is sent all the same, and we write down what is true.
  if (!await did(db, `update outbox set state = 'sent', via = $2, done_at = now() where id = $1`, [row.id, sent.id ?? null])) return      // forgotten meanwhile
  // In a talk the next message may go at once. Only the other two lanes have a pace.
  if (row.lane === 'talk') await db.query(`update lanes set free_at = now() where account_id = $1 and lane = 'talk'`, [account])
  await db.query('update lanes set slowed = 0 where account_id = $1 and lane = $2 and slowed > 0', [account, row.lane])
  const write = (chat: string, auto: string | null, person: string | null) => db.query(`select post_message($1, 'shop', $2, gen_random_uuid(), $3, null, $4)`, [chat, person, text, auto])
  if (row.lane === 'comment') {
    const chat = await talkWith(db, a, { id: sent.person ?? row.commenter!, name: row.comment_name! })
    await write(chat, row.auto, row.person)
    await db.query('update outbox set chat_id = $2 where id = $1', [row.id, chat])
    if (row.run_id) { await db.query('update flow_runs set chat_id = $2 where id = $1', [row.run_id, chat]); await underPost(db, account, row) }
  } else if (row.lane === 'talk') {
    if (row.auto) await write(row.chat_id!, row.auto, null)
    await refresh(db, row.chat_id)
  }
  await refresh(db)
}
/** One short line under the post, only after the message has arrived, and each time the next one of the seller's lines. */
async function underPost(db: Db, account: string, row: Row): Promise<void> {
  const lines = (await onNow(db, row.flow_id!))?.flow.lines ?? []
  if (!lines.length || await did(db, `select from outbox where once = $1`, [`line:${row.run_id}`])) return
  const { n } = (await one<{ n: number }>(db, `select count(*)::int n from outbox o join flow_runs r on r.id = o.run_id where o.lane = 'public' and r.flow_id = $1`, [row.flow_id]))!
  await queue(db, 'public', { account, run: row.run_id!, comment: row.comment_id!, auto: 'flow', body: lines[n % lines.length], once: `line:${row.run_id}` })
}

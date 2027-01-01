// The worker reads what Meta told us: comments and messages. Everything here may happen twice and still counts once.
import type { News } from '../../connections/meta.ts'
import { type Db, did, inShop, one } from '../../core/db.ts'
import { kindOf, problem } from '../../core/log.ts'
import { sha256 } from '../../core/secret.ts'
import { clockOf, dayOf, moment, today, weekday } from '../../core/time.ts'
import { type Flow, remindAt } from '../../rules/flow.ts'
import { accountOf, type Account, keyEnded, madeAt, newsIn, newsRead, nextNews, queue, sideOf } from '../instagram/index.ts'
import { DANGERS } from '../../rules/news.ts'
import { mayBeHurt, refresh } from '../news/index.ts'
import { shopRules } from '../shops/index.ts'
import { buyerSaid, messageChanged, messageSeen, shopAnswered, talkWith } from '../talks/index.ts'
import { itemNow, onAnswer, onComment } from './decide.ts'
import { over } from './send.ts'
import { flowUnder, mayRobot, onNow, personIsHere, recipes, stopItself, STOPPED } from './store.ts'

/** `EARLY`: how often we wait for the message that something is about, because news can come in the wrong order. */
const TRIES = 6, EARLY = 3, STOP = /^\W*(?:stop|unsubscribe|no more messages?|stop (?:it|messages?|messaging)|mat bhejo|band karo|vaddu|बंद करो|मत भेजो|వద్దు)\W*$/iu
type Said<K extends News['kind']> = Extract<News, { kind: K }>
/** The same message of Meta always gets the same key here. */
const keyOf = (id: string) => { const h = sha256(id); return `${h.slice(0, 8)}-${h.slice(8, 12)}-4${h.slice(13, 16)}-8${h.slice(17, 20)}-${h.slice(20, 32)}` }

/** Reads the next news. False when there is none. */
export async function readNext(): Promise<boolean> {
  const n = await nextNews()
  if (!n) return false
  let outcome = 'DONE'
  try {
    const a = await inShop(n.storeId, db => accountOf(db, n.accountId), true)
    if (!a) outcome = 'NOT_CONNECTED'
    else for (const x of newsIn(a.channel, n.entry)) {
      const later = x.kind === 'comment' ? await comment(n.storeId, a, x) : x.kind === 'message' ? await message(n.storeId, a, x) : await inShop(n.storeId, db => small(db, a, x))
      if (later === true || (later === 'early' && n.tries < EARLY)) outcome = 'LATER'
    }
  } catch (err) {
    problem('meta_news_failed', kindOf(err))
    outcome = n.tries < TRIES ? 'LATER' : 'GAVE_UP'
  }
  if (outcome !== 'LATER') await newsRead(n, outcome)
  return true
}

// ── a comment ──
async function comment(storeId: string, a: Account, k: Said<'comment'>): Promise<void> {
  if (k.from === a.there.id) return                           // the shop itself, or our own line under the post
  const made = await madeAt(storeId, a, k.post)
  const flow = await inShop(storeId, async db => await one(db, 'select from comments where account_id = $1 and external_id = $2', [a.id, k.id]) ? 'known' : flowUnder(db, a.id, k.post, made))
  if (flow === 'known') return
  const what = await onComment(flow?.flow, k.text)
  await inShop(storeId, async db => {
    const state = what === 'send' ? 'flow' : what === 'none' ? 'done' : 'yours'
    const row = await one<{ id: string }>(db, `insert into comments (store_id, account_id, external_id, post_id, from_id, from_name, body, state) values (current_shop(), $1, $2, $3, $4, $5, $6, $7)
      on conflict do nothing returning id`, [a.id, k.id, k.post, k.from, k.name || 'Somebody', k.text, state])
    if (!row) return
    if (what === 'danger') await mayBeHurt(db, { about: row.id })
    else if (what === 'send') {
      // The same line for everybody who changes this flow, so "off" is off from that moment.
      const on = await one(db, 'select from flows where id = $1 and is_on for share', [flow!.id]), may = on && await mayRobot(db, k.from)
      const run = may && await one<{ id: string }>(db, `insert into flow_runs (store_id, flow_id, person_id, post_id, comment_id) values (current_shop(), $1, $2, $3, $4) on conflict do nothing returning id`, [flow!.id, k.from, k.post, row.id])
      if (run) await queue(db, 'comment', { account: a.id, run: run.id, comment: row.id, auto: 'flow', once: `flow:${run.id}` })
      // No message goes: they had one under this post already, or they said stop. Otherwise a person looks.
      else {
        const no = may || !await did(db, `select where not ${STOPPED('$1')}`, [k.from])
        await db.query('update comments set state = $2 where id = $1', [row.id, no ? 'done' : 'yours'])
      }
    }
    await refresh(db)
  })
}

// ── a message ──
type Run = { id: string; flow_id: string }
/** The newest flow that wrote to this person, if its last message is not older than a week. */
const runOf = (db: Db, person: string) => one<Run>(db, `select id, flow_id from flow_runs where (person_id = $1 or chat_id in (select t.id from chats t join customers c on c.id = t.customer_id where c.there_id = $1)) and created_at > now() - interval '7 days' order by created_at desc limit 1`, [person])

async function message(storeId: string, a: Account, m: Said<'message'>): Promise<void> {
  const key = keyOf(m.id)
  const before = await inShop(storeId, async db => {
    const known = await one<{ seen: boolean }>(db, `select exists (select from messages x join chats t on t.id = x.chat_id where t.customer_id = c.id and x.screen_key = $2) seen
      from customers c where c.there_id = $1`, [m.from, key])
    const run = await runOf(db, m.from), on = run && await onNow(db, run.flow_id)
    return { known, run, flow: on && !on.over ? on.flow : undefined, item: on && await itemNow(db, on.flow.item) }
  }, true)
  if (before.known?.seen) return
  const name = before.known ? undefined : m.name || await sideOf(a.channel)?.nameOf?.(a.there, m.from)
  const said = m.text || (m.story ? 'Mentioned you in a story.' : `Sent something that we cannot show. Please look in ${APP[a.channel]}.`)
  const fits = m.text ? await onAnswer(before.flow ?? NO_FLOW, m.text, before.item?.title) : undefined
  await inShop(storeId, async db => {
    const chat = await talkWith(db, a, { id: m.from, phone: m.phone, name: name?.trim().slice(0, 60) || 'Somebody' }), { seq, id } = await buyerSaid(db, chat, key, said.slice(0, 2000))
    if (before.run) await db.query('update flow_runs set chat_id = $2 where id = $1 and chat_id is null', [before.run.id, chat])
    if (a.channel === 'whatsapp') return                     // no robot there: the WhatsApp Business app has its own greeting, and nobody wants two
    if (STOP.test(m.text)) return stopped(db, m.from)
    // The reminder comes first, because it counts from their last message, whoever answers it.
    const quiet = before.flow?.ways.find(w => w.when === 'quiet'), at = quiet?.when === 'quiet' ? remindAt(new Date(), quiet.hours) : undefined
    if (at) await later(db, `remind:${before.run!.id}:${id}`, { remind: before.run!.id, chat, message: id }, at)
    if (typeof fits === 'string' || m.other || await personIsHere(db, chat) || !await mayRobot(db, m.from)) return
    const fixed = await recipes(db), say = (auto: string, once: string, body: string, run?: string) => queue(db, 'talk', { account: a.id, chat, auto, once, body, run })
    if (m.story) { if (fixed.story) await say('story', `story:${chat}:${today()}`, fixed.story) }
    else if (fits) await say('answer', `answer:${id}`, fits.text, before.run!.id)
    else if (seq === 1 && fixed.welcome) await say('welcome', `welcome:${chat}`, fixed.welcome)
    else if (fixed.away) await later(db, `away:${id}`, { away: true, chat, message: id }, await isOpen(db) ? new Date(Date.now() + 10 * 60_000) : new Date())
  })
}
const APP = { instagram: 'Instagram', facebook: 'Messenger', whatsapp: 'WhatsApp' }
const NO_FLOW = { ways: [] as Flow['ways'] } as Flow
const later = (db: Db, once: string, about: object, at: Date) =>
  db.query(`insert into jobs (store_id, kind, about, once, run_at) values (current_shop(), 'auto', $1, $2, $3) on conflict (once) do nothing`, [about, once, at])
async function isOpen(db: Db): Promise<boolean> {
  const s = await shopRules(db), now = new Date(), day = dayOf(now)
  return !s.closedWeekdays.includes(weekday(day)) && now >= moment(day, s.opens) && clockOf(now) < s.closes.slice(0, 5)
}

/** They want no automatic messages any more. Three in one hour from the same flow: something is wrong with it, and it stops itself. */
async function stopped(db: Db, person: string): Promise<void> {
  await db.query('update customers set stopped_at = now() where there_id = $1', [person])
  await db.query(`update outbox set state = 'dropped', why = 'THEY_SAID_STOP', done_at = now() where state = 'waiting' and auto is not null
    and (run_id in (select id from flow_runs where person_id = $1) or chat_id in (select t.id from chats t join customers c on c.id = t.customer_id where c.there_id = $1))`, [person])
  const run = await runOf(db, person), many = run && await one<{ n: number }>(db, `select count(distinct c.id)::int n from flow_runs r join chats t on t.id = r.chat_id join customers c on c.id = t.customer_id
    where r.flow_id = $1 and c.stopped_at > now() - interval '1 hour'`, [run.flow_id])
  if (run && many!.n >= 3 && await onNow(db, run.flow_id)) await stopItself(db, run.flow_id, 'stops')
}

// ── the small things. True: ask again in a moment. 'early': we do not have yet what it is about ──
type Small = Said<'own' | 'edited' | 'deleted' | 'state' | 'moved' | 'ended'>
const sending = (db: Db, a: Account) => did(db, `select from outbox where account_id = $1 and state = 'sending' limit 1`, [a.id])
async function small(db: Db, a: Account, x: Small): Promise<boolean | 'early'> {
  if (x.kind === 'own') return own(db, a, x)
  if (x.kind === 'ended') { await keyEnded(db, a); return false }
  if (x.kind === 'moved') {
    if (!await did(db, 'update customers set whatsapp_id = $2 where whatsapp_id = $1 and not exists (select from customers where whatsapp_id = $2)', [x.from, x.to])) return false
    await db.query('update chats set there = $3 where account_id = $1 and customer_id = (select id from customers where whatsapp_id = $2)', [a.id, x.to, x.phone?.slice(1) ?? x.to])
    return false
  }
  if (x.kind === 'state') {
    const row = await one(db, 'select id, lane, state, person, comment_id, chat_id, message_id from outbox where account_id = $1 and via = $2', [a.id, x.id])
    if (!row) return await sending(db, a) || 'early'
    if (x.state !== 'refused') await messageSeen(db, row, x.state === 'read')
    else if (row.state === 'sent') await over(db, row, 'refused', x.code ?? 'NO')
    return false
  }
  if (!x.comment) return await messageChanged(db, a.id, x.id, keyOf(x.id), x.kind === 'edited' ? x.text : undefined) ? false : 'early'
  return commentChanged(db, a, x)
}
/** A comment with new words goes to the seller when a person has to look. It never starts an automatic reply. One that was deleted is done. */
async function commentChanged(db: Db, a: Account, x: Said<'edited' | 'deleted'>): Promise<false | 'early'> {
  const k = await one<{ id: string }>(db, 'select id from comments where account_id = $1 and external_id = $2 for update', [a.id, x.id])
  if (!k) return 'early'
  if (x.kind === 'deleted') {
    await db.query(`update comments set state = 'done', body = 'This comment was deleted.' where id = $1`, [k.id])
    await db.query('update notices set done_at = now() where about_id = $1 and done_at is null and event <> all($2)', [k.id, DANGERS])
  } else {
    const what = await onComment(undefined, x.text)
    await db.query(`update comments set body = $2, state = case when state = 'done' and $3 then 'yours' else state end where id = $1`, [k.id, x.text, what !== 'none'])
    if (what === 'danger') await mayBeHurt(db, { about: k.id })
  }
  await refresh(db)
  return false
}
/** Nobody reads and answers as fast as this. So it was the greeting of the app, or another program.
 * shortcut: a program that waits longer counts as a person, change it when Meta says who wrote. */
const BY_ITSELF_MS = 15_000
/** The shop wrote in the app itself. True: this may be a message of ours that is just being written down. */
async function own(db: Db, a: Account, m: Said<'own'>): Promise<boolean> {
  if (await one(db, 'select from outbox where via = $1', [m.id])) return false
  if (await sending(db, a)) return true
  const t = await one<{ id: string; asked: Date | null }>(db, `select t.id, (select max(at) from messages where chat_id = t.id and who = 'buyer') asked from chats t join customers c on c.id = t.customer_id
    where (c.there_id = $1 or t.there = $1) and t.account_id = $2 limit 1`, [m.to, a.id])
  if (!t || !m.text) return false
  const person = !t.asked || m.at - t.asked.getTime() > BY_ITSELF_MS
  await db.query(`select post_message($1, 'shop', null, $2, $3, null, $4)`, [t.id, keyOf(m.id), m.text, person ? null : 'app'])
  if (person) await shopAnswered(db, t.id, null, false)        // never about danger: we can not be sure that a person wrote this
  await refresh(db)
  return false
}

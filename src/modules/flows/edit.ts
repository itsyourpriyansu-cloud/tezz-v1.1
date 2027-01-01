// The seller writes a flow, looks at it, and the owner turns it on. What goes out is a copy that never changes.
import { type Db, did, inShop, many, one } from '../../core/db.ts'
import { AppError } from '../../core/errors.ts'
import { type Body, day, list, maybe, object, objects, oneOf, text, uuid, whole } from '../../core/input.ts'
import { limit } from '../../core/limits.ts'
import { today } from '../../core/time.ts'
import type { Member } from '../../http/route.ts'
import { AUTO_LINE, check, type Fault, type Flow, LIMITS, newFlow, type Way } from '../../rules/flow.ts'
import { type Heard, listen } from '../../rules/flow-words.ts'
import { accountAt, accountsOf, freshPosts, PLACES, postsNow, type Titled } from '../instagram/index.ts'
import { refresh } from '../news/index.ts'
import { itemRows } from '../items/index.ts'
import { factsFor, itemNow, onAnswer, onComment } from './decide.ts'
import { quietNotices, ring, stop } from './store.ts'

const MOST = 30, LONG = 1500
// ── what a page may send. Half-written words are fine in a draft, and `check` says what is missing ──
const free = (v: unknown, field: string, most = LONG) => v === '' ? '' : text(v, field, most)
const wayFrom = (w: Body): Way => oneOf(w.when, 'when', ['ask', 'quiet']) === 'ask' ? { when: 'ask', about: free(w.about, 'about', LIMITS.about), text: free(w.text, 'text') }
  : { when: 'quiet', hours: whole(w.hours, 'hours', 1, LIMITS.hours), text: free(w.text, 'text') }
function flowFrom(v: unknown): Flow {
  const f = object(v, 'flow'), posts = maybe(f.posts, x => oneOf(x, 'posts', ['chosen', 'next', 'all'])), ways = objects(f.ways, 'ways', LIMITS.ways).map(wayFrom)
  if (ways.filter(w => w.when === 'quiet').length > 1) throw new AppError('BAD_INPUT', { field: 'ways' })
  return {
    place: oneOf(f.place ?? 'instagram', 'place', PLACES), posts, post: posts === 'chosen' ? maybe(f.post, x => text(x, 'post', 100)) : null,
    match: oneOf(f.match, 'match', ['meaning', 'words', 'every']),
    words: list(f.words, 'words', LIMITS.words).map(w => text(w, 'words', LIMITS.word)), until: maybe(f.until, x => day(x, 'until')), item: maybe(f.item, x => uuid(x, 'item')),
    message: free(f.message, 'message'), lines: list(f.lines, 'lines', LIMITS.lines).map(l => free(l, 'lines', 300)), ways,
  }
}

type Row = { id: string; draft: Flow; draft_no: number; is_on: boolean; live: Flow | null; spot: string | null; ends_on: string | null; stopped_why: string | null }
const ROW = `select f.id, f.draft, f.draft_no, f.is_on, f.ends_on, f.stopped_why, v.flow live, (select post_id from flow_posts where flow_id = f.id) spot from flows f left join flow_versions v on v.flow_id = f.id and v.version = f.live_version where f.gone_at is null`
async function rowOf(db: Db, id: string, lock = false): Promise<Row> {
  const f = await one<Row>(db, `${ROW} and f.id = $1 ${lock ? 'for update of f' : ''}`, [id])
  if (!f) throw new AppError('NOT_FOUND')
  return f
}
const nameOf = (f: Flow, posts: Titled[]) => f.posts === 'all' ? `All posts${f.place === 'facebook' ? ' on Facebook' : ''}` : f.posts === 'next' ? `Your next post${f.place === 'facebook' ? ' on Facebook' : ''}`
  : f.posts === 'chosen' ? posts.find(p => p.id === f.post)?.title ?? 'An older post' : 'No post yet'
/** The words on the page are not the ones that go out. A flow for "my next post" that has found its post is no change. */
const changed = (f: Row) => f.is_on
  && JSON.stringify(flowFrom(f.live!.posts === 'next' && f.spot !== 'next' ? { ...f.live, posts: 'chosen', post: f.spot } : f.live)) !== JSON.stringify(flowFrom(f.draft))

const spotOf = (f: Flow) => f.posts === 'chosen' ? f.post : f.posts
/** What is missing or not allowed, looked at with today's items and the other flows. */
async function faultsOf(db: Db, f: Flow, id: string | null, posts: Titled[]): Promise<Fault[]> {
  const taken = await did(db, 'select from flow_posts where post_id = $1 and flow_id is distinct from $2 and account_id in (select id from channel_accounts where channel = $3)',
    [spotOf(f), id, f.place])
  return check(f, { item: await itemNow(db, f.item), taken: taken ? nameOf(f, posts) : undefined, today: today() })
}
async function look(db: Db, me: Member, f: Flow, id: string | null) {
  const posts = await postsNow(db)
  return { flow: f, name: nameOf(f, posts), faults: await faultsOf(db, f, id, posts), facts: { ...await factsFor(db, me.handle, await itemNow(db, f.item)), name: 'Riya' }, autoLine: AUTO_LINE }
}

const COUNTS = `select r.flow_id, count(distinct r.id) filter (where r.chat_id is not null)::int sent,
    count(distinct r.id) filter (where exists (select from messages m where m.chat_id = r.chat_id and m.who = 'buyer' and m.at > r.created_at))::int answered,
    count(distinct o.id)::int orders, coalesce(sum(o.total_paise), 0) paise
  from flow_runs r left join orders o on o.run_id = r.id and o.state not in ('pending_payment', 'expired', 'cancelled') where $1::uuid is null or r.flow_id = $1 group by r.flow_id`
/** People whose first message has not gone out yet, when many comment at once. */
const waits = async (db: Db, id: string) => (await one<{ n: number }>(db, `select count(*)::int n from outbox o join flow_runs r on r.id = o.run_id where r.flow_id = $1 and o.lane = 'comment' and o.state = 'waiting'`, [id]))!.n
const NOTHING = { sent: 0, answered: 0, orders: 0, paise: 0 }

/** Everything for the first page. */
export async function home(me: Member) {
  await freshPosts(me.storeId)
  return inShop(me.storeId, async db => {
    const accounts = await accountsOf(db), posts = await postsNow(db), rows = await many<Row>(db, `${ROW} order by f.is_on desc, f.created_at desc`), counts = await many(db, COUNTS, [null])
    return {
      ...Object.fromEntries(PLACES.map(p => { const a = accounts.find(a => a.channel === p); return [p, a ? { name: a.name, on: a.on } : null] })), robots: (await one<{ on: boolean }>(db, `select is_on "on" from switches where name = 'automatic_replies'`))!.on,
      flows: rows.map(f => ({ id: f.id, place: f.draft.place, name: nameOf(f.draft, posts), on: f.is_on && !(f.ends_on && f.ends_on < today()), until: f.ends_on,
        changed: changed(f), why: f.stopped_why, ...NOTHING, ...counts.find(c => c.flow_id === f.id) })),
      fixed: await many(db, 'select recipe, body "text", is_on "on" from auto_replies'), yours: (await one<{ n: number }>(db, `select count(*)::int n from comments where state = 'yours'`))!.n,
    }
  })
}
/** What a page needs to change a flow: posts and items to choose from, and which pages are connected. */
export const choices = async (me: Member) => {
  await freshPosts(me.storeId)
  return inShop(me.storeId, async db => {
    const places = (await accountsOf(db)).map(a => a.channel)
    return { places: PLACES.filter(p => places.includes(p)), posts: await postsNow(db), items: (await itemRows(db)).map(i => ({ id: i.id, title: i.title })) }
  }, true)
}
export const open = (me: Member, id: string) => inShop(me.storeId, async db => {
  const f = await rowOf(db, id)
  const now = { id, no: f.draft_no, on: f.is_on, why: f.stopped_why, changed: changed(f), ...await look(db, me, f.draft, id) }
  return { ...now, counts: { ...NOTHING, ...(await many(db, COUNTS, [id]))[0], waits: await waits(db, id) } }
}, true)

/** One sentence of the seller. It changes nothing yet: the page shows what was understood. */
export async function hear(me: Member, b: Body) {
  const said = text(b.said, 'said', 300), old = b.flow == null ? undefined : flowFrom(b.flow), id = maybe(b.id, v => uuid(v, 'id'))
  const { posts, items, places } = await choices(me), heard: Heard = listen(said, old, { posts, items, today: today(), place: places[0] })
  return 'flow' in heard ? { ...heard, ...await inShop(me.storeId, db => look(db, me, heard.flow, id), true) } : heard
}

export const make = (me: Member, b: Body) => inShop(me.storeId, async db => {
  const f = b.flow == null ? newFlow() : flowFrom(b.flow)
  await one(db, 'select from stores where id = current_shop() for update')
  if ((await one<{ n: number }>(db, 'select count(*)::int n from flows where gone_at is null'))!.n >= MOST) throw new AppError('TOO_MANY_FLOWS')
  const { id } = (await one<{ id: string }>(db, 'insert into flows (store_id, draft) values (current_shop(), $1) returning id', [f]))!
  return { id, flow: f }
})
export const save = (me: Member, id: string, b: Body) => inShop(me.storeId, async db => {
  const row = await rowOf(db, id, true), f = flowFrom(b.flow)
  if (row.draft_no !== b.no) throw new AppError('FLOW_CHANGED')
  await db.query('update flows set draft = $2, draft_no = draft_no + 1 where id = $1', [id, f])
  return { no: row.draft_no + 1, changed: changed({ ...row, draft: f }), ...await look(db, me, f, id) }
})

/** `no`: the number of the words the owner has just read. Only exactly these go out. */
export const turnOn = (me: Member, id: string, b: Body) => inShop(me.storeId, async db => {
  const row = await rowOf(db, id, true), f = row.draft, a = await accountAt(db, f.place)
  if (row.draft_no !== b.no) throw new AppError('FLOW_CHANGED')
  if (!a?.on) throw new AppError('INSTAGRAM_ENDED')
  if (check(f, { item: await itemNow(db, f.item), today: today() }).some(x => x.stop)) throw new AppError('FLOW_NOT_READY')
  const { version } = (await one<{ version: number }>(db, `insert into flow_versions (store_id, flow_id, version, flow, approved_by) select current_shop(), $1, coalesce(max(version), 0) + 1, $2, $3 from flow_versions where flow_id = $1 returning version`, [id, f, me.userId]))!
  await db.query('delete from flow_posts where flow_id = $1', [id])
  const mine = await did(db, 'insert into flow_posts (store_id, account_id, post_id, flow_id) values (current_shop(), $1, $2, $3) on conflict do nothing', [a.id, spotOf(f), id])
  if (!mine) throw new AppError('POST_TAKEN')
  await db.query('update flows set is_on = true, live_version = $2, ends_on = $3, stopped_why = null where id = $1', [id, version, f.until])
  await db.query(`insert into audit_log (store_id, who, action, data) values (current_shop(), $1, 'flow.on', jsonb_build_object('flow', $2::text, 'version', $3::int))`, [me.userId, id, version])
  await quietNotices(db, id, me.userId)
  await refresh(db)
  return { ok: true }
})
export const turnOff = (me: Member, id: string, gone = false) => inShop(me.storeId, async db => {
  await rowOf(db, id, true)
  await stop(db, id)
  if (gone) await db.query('update flows set gone_at = now() where id = $1', [id])
  await quietNotices(db, id, me.userId)
  await db.query(`insert into audit_log (store_id, who, action, data) values (current_shop(), $1, $2, jsonb_build_object('flow', $3::text))`, [me.userId, gone ? 'flow.gone' : 'flow.off', id])
  return { ok: true }
})
/** A helper has written it. Only the owner can turn it on. */
export const askOwner = (me: Member, id: string) => inShop(me.storeId, async db => { await rowOf(db, id); await ring(db, 'owner', 'flow_ready', id); return { ok: true } })

/** "What if somebody writes this?" The same rules as the real thing, and nothing is sent. */
export async function tryOut(me: Member, b: Body) {
  const f = flowFrom(b.flow), said = text(b.text, 'text', 500), answer = b.answer === true
  await limit(`flow-try:${me.storeId}`, 200, 60)
  const item = await inShop(me.storeId, db => itemNow(db, f.item), true)
  const what = answer ? await onAnswer(f, said, item?.title) : await onComment(f, said)
  return typeof what === 'object' ? { goes: 'answer', text: what.text } : { goes: what ?? 'yours' }
}

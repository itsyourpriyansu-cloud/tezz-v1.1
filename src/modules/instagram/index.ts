// What comes from Meta and goes there, for a shop's own Instagram, Facebook Page and WhatsApp number. The folder is older than the other two.
import type { Channel, Entry } from '../../connections/meta.ts'
import { type Db, inShop, many, one, pool } from '../../core/db.ts'
import { AppError } from '../../core/errors.ts'
import { codePrint, same, sha256 } from '../../core/secret.ts'
import { settings } from '../../core/settings.ts'
import { today } from '../../core/time.ts'
import { anyone, type Call, member, type Route } from '../../http/route.ts'
import { CHANNELS, connect, connections, disconnect, leave, newsIn, signIn, sideOf } from './accounts.ts'

export { type Account, accountAt, accountOf, accountsOf, keyEnded, newsIn, type Place, PLACES, postSide, renewKeys, sideOf } from './accounts.ts'
export { freshPosts, madeAt, postsNow, type Titled } from './posts.ts'

// ── news from Meta. Saved first and answered at once, because Meta waits only a moment ──
/** PostgreSQL keeps no empty sign and no half of an emoji. One such message would come back for ever. */
const clean = (_: string, v: unknown) => typeof v === 'string' ? v.replaceAll('\0', '').toWellFormed() : v
async function takeNews(c: Call) {
  const ready = CHANNELS.filter(sideOf)
  if (!ready.length) throw new AppError('NOT_CONNECTED')
  for (const channel of ready) {
    const entries = sideOf(channel)!.read(c.raw, c.headers)
    if (entries) return keep(channel, entries)
  }
  throw new AppError('BAD_SIGNATURE')
}
async function keep(channel: Channel, entries: Entry[]) {
  for (const e of entries) {
    if (!newsIn(channel, e).length) continue                  // a like, or something we do not know
    const said = JSON.stringify(e, clean)
    await pool.query('select keep_news($1, $2, $3, $4)', [channel, e.id, sha256(said), said])
  }
  return { ok: true }
}
/** Meta asks once if this address is ours, and wants to hear its own number again. */
function hello(c: Call) {
  const said = c.query.get('hub.challenge') ?? ''
  if (!settings.instagramHello || !same(c.query.get('hub.verify_token') ?? '', settings.instagramHello) || !/^\d{1,15}$/.test(said)) throw new AppError('NOT_FOUND')
  return Number(said)
}
export type Waiting = { id: number; storeId: string; accountId: string; entry: Entry; tries: number }
export async function nextNews(): Promise<Waiting | undefined> {
  const n = await one(pool, 'select * from take_news()')
  return n && { id: n.id, storeId: n.store_id, accountId: n.account_id, entry: n.entry, tries: n.tries }
}
export const newsRead = (n: Waiting, outcome: string) => inShop(n.storeId, db => db.query('update meta_news set done_at = now(), entry = null, outcome = $2 where id = $1', [n.id, outcome]))

// ── "delete what this app has about me", asked for at Meta ──
/** The code carries its day, and our print proves that we made it. So nothing about the person has to be kept. */
const codeOf = (day: string) => `${day}-${codePrint(day, 'deleted', 'at Meta').slice(0, 24)}`
async function deletePerson(c: Call) {
  const person = CHANNELS.map(ch => sideOf(ch)?.whoAsks(c.raw)).find(Boolean)
  if (!person) throw new AppError('BAD_SIGNATURE')
  const known = await many<{ store_id: string; customer_id: string | null; account_id: string | null }>(pool, 'select * from known_at_meta($1)', [person])
  for (const k of known) await inShop(k.store_id, async db => { 
    if (k.customer_id) await db.query('select forget_talks($1)', [k.customer_id])
    else if (k.account_id) await leave(db, k.account_id)
    else await db.query('select forget_comments($1)', [person])
  })
  const code = codeOf(today())
  return { url: `${settings.buyerSite}/delete-data/${code}`, confirmation_code: code }
}
/** What stands at that address: done, and when. */
function deleted(c: Call) {
  const code = c.params.code ?? '', day = code.slice(0, 10)
  if (!/^\d{4}-\d\d-\d\d-/.test(code) || !same(code, codeOf(day))) throw new AppError('NOT_FOUND')
  return { day }
}

// ── the sending line ──
/** `person`: who tapped Send. `auto`: it goes by itself. One of the two is always there. */
type ToSend = { account: string; once: string; run?: string; comment?: string; chat?: string; message?: string; body?: string } & ({ person: string } | { auto: string })
/** Saved in the same step as the thing itself. `once`: the same message never stands here twice. */
export async function queue(db: Db, lane: 'comment' | 'public' | 'talk', m: ToSend): Promise<void> {
  await db.query('insert into lanes (store_id, account_id, lane) values (current_shop(), $1, $2) on conflict do nothing', [m.account, lane])
  await db.query(`insert into outbox (store_id, account_id, lane, once, run_id, comment_id, chat_id, message_id, body, person, auto) values (current_shop(), $1, $2, $3, $4, $5, $6, $7, $8, $9, $10) on conflict (once) do nothing`,
    [m.account, lane, m.once, m.run ?? null, m.comment ?? null, m.chat ?? null, m.message ?? null, m.body ?? null, 'person' in m ? m.person : null, 'auto' in m ? m.auto : null])
}

export const routes: Route[] = [
  anyone('buyer', 'GET', '/api/meta', hello),
  anyone('buyer', 'POST', '/api/meta', takeNews),
  anyone('buyer', 'POST', '/api/meta/delete', deletePerson),
  anyone('buyer', 'GET', '/api/meta/deleted/:code', deleted),
  member('see_shop', 'GET', '/channels', c => connections(c.me)),
  ...CHANNELS.flatMap(channel => [
    member('edit_shop', 'GET', `/${channel}`, c => signIn(channel, c)),
    member('edit_shop', 'POST', `/${channel}`, c => connect(channel, c.me, c.body)),
    member('edit_shop', 'DELETE', `/${channel}`, c => disconnect(channel, c.me)),
  ]),
]

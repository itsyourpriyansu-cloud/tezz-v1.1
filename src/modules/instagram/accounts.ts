// A shop's own accounts at Instagram, Facebook and WhatsApp: connecting, ending, and keeping the keys alive. One of each.
import { facebook, facebookNews } from '../../connections/facebook.ts'
import { instagram, instagramNews } from '../../connections/instagram.ts'
import type { Channel, Entry, NewAccount, News, PostSide, Side } from '../../connections/meta.ts'
import { whatsapp, whatsappNews } from '../../connections/whatsapp.ts'
import { type Db, did, inShop, many, one, pool } from '../../core/db.ts'
import { AppError } from '../../core/errors.ts'
import { type Body, text } from '../../core/input.ts'
import { kindOf, problem } from '../../core/log.ts'
import { lock, unlock } from '../../core/secret.ts'
import type { Call, Member } from '../../http/route.ts'
import { refresh, tell } from '../news/index.ts'

export const CHANNELS = ['instagram', 'facebook', 'whatsapp'] as const
/** The ones with posts, so with comments and automatic replies. */
export const PLACES = ['instagram', 'facebook'] as const
export type Place = typeof PLACES[number]
/** Meta's side of a shop. Undefined until our app at Meta is ready for it. */
export const sideOf = (c: Channel): Side | undefined => c === 'instagram' ? instagram : c === 'facebook' ? facebook : whatsapp
export const postSide = (c: Channel): PostSide | undefined => c === 'instagram' ? instagram : c === 'facebook' ? facebook : undefined
export const newsIn = (c: Channel, e: Entry): News[] => c === 'instagram' ? instagramNews(e) : c === 'facebook' ? facebookNews(e) : whatsappNews(e)
/** The same, or a clear "no". */
function side(c: Channel): Side { const s = sideOf(c); if (!s) throw new AppError('NOT_CONNECTED'); return s }

type Row = { id: string; channel: Channel; external_id: string; home_id: string | null; name: string; key_locked: string | null; state: string; fresh: boolean }
const ROW = `select id, channel, external_id, home_id, name, key_locked, state, posts_at > now() - interval '5 minutes' fresh from channel_accounts where state <> 'off'`
const owner = (c: Channel, external: string) => `${c}:${external}`
function open(a: Row) {
  const key = a.key_locked && unlock(a.key_locked, owner(a.channel, a.external_id))
  return { id: a.id, channel: a.channel, name: a.name, on: a.state === 'on' && Boolean(key), fresh: a.fresh, there: { id: a.external_id, key: key || '', home: a.home_id ?? undefined } }
}
export type Account = ReturnType<typeof open>
export const accountsOf = async (db: Db): Promise<Account[]> => (await many<Row>(db, ROW)).map(open)
export const accountOf = async (db: Db, id: string): Promise<Account | undefined> => { const a = await one<Row>(db, `${ROW} and id = $1`, [id]); return a && open(a) }
export const accountAt = async (db: Db, channel: Channel): Promise<Account | undefined> => { const a = await one<Row>(db, `${ROW} and channel = $1`, [channel]); return a && open(a) }

/** What the seller's page shows: each of the three, and whether it can be connected at all. */
export const connections = (me: Member) => inShop(me.storeId, async db => {
  const mine = await accountsOf(db)
  return CHANNELS.map(channel => { const a = mine.find(a => a.channel === channel); return { channel, ready: Boolean(sideOf(channel)), account: a ? { name: a.name, on: a.on } : null } })
}, true)

// ── connecting ──
/** `state`: a word that only the seller's own page knows, so nobody can make them connect a strange account. */
export const signIn = (channel: Channel, c: Call) => ({ url: side(channel).signInAt(text(c.query.get('state'), 'state', 200)) })
/** The owner has done something about it, so the notice is done, and it is written down. */
async function wrote(db: Db, me: Member, channel: Channel, what: 'connected' | 'left', external: string) {
  await db.query('update notices set done_at = now(), done_by = $1 where event = $2 and done_at is null', [me.userId, `${channel}_ended`])
  await db.query(`insert into audit_log (store_id, who, action, data) values (current_shop(), $1, $2, jsonb_build_object('account', $3::text))`, [me.userId, `${channel}.${what}`, external])
  await refresh(db)
}
export async function connect(channel: Channel, me: Member, b: Body) {
  const code = text(b.code, 'code', 2000).replace(/#_$/, '')
  let a: NewAccount
  try { a = await side(channel).connect(code) } catch (err) { if (err instanceof AppError) throw err; problem(`${channel}_connect_failed`, kindOf(err)); throw new AppError('INSTAGRAM_NO') }
  const values = [a.id, a.name, lock(a.key, owner(channel, a.id)), a.keyEndsAt ?? null, a.home ?? null, a.by ?? null, channel]
  await inShop(me.storeId, async db => {
    await one(db, 'select from stores where id = current_shop() for update')
    const now = await accountAt(db, channel)
    if (now && now.there.id !== a.id) await leave(db, now.id)
    try {
      if (now?.there.id === a.id) await db.query(`update channel_accounts set name = $2, key_locked = $3, key_ends_at = $4, home_id = $5, by_id = $6, state = 'on' where external_id = $1 and channel = $7 and state <> 'off'`, values)
      else await db.query('insert into channel_accounts (store_id, external_id, name, key_locked, key_ends_at, home_id, by_id, channel) values (current_shop(), $1, $2, $3, $4, $5, $6, $7)', values)
    } catch (err) { if ((err as { code?: string }).code === '23505') throw new AppError('ACCOUNT_TAKEN'); throw err }
    await wrote(db, me, channel, 'connected', a.id)
  })
  return { ok: true }
}
/** The key is thrown away, everything that still waits is dropped, and every automatic reply there is off. The talks stay. */
export async function leave(db: Db, id: string) {
  await db.query(`update channel_accounts set state = 'off', key_locked = null, by_id = null where id = $1`, [id])
  await db.query(`update outbox set state = 'dropped', why = 'NOT_CONNECTED', done_at = now() where account_id = $1 and state = 'waiting'`, [id])
  await db.query('update flows set is_on = false where is_on and id in (select flow_id from flow_posts where account_id = $1)', [id])
  await db.query('delete from flow_posts where account_id = $1', [id])
}
export async function disconnect(channel: Channel, me: Member) {
  const a = await inShop(me.storeId, async db => {
    const now = await accountAt(db, channel)
    if (now) { await leave(db, now.id); await wrote(db, me, channel, 'left', now.there.id) }
    return now
  })
  const shared = a?.there.home && await did(pool, 'select from home_in_use($1) used where used', [a.there.home])
  if (a?.on && !shared) await sideOf(channel)?.leave(a.there).catch(err => problem(`${channel}_leave_failed`, kindOf(err)))
  return { ok: true }
}
/** Meta does not take the key any more, or the seller ended it in the app. Messages wait, and the owner hears it once. */
export async function keyEnded(db: Db, a: Account) {
  if (await did(db, `update channel_accounts set state = 'ended' where id = $1 and state = 'on'`, [a.id])) await tell(db, 'owner', `${a.channel}_ended`, { about: (await one<{ id: string }>(db, 'select gen_random_uuid() id'))!.id })
}
/** The worker, once an hour. Only keys with an end are in this list. */
export async function renewKeys(): Promise<void> {
  for (const k of await many<{ id: string; store_id: string }>(pool, 'select * from keys_to_renew()')) {
    const a = await inShop(k.store_id, db => accountOf(db, k.id), true), there = a?.on ? sideOf(a.channel) : undefined
    if (!a || !there?.renew) continue
    try {
      const fresh = await there.renew(a.there)
      await inShop(k.store_id, db => db.query('update channel_accounts set key_locked = $2, key_ends_at = $3 where id = $1', [a.id, lock(fresh.key, owner(a.channel, a.there.id)), fresh.keyEndsAt]))
    } catch (err) {
      if ((err as { code?: string }).code === '190') await inShop(k.store_id, db => keyEnded(db, a))
      else problem(`${a.channel}_renew_failed`, kindOf(err))
    }
  }
}

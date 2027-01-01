// A talk with somebody on Instagram, in Messenger or on WhatsApp. It stands in the same inbox, and what a person writes here waits in the sending line.
import type { Channel } from '../../connections/meta.ts'
import { type Db, did, one } from '../../core/db.ts'
import { AppError } from '../../core/errors.ts'
import { HOUR } from '../../core/time.ts'
import { listenLater } from '../ai/index.ts'
import { type Account, accountOf, queue } from '../instagram/index.ts'
import { refresh, watchWords } from '../news/index.ts'

const INSTAGRAM_BYTES = 1000, OPEN = 24 * HOUR
type There = { id: string; name: string; phone?: string }
/** Who this is for the shop. WhatsApp vouches for the phone number, so there it may be somebody the shop knows already. Nowhere else, and never by a name. */
const whoIs = (db: Db, channel: Channel, p: There) => channel === 'whatsapp' ? one<{ id: string }>(db, 'select customer_on_whatsapp($1, $2, $3) id', [p.id, p.phone ?? null, p.name])
  : one<{ id: string }>(db, `insert into customers (store_id, ${channel}_id, name) values (current_shop(), $1, $2)
    on conflict (store_id, ${channel}_id) do update set ${channel}_id = excluded.${channel}_id returning id`, [p.id, p.name])
/** The one talk with this person there. `name`: what Meta says, and only the first time. */
export async function talkWith(db: Db, a: Pick<Account, 'id' | 'channel'>, p: There): Promise<string> {
  const who = (await whoIs(db, a.channel, p))!
  return (await one<{ id: string }>(db, `insert into chats (store_id, customer_id, account_id, proven, there) values (current_shop(), $1, $2, $3, $4)
    on conflict (customer_id) where account_id is not null do update set account_id = excluded.account_id, proven = chats.proven or excluded.proven, there = excluded.there returning id`,
    [who.id, a.id, Boolean(p.phone), p.phone?.slice(1) ?? p.id]))!.id
}
/** Meta lets a shop write for 24 hours after the person's last message. Undefined: they never wrote in the talk. */
export async function closesAt(db: Db, chat: string): Promise<Date | undefined> {
  const last = await one<{ at: Date }>(db, `select at from messages where chat_id = $1 and who = 'buyer' order by seq desc limit 1`, [chat])
  return last && new Date(last.at.getTime() + OPEN)
}
/** Undefined when this is a talk on our own page. Otherwise the account, if these words may go there now. */
export async function needOpen(db: Db, chat: string, body: string | null, key: string): Promise<string | undefined> {
  const t = await one<{ account_id: string | null; again: boolean }>(db,
    'select account_id, exists (select from messages where chat_id = chats.id and screen_key = $2) again from chats where id = $1', [chat, key])
  if (!t?.account_id) return undefined
  if (t.again) return t.account_id                            // the second of two taps
  const account = await accountOf(db, t.account_id), closes = await closesAt(db, chat)
  if (!account?.on) throw new AppError('INSTAGRAM_ENDED')
  if (!body) throw new AppError('WORDS_ONLY')
  if (account.channel === 'instagram' && Buffer.byteLength(body) > INSTAGRAM_BYTES) throw new AppError('BAD_INPUT', { field: 'text' })
  if (!closes || closes.getTime() < Date.now()) throw new AppError('TALK_CLOSED')
  return account.id
}
export const sendThere = (db: Db, account: string, chat: string, message: string, person: string) => queue(db, 'talk', { account, chat, message, person, once: `message:${message}` })

/** Somebody changed or took back a message in the other app. No words: it is gone. False when we do not have it, or not yet. `key`: how it is kept here. `id`: how Meta calls it. */
export async function messageChanged(db: Db, account: string, id: string, key: string, words?: string): Promise<boolean> {
  const m = await one<{ id: string; chat_id: string; who: string }>(db, `select m.id, m.chat_id, m.who from messages m join chats t on t.id = m.chat_id where t.account_id = $1
    and (m.screen_key = $2 or m.id = (select message_id from outbox where via = $3 and account_id = $1 limit 1)) limit 1`, [account, key, id])
  if (!m) return false
  await db.query('update messages set body = $2, photo = null, changed = $3 where id = $1', [m.id, words ?? 'This message was deleted.', words ? 'edited' : 'deleted'])
  if (words && m.who === 'buyer' && !await watchWords(db, [words], { about: m.id, chat: m.chat_id })) {
    await db.query(`update jobs set done_at = null, tries = 0, run_at = now() where once = 'read:' || $1`, [m.id])       // new words are heard anew
    await listenLater(db, m.id)
  }
  await refresh(db)
  await refresh(db, m.chat_id)
  return true
}
/** What WhatsApp says about a message of ours: it is on their phone, or they have read it. */
export async function messageSeen(db: Db, row: { id: number; chat_id: string | null; message_id: string | null }, read: boolean): Promise<void> {
  await db.query('update outbox set arrived_at = coalesce(arrived_at, now()) where id = $1', [row.id])
  if (read) await did(db, 'update chats t set buyer_seen = m.seq from messages m where m.id = $2 and t.id = $1 and t.buyer_seen < m.seq', [row.chat_id, row.message_id])
  await refresh(db)
  await refresh(db, row.chat_id)
}

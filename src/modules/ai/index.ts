// The AI. It prepares a reply that a person reads and sends, and it listens for danger. It never sends words of its own.
// For automatic replies it chooses between texts that the owner of the shop approved (decision 0012).
// Decision 0014: nothing is kept. A reply is made when somebody opens the talk, so it can never be old.
import { type Db, inShop, one, pool } from '../../core/db.ts'
import { text } from '../../core/input.ts'
import { limit } from '../../core/limits.ts'
import { member, type Route } from '../../http/route.ts'
import { mayBeHurt } from '../news/index.ts'
import { smallTalk } from './choose.ts'
import { readTalk, tryTalk } from './facts.ts'
import { careWords, hearsDanger, type Reply, think } from './think.ts'

export type { Reply } from './think.ts'
export { forPerson, hasWord, wantsPrice, whichQuestion } from './choose.ts'
export { hidePrivate, sellerOnly } from './checks.ts'
export { rupees } from './items.ts'
export { classify, type Trained } from './model.ts'
export { careWords, hearsDanger } from './think.ts'
export { alike, close, measures, tokens } from './text.ts'
export { fold } from './text.ts'
export type Prepared = { reply: Reply | { do: 'off' }; name: string; upTo: number; asked: string }

/** Is a danger of this talk still open? Then the calm words stay on the screen until the shop has answered. */
const RINGING = `select from notices n join chats t on t.id = $1 left join orders o on o.id = n.order_id where n.event = 'hurt' and n.done_at is null
  and (n.chat_id = t.id or o.id = t.from_order or (t.proven and o.customer_id = t.customer_id)) limit 1`
const IS_ON = `select coalesce((select is_on from switches where name = 'ready_replies'), false) and (select ready_replies from stores where id = current_shop()) "on"`

/** The reply for this talk as things are now. Undefined when the talk is not here. No database line is held while the models think. */
export async function prepareReply(storeId: string, chat: string): Promise<Prepared | undefined> {
  const now = await inShop(storeId, async db => {
    const talk = await readTalk(db, chat)
    return talk && { talk, on: (await one<{ on: boolean }>(db, IS_ON))!.on, ringing: Boolean(await one(db, RINGING, [chat])) }
  }, true)
  if (!now) return undefined
  const found = await think(now.talk), about = { name: now.talk.name, upTo: now.talk.lastSeq, asked: now.talk.unanswered }
  if (found.do === 'danger' && !now.ringing) await inShop(storeId, db => mayBeHurt(db, { about: now.talk.lastId, chat }))
  if (found.do === 'danger') return { ...about, reply: found }
  if (now.ringing) return { ...about, reply: { do: 'danger', words: careWords() } }
  return { ...about, reply: now.on ? found : { do: 'off' } }
}

/** "Ask it like a buyer": what would stand in the chat. Nobody gets it, nothing is kept, and no alarm rings. */
async function tryReply(storeId: string, asked: string): Promise<Prepared['reply']> {
  await limit(`try-reply:${storeId}`, 60, 10)
  const { talk, on } = await inShop(storeId, async db => ({ talk: await tryTalk(db, asked), on: (await one<{ on: boolean }>(db, IS_ON))!.on }), true)
  const reply = await think(talk)
  return on || reply.do === 'danger' ? reply : { do: 'off' }
}
export const routes: Route[] = [member('see_shop', 'POST', '/try-reply', c => tryReply(c.me.storeId, text(c.body.text, 'text', 500)))]

/** Nothing is left to answer here: they only said thanks, or the last word was ours. Then a reminder does not step on an open question. */
export async function nothingOpen(storeId: string, chat: string): Promise<boolean> {
  const talk = await inShop(storeId, db => readTalk(db, chat), true)
  return Boolean(talk) && !talk!.photo && !talk!.more && (!talk!.unanswered || smallTalk(talk!.unanswered))
}

/** Saved with the message itself: our models also listen to it, when nobody has the talk open. */
export const listenLater = (db: Db, message: string) => db.query(
  `insert into jobs (store_id, kind, about, once) values (current_shop(), 'read', jsonb_build_object('message', $1::text), 'read:' || $1) on conflict (once) do nothing`, [message])

const TRIES = 3
/** The worker's part: listens to the next message. False when there is none. */
export async function listenToNext(): Promise<boolean> {
  const job = await one<{ id: string; store_id: string; about: { message: string }; tries: number }>(pool, `select * from take_job('read')`)
  if (!job) return false
  const m = await inShop(job.store_id, db => one<{ chat_id: string; body: string | null }>(db, 'select chat_id, body from messages where id = $1', [job.about.message]), true)
  const { hurt, sure } = m?.body ? await hearsDanger(m.body) : { hurt: false, sure: true }
  await inShop(job.store_id, async db => {
    if (hurt) await mayBeHurt(db, { about: job.about.message, chat: m!.chat_id })
    // Words alone were not enough to be sure, so it is heard again when the small model is back.
    if (hurt || sure || job.tries >= TRIES) await db.query('update jobs set done_at = now(), outcome = $2 where id = $1', [job.id, hurt ? 'DANGER' : sure ? 'FINE' : 'WORDS_ONLY'])
  })
  return true
}

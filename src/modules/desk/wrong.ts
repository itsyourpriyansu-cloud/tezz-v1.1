// "This reply is wrong": a seller tells us about words our AI had prepared. Our desk reads them. The buyer's message stays in the talk.
import { inShop } from '../../core/db.ts'
import { AppError } from '../../core/errors.ts'
import { type Body, oneOf } from '../../core/input.ts'
import type { Member } from '../../http/route.ts'
import { prepareReply } from '../ai/index.ts'

/** The reply is worked out once more here, so nobody can send us words that our AI never wrote. Told twice, it is kept once. */
export async function tellWrong(me: Member, chat: string, b: Body) {
  const found = await prepareReply(me.storeId, chat)
  if (!found) throw new AppError('NOT_FOUND')
  const why = oneOf(b.why, 'why', ['facts', 'topic', 'tone'])
  if (found.reply.do !== 'ready' || found.reply.words !== b.text) throw new AppError('REPLY_CHANGED')
  const { words } = found.reply
  await inShop(me.storeId, db => db.query(
    'insert into wrong_replies (store_id, chat_id, up_to, words, why, by) values (current_shop(), $1, $2, $3, $4, $5) on conflict do nothing', [chat, found.upTo, words, why, me.userId]))
  return { ok: true }
}

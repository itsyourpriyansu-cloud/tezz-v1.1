// Comments that wait for the seller, and the three short texts that answer without a flow.
import { type Db, did, inShop, many, one } from '../../core/db.ts'
import { AppError } from '../../core/errors.ts'
import { type Body, maybe, oneOf, text, uuid, yes } from '../../core/input.ts'
import type { Call, Member } from '../../http/route.ts'
import { checkText } from '../../rules/flow.ts'
import { DANGERS } from '../../rules/news.ts'
import { accountOf, queue } from '../instagram/index.ts'
import { refresh } from '../news/index.ts'

const PAGE = 40, DAYS = 7
/** `later`: the message did not arrive, and why. */
export const waiting = (me: Member, c: Call) => inShop(me.storeId, async db => {
  const before = maybe(c.query.get('before'), v => new Date(text(v, 'before', 40)))
  if (before && Number.isNaN(before.getTime())) throw new AppError('BAD_INPUT', { field: 'before' })
  return many(db, `select k.id, k.from_name "name", k.body "text", k.at, a.channel, p.words "post", k.at > now() - interval '${DAYS} days' "private",
      exists (select from notices n where n.about_id = k.id and n.event = any($2) and n.done_at is null) "danger",
      (select x.why from outbox x where x.comment_id = k.id and x.state in ('refused', 'dropped') order by x.id desc limit 1) "failed"
    from comments k join channel_accounts a on a.id = k.account_id left join posts p on p.account_id = k.account_id and p.external_id = k.post_id where k.state = 'yours' and ($1::timestamptz is null or k.at < $1) order by "danger" desc, k.at desc limit ${PAGE}`, [before, DANGERS])
}, true)

/** What the flows answered without a person, newest first, and how many of each kind there are. */
export const byThemselves = (me: Member) => inShop(me.storeId, async db => ({
  ...(await one<{ yours: number; alone: number }>(db, `select count(*) filter (where state = 'yours')::int "yours", count(*) filter (where state = 'flow')::int "alone" from comments where state = 'yours' or (state = 'flow' and at > now() - interval '30 days')`))!,
  list: await many(db, `select k.id, k.from_name "name", k.body "text", k.at, a.channel from comments k join channel_accounts a on a.id = k.account_id where k.state = 'flow' and k.at > now() - interval '30 days' order by k.at desc limit ${PAGE}`),
}), true)

const finished = async (db: Db, me: Member, id: string, state: 'answered' | 'done') => {
  await db.query('update comments set state = $2 where id = $1', [id, state])
  await db.query('update notices set done_at = now(), done_by = $2 where about_id = $1 and done_at is null', [id, me.userId])
  await refresh(db)
  return { ok: true }
}
async function open(db: Db, id: string) {
  const k = await one<{ account_id: string; state: string; old: boolean }>(db, `select account_id, state, at < now() - interval '${DAYS} days' old from comments where id = $1 for update`, [id])
  if (!k) throw new AppError('NOT_FOUND')
  return k
}
/** A person answers, in a private message or under the post for everybody. */
export const answer = (me: Member, id: string, b: Body) => inShop(me.storeId, async db => {
  const k = await open(db, id), where = oneOf(b.where, 'where', ['private', 'public']), body = text(b.text, 'text', where === 'private' ? 1000 : 300), key = uuid(b.key, 'key'), once = `comment:${id}:${key}`
  if (await did(db, 'select from outbox where once = $1', [once])) return { ok: true }
  if (k.state !== 'yours') throw new AppError('WORK_DONE')
  const a = await accountOf(db, k.account_id)
  if (!a?.on) throw new AppError('INSTAGRAM_ENDED')
  if (Buffer.byteLength(body) > 1000) throw new AppError('BAD_INPUT', { field: 'text' })
  if (where === 'private' && k.old) throw new AppError('COMMENT_TOO_OLD')
  await queue(db, where === 'private' ? 'comment' : 'public', { account: a.id, comment: id, body, person: me.userId, once })
  return finished(db, me, id, 'answered')
})
export const noAnswer = (me: Member, id: string) => inShop(me.storeId, async db => { await open(db, id); return finished(db, me, id, 'done') })

/** For a story, for the first message ever, and "I answer soon". Only the owner changes them, because the words go out alone. */
export const setFixed = (me: Member, b: Body) => inShop(me.storeId, async db => {
  const recipe = oneOf(b.recipe, 'recipe', ['story', 'welcome', 'away']), on = yes(b.on, 'on'), body = text(b.text, 'text', 900)
  const fault = checkText(body, { blanks: ['name'] }).find(f => f.stop)
  if (on && fault) throw new AppError('FLOW_NOT_READY', { field: 'text', words: fault.say })
  await db.query(`insert into auto_replies (store_id, recipe, body, is_on, approved_by) values (current_shop(), $1, $2, $3, $4)
    on conflict (store_id, recipe) do update set body = excluded.body, is_on = excluded.is_on, approved_by = excluded.approved_by, approved_at = now()`, [recipe, body, on, me.userId])
  await db.query(`insert into audit_log (store_id, who, action, data) values (current_shop(), $1, $2, jsonb_build_object('recipe', $3::text, 'text', $4::text))`, [me.userId, on ? 'reply.on' : 'reply.off', recipe, body])
  return { ok: true }
})

// Talks between a buyer and a shop, inside the app. The AI may prepare a reply, and a person always sends it.
import { type Db, did, inShop, many, one } from '../../core/db.ts'
import { AppError } from '../../core/errors.ts'
import { type Body, has, maybe, phone, text, uuid, whole } from '../../core/input.ts'
import { limit } from '../../core/limits.ts'
import { linkTo, openLink } from '../../core/links.ts'
import { anyone, type Call, maybePerson, type Member, member, type Person, type Route, withPhoto } from '../../http/route.ts'
import { DANGERS } from '../../rules/news.ts'
import { listenLater, prepareReply } from '../ai/index.ts'
import { hears, refresh, tell, watchWords } from '../news/index.ts'
import { customer } from '../orders/index.ts'
import { closesAt, needOpen, sendThere } from './instagram.ts'
import { openPrivate, savePhoto, usePhotos } from '../photos/index.ts'
import { findShop, shopRules } from '../shops/index.ts'

const PAGE = 40
/** Which orders a talk is about: the one it came from, or all of a proven buyer. Never more, because somebody else may sit there. */
const ABOUT = '(o.id = t.from_order or (t.proven and o.customer_id = t.customer_id))'
type Message = { id: string; seq: number }
const messages = (db: Db, chat: string, before: number | null) => many(db, `select * from (select seq, who, body, photo, at, auto, changed, (select jsonb_build_object('state', x.state, 'why', x.why, 'arrived', x.arrived_at is not null) from outbox x where x.message_id = messages.id) "sent" from messages where chat_id = $1 and ($2::int is null or seq < $2) order by seq desc limit ${PAGE}) m order by seq`, [chat, before])

export { closesAt, messageChanged, messageSeen, talkWith } from './instagram.ts'
/** "Delete what you have about me", inside one shop: talks, comments, automatic replies, what waits to go out, and news nobody has read. Orders, prices and the name stay with the caller. */
export const forgetCustomer = (db: Db, customerId: string) => db.query('select forget_talks($1)', [customerId])

const told = async (db: Db, chat: string) => { await refresh(db); await refresh(db, chat) }
/** `prepared`: the words are the ones our AI had written. */
async function post(db: Db, chat: string, who: 'buyer' | 'shop', b: Body, person: string | null, prepared = false): Promise<Message> {
  const body = maybe(b.text, v => text(v, 'text', 2000)), photo = maybe(b.photo, v => uuid(v, 'photo'))
  if (!body && !photo) throw new AppError('BAD_INPUT', { field: 'text' })
  const key = uuid(b.key, 'key'), account = who === 'shop' ? await needOpen(db, chat, body, key) : undefined
  if (photo) await usePhotos(db, [photo], 'chat')
  if (who === 'buyer') return buyerSaid(db, chat, key, body, photo)
  const m = (await one<Message>(db, 'select id, seq from post_message($1, $2, $3, $4, $5, $6)', [chat, who, person, key, body, photo]))!
  if (prepared) await db.query('update messages set prepared = true where id = $1', [m.id])
  await shopAnswered(db, chat, person)
  if (account) await sendThere(db, account, chat, m.id, person!)
  else await tell(db, 'buyer', 'shop_wrote', { about: m.id, chat })
  await told(db, chat)
  return m
}
/** One message of a buyer, from our page or from Instagram. */
export async function buyerSaid(db: Db, chat: string, key: string, body: string | null, photo: string | null = null): Promise<Message> {
  const m = (await one<Message>(db, `select id, seq from post_message($1, 'buyer', null, $2, $3, $4)`, [chat, key, body, photo]))!
  await tell(db, 'shop', 'message', { about: m.id, chat })
  if (body && !await watchWords(db, [body], { about: m.id, chat })) await listenLater(db, m.id)
  await told(db, chat)
  return m
}
/** A person of the shop has answered, so its notices are done, also the one about danger. */
export const shopAnswered = (db: Db, chat: string, person: string | null, danger = true) =>
  db.query(`update notices set done_at = now(), done_by = $2 where (event = 'message' or event = any($3)) and done_at is null and (chat_id = $1 or order_id in (select o.id from orders o join chats t on ${ABOUT} where t.id = $1))`,
  [chat, person, danger ? DANGERS : []])

// ── the buyer ──
/**
 * A typed number proves nothing, so it never opens a talk that was there before. The link of an order opens the talk of that order.
 * Somebody who signed in with the number has one talk with the shop. Everybody else gets a new one, and its link is the only way back in.
 */
async function start(c: Call & { person?: Person }) {
  await limit(`chat-ip:${c.ip}`, 60, 60)
  const order = c.params.link ? await openLink('order', c.params.link) : undefined
  const storeId = order?.storeId ?? (await findShop(c.params.shop)).id
  return inShop(storeId, async db => {
    const mine = () => c.person?.phone === phone(c.body.phone)
    const chat = order ? await ofOrder(db, order.id) : await ofPerson(db, await customer(db, c.body), mine(), maybe(c.body.key, v => uuid(v, 'key')))
    if (has(c.body, 'text')) await post(db, chat.id, 'buyer', c.body, null)
    return { link: new URL(await linkTo(db, 'chat', chat.id)).pathname }
  })
}
type Id = { id: string }
const ofOrder = async (db: Db, order: string) => (await one<Id>(db, `insert into chats (store_id, customer_id, from_order) select store_id, customer_id, id from orders where id = $1
  on conflict (from_order) do update set from_order = excluded.from_order returning id`, [order]))!
const ofPerson = async (db: Db, who: string, proven: boolean, key: string | null) => (await one<Id>(db, proven
  ? 'insert into chats (store_id, customer_id, proven) values (current_shop(), $1, true) on conflict (customer_id) where proven and account_id is null do update set proven = true returning id'
  : `insert into chats (store_id, customer_id, start_key) values (current_shop(), $1, $2)
    on conflict (start_key) do update set start_key = excluded.start_key where chats.customer_id = excluded.customer_id returning id`, proven ? [who] : [who, key]))
  ?? fail()
const fail = () => { throw new AppError('BAD_INPUT', { field: 'key' }) }
async function buyerChat(c: Call) {
  const l = await openLink('chat', c.params.link)
  return inShop(l.storeId, async db => {
    const shop = await shopRules(db), chat = (await one<{ last_seq: number; buyer_seen: number; shop_seen: number }>(db,
      'select last_seq, buyer_seen, shop_seen from chats where id = $1', [l.id]))!
    if (chat.buyer_seen < chat.last_seq) {
      await db.query('update chats set buyer_seen = last_seq where id = $1', [l.id])
      await refresh(db)                                      // the shop's second tick
    }
    return { shop: { name: shop.name, handle: shop.handle, kind: shop.kind }, seen: chat.shop_seen, messages: await messages(db, l.id, before(c)) }
  })
}
const before = (c: Call) => maybe(c.query.get('before'), v => whole(Number(v), 'before', 1, 1_000_000))
async function buyerWrites(c: Call) {
  const l = await openLink('chat', c.params.link)
  await limit(`write:${l.id}`, 60, 10)
  return inShop(l.storeId, db => post(db, l.id, 'buyer', c.body, null))
}

// ── the shop ──
function since(c: Call): Date | null {
  const at = maybe(c.query.get('before'), v => new Date(text(v, 'before', 40)))
  if (at && Number.isNaN(at.getTime())) throw new AppError('BAD_INPUT', { field: 'before' })
  return at
}
const inbox = (me: Member, c: Call) => inShop(me.storeId, async db => {
  const last = since(c), waiting = c.query.get('show') === 'waiting'
  return many(db, `select t.id, p.name "buyer", t.last_at "at", t.last_seq "lastSeq", t.waiting_since "waitingSince", t.last_seq > t.shop_seen "unread", t.buyer_seen >= t.last_seq "seen", m.who "lastWho", m.body "last", m.photo is not null "hasPhoto",
      (select channel from channel_accounts where id = t.account_id),
      exists (select from notices n left join orders o on o.id = n.order_id where n.event = any($3) and n.done_at is null and (n.chat_id = t.id or ${ABOUT})) "danger"
    from chats t join customers p on p.id = t.customer_id left join messages m on m.chat_id = t.id and m.seq = t.last_seq
    where t.store_id = current_shop() and t.last_seq > 0 and ($1::timestamptz is null or t.last_at < $1) and (not $2 or t.waiting_since is not null) order by "danger" desc, t.last_at desc limit 30`, [last, waiting, DANGERS])
}, true)
const chat = (me: Member, id: string, c: Call) => inShop(me.storeId, async db => {
  const t = await one(db,
    `select c.id, c.last_seq, c.shop_seen, c.buyer_seen, c.proven or c.from_order is not null known, ${hears('p')} hears, p.name, p.phone, p.id who, c.there, a.channel, ${QUIET} quiet from chats c join customers p on p.id = c.customer_id left join channel_accounts a on a.id = c.account_id where c.id = $1`, [id])
  if (!t) throw new AppError('NOT_FOUND')
  if (t.shop_seen < t.last_seq) {
    await db.query('update chats set shop_seen = last_seq where id = $1', [id])
    await refresh(db, id)
  }
  return {
    id, buyer: { id: t.who, name: t.name, phone: t.phone },
    there: t.channel ? { channel: t.channel, closes: await closesAt(db, id), from: await cameFrom(db, id),
      phone: t.channel === 'whatsapp' && /^\d+$/.test(t.there) ? t.there : null } : null,
    others: await many(db, OTHERS, [id, t.who]),
    quietUntil: t.quiet, proven: t.known, hears: t.known && t.hears, seen: t.buyer_seen, messages: await messages(db, id, before(c)),
    orders: await many(db, `select o.id, o.ref, o.state, o.due_at "due", (select string_agg(title, ', ' order by title) from order_items where order_id = o.id) "item", (select min(w.work_on) from order_work w where w.order_id = o.id and w.done_at is null)::text "make" from orders o join chats t on ${ABOUT} where t.id = $1 and o.state <> 'expired' order by o.created_at desc limit 5`, [id]),
  }
})
/** Somebody of the shop answered, so automatic replies are quiet here until then. Only where some are switched on. */
const QUIET = `(select max(m.at) + interval '24 hours' from messages m where m.chat_id = c.id and m.who = 'shop' and m.auto is null and m.at > greatest(now() - interval '24 hours', c.robot_from) and c.account_id is not null
  and (exists (select from flows where is_on) or exists (select from auto_replies where is_on)))`
/** "They may speak again." */
const robotBack = (me: Member, id: string) => inShop(me.storeId, async db => {
  if (!await did(db, 'update chats set robot_from = now() where id = $1', [id])) throw new AppError('NOT_FOUND')
  return refresh(db, id).then(() => ({ ok: true }))
})
/** The same buyer in another place. Only talks that are theirs for certain. */
const OTHERS = `select t.id, a.channel from chats t left join channel_accounts a on a.id = t.account_id where t.customer_id = $2 and t.id <> $1 and t.last_seq > 0 and (t.proven or t.from_order is not null or t.account_id is not null) order by t.last_at desc limit 3`
/** The comment that this talk began with. */
const cameFrom = (db: Db, chat: string) => one(db, `select k.body "comment", p.words "post" from outbox x join comments k on k.id = x.comment_id left join posts p on p.account_id = k.account_id and p.external_id = k.post_id
  where x.chat_id = $1 and x.lane = 'comment' order by x.id desc limit 1`, [chat])
/** `ready`: these are the words the AI prepared. They are worked out once more, and go only if they are still the same and nobody wrote meanwhile. */
export async function shopWrites(me: Member, id: string, b: Body) {
  const now = b.ready === true ? await prepareReply(me.storeId, id) : undefined
  return inShop(me.storeId, async db => {
    const t = await one<{ last_seq: number }>(db, 'select last_seq from chats where id = $1 for update', [id])
    if (!t) throw new AppError('NOT_FOUND')
    const sent = now && await one(db, 'select from messages where chat_id = $1 and screen_key = $2', [id, uuid(b.key, 'key')])      // the second of two taps
    if (now && !sent && (now.reply.do !== 'ready' || now.reply.words !== b.text || now.upTo !== t.last_seq)) throw new AppError('REPLY_CHANGED')
    return post(db, id, 'shop', b, me.userId, Boolean(now))
  })
}
async function ready(me: Member, id: string) {
  const found = await prepareReply(me.storeId, id)
  if (!found) throw new AppError('NOT_FOUND')
  return { ...found.reply, name: found.name, asked: found.asked }
}
/** "No answer needed". Only while the buyer has written nothing new, and never about danger: that stays until somebody has answered. */
const letRest = (me: Member, id: string, b: Body) => inShop(me.storeId, async db => {
  if (!await one(db, 'select from chats where id = $1', [id])) throw new AppError('NOT_FOUND')
  if (!await did(db, 'update chats set waiting_since = null where id = $1 and last_seq = $2', [id, whole(b.upTo, 'upTo', 1, 1_000_000)])) throw new AppError('REPLY_CHANGED')
  await db.query(`update notices set done_at = now(), done_by = $2 where event = 'message' and chat_id = $1 and done_at is null`, [id, me.userId])
  await refresh(db)
  return { ok: true }
})
/** What went out, newest first. */
const sent = (me: Member, c: Call) => inShop(me.storeId, db => many(db, `select m.id, m.chat_id "chat", p.name "buyer", m.body, m.at, m.auto, m.prepared, person_name(m.person) "by"
  from messages m join chats t on t.id = m.chat_id join customers p on p.id = t.customer_id
  where m.store_id = current_shop() and m.who = 'shop' and ($1::timestamptz is null or m.at < $1) order by m.at desc limit 30`, [since(c)]), true)

/** The shop writes first, about an order. */
export const startFromOrder = (me: Member, orderId: string) => inShop(me.storeId, async db => {
  if (!await one(db, 'select from orders where id = $1', [orderId])) throw new AppError('ORDER_NOT_FOUND')
  return ofOrder(db, orderId)
})

const id = (c: Call) => uuid(c.params.id, 'id')
export const routes: Route[] = [
  maybePerson('buyer', 'POST', '/api/shop/:shop/chat', start),
  maybePerson('buyer', 'POST', '/api/o/:link/chat', start),
  anyone('buyer', 'GET', '/api/c/:link', buyerChat),
  anyone('buyer', 'POST', '/api/c/:link', buyerWrites),
  withPhoto(anyone('buyer', 'POST', '/api/c/:link/photos', async c => savePhoto((await openLink('chat', c.params.link)).storeId, 'chat', c.raw)),
    async c => { await limit(`chat-photo:${(await openLink('chat', c.params.link)).id}`, 20, 60) }),
  anyone('buyer', 'GET', '/api/c/:link/photos/:id', async c => {
    const l = await openLink('chat', c.params.link)
    if (!await inShop(l.storeId, db => one(db, 'select from messages where chat_id = $1 and photo = $2', [l.id, id(c)]), true)) throw new AppError('NOT_FOUND')
    return openPrivate(l.storeId, id(c))
  }),
  member('see_shop', 'GET', '/chats', c => inbox(c.me, c)),
  member('see_shop', 'GET', '/chats/:id', c => chat(c.me, id(c), c)),
  member('reply', 'GET', '/chats/:id/reply', c => ready(c.me, id(c))),
  member('reply', 'POST', '/chats/:id/rest', c => letRest(c.me, id(c), c.body)),
  member('reply', 'POST', '/chats/:id/robot', c => robotBack(c.me, id(c))),
  member('see_shop', 'GET', '/sent', c => sent(c.me, c)),
  member('reply', 'POST', '/orders/:id/chat', c => startFromOrder(c.me, id(c))),
  member('reply', 'POST', '/chats/:id', c => shopWrites(c.me, id(c), c.body)),
]

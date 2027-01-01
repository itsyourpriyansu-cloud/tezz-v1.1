// Talks between a buyer and a shop, inside the app. A reply always comes from a person.
import { type Db, inShop, many, one } from '../../core/db.ts'
import { AppError } from '../../core/errors.ts'
import { type Body, has, maybe, phone, text, uuid, whole } from '../../core/input.ts'
import { limit } from '../../core/limits.ts'
import { linkTo, openLink } from '../../core/links.ts'
import { anyone, type Call, maybePerson, type Member, member, type Person, type Route, withPhoto } from '../../http/route.ts'
import { refresh, tell } from '../news/index.ts'
import { customer } from '../orders/index.ts'
import { openPrivate, savePhoto, usePhotos } from '../photos/index.ts'
import { findShop, shopRules } from '../shops/index.ts'

const PAGE = 40
/** Which orders a talk is about: the one it came from, or all of a proven buyer. Never more, because somebody else may sit there. */
const ABOUT = '(o.id = t.from_order or (t.proven and o.customer_id = t.customer_id))'
type Message = { id: string; seq: number }
const messages = (db: Db, chat: string, before: number | null) => many(db, `select * from (select seq, who, body, photo, at from messages where chat_id = $1 and ($2::int is null or seq < $2) order by seq desc limit ${PAGE}) m order by seq`, [chat, before])

async function post(db: Db, chat: string, who: 'buyer' | 'shop', b: Body, person: string | null): Promise<Message> {
  const body = maybe(b.text, v => text(v, 'text', 2000)), photo = maybe(b.photo, v => uuid(v, 'photo'))
  if (!body && !photo) throw new AppError('BAD_INPUT', { field: 'text' })
  if (photo) await usePhotos(db, [photo], 'chat')
  const m = (await one<Message>(db, 'select id, seq from post_message($1, $2, $3, $4, $5, $6)', [chat, who, person, uuid(b.key, 'key'), body, photo]))!
  if (who === 'buyer') await tell(db, 'shop', 'message', { about: m.id, chat })
  else {
    await db.query(`update notices set done_at = now(), done_by = $2 where event in ('message', 'danger') and done_at is null and (chat_id = $1 or order_id in (select o.id from orders o join chats t on ${ABOUT} where t.id = $1))`,
    [chat, person])
    await tell(db, 'buyer', 'shop_wrote', { about: m.id, chat })
  }
  await refresh(db)
  await refresh(db, chat)
  return m
}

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
  ? 'insert into chats (store_id, customer_id, proven) values (current_shop(), $1, true) on conflict (customer_id) where proven do update set proven = true returning id'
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
const inbox = (me: Member, c: Call) => inShop(me.storeId, async db => {
  const last = maybe(c.query.get('before'), v => new Date(text(v, 'before', 40))), waiting = c.query.get('show') === 'waiting'
  if (last && Number.isNaN(last.getTime())) throw new AppError('BAD_INPUT', { field: 'before' })
  return many(db, `select t.id, p.name "buyer", t.last_at "at", t.waiting_since "waitingSince", t.last_seq > t.shop_seen "unread", t.buyer_seen >= t.last_seq "seen", m.who "lastWho", m.body "last", m.photo is not null "hasPhoto",
      exists (select from notices n join orders o on o.id = n.order_id where n.event = 'danger' and n.done_at is null and ${ABOUT}) "danger"
    from chats t join customers p on p.id = t.customer_id left join messages m on m.chat_id = t.id and m.seq = t.last_seq
    where t.store_id = current_shop() and t.last_seq > 0 and ($1::timestamptz is null or t.last_at < $1) and (not $2 or t.waiting_since is not null) order by "danger" desc, t.last_at desc limit 30`, [last, waiting])
}, true)
const chat = (me: Member, id: string, c: Call) => inShop(me.storeId, async db => {
  const t = await one(db,
    'select c.id, c.last_seq, c.shop_seen, c.buyer_seen, c.proven or c.from_order is not null known, p.name, p.phone from chats c join customers p on p.id = c.customer_id where c.id = $1', [id])
  if (!t) throw new AppError('NOT_FOUND')
  if (t.shop_seen < t.last_seq) {
    await db.query('update chats set shop_seen = last_seq where id = $1', [id])
    await refresh(db, id)
  }
  return {
    id, buyer: { name: t.name, phone: t.phone }, proven: t.known, seen: t.buyer_seen, messages: await messages(db, id, before(c)),
    orders: await many(db, `select o.id, o.ref, o.state, o.due_at "due", (select string_agg(title, ', ' order by title) from order_items where order_id = o.id) "item" from orders o join chats t on ${ABOUT} where t.id = $1 and o.state <> 'expired' order by o.created_at desc limit 5`, [id]),
  }
})
const shopWrites = (me: Member, id: string, b: Body) => inShop(me.storeId, async db => {
  if (!await one(db, 'select from chats where id = $1', [id])) throw new AppError('NOT_FOUND')
  return post(db, id, 'shop', b, me.userId)
})

/** The shop writes first, about an order. */
const startFromOrder = (me: Member, orderId: string) => inShop(me.storeId, async db => {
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
  member('reply', 'POST', '/orders/:id/chat', c => startFromOrder(c.me, id(c))),
  member('reply', 'POST', '/chats/:id', c => shopWrites(c.me, id(c), c.body)),
]

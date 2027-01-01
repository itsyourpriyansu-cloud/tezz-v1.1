// "What do you keep about me?" Shown in short on a page, and as one plain file that a person can read.
import { type Db, inShop, many, one, pool } from '../../core/db.ts'
import { clockOf, dayOf } from '../../core/time.ts'
import type { Answer, Person } from '../../http/route.ts'
import { rupees } from '../ai/index.ts'
import { waitsFor } from './forget.ts'

type Known = { store_id: string; customer_id: string; shop: string; orders: number }
const known = (me: Person) => many<Known>(pool, 'select * from shops_of_buyer($1)', [me.id])
type Ship = { name: string; address: string; city: string; pincode: string }
type More = { ship: Ship | null; since: Date; saved: number; works: boolean }
const more = async (me: Person) => (await one<More>(pool, `select ship_to ship, created_at since,
  (select count(*) from saved_items where user_id = users.id) saved, is_staff(phone) works from users where id = $1`, [me.id]))!

export async function myData(me: Person) {
  const [shops, talks, rest, waits] = await Promise.all([known(me), many(pool, 'select store_id from talks_of($1)', [me.id]), more(me), waitsFor(me)])
  return {
    phoneEnds: me.phone.slice(-4), name: me.name, ship: rest.ship, saved: rest.saved, works: rest.works, orders: shops.reduce((n, s) => n + s.orders, 0), talks: talks.length,
    shops: shops.map(s => s.shop), waits: waits.map(({ ref, shop, why }) => ({ ref, shop, why })),
  }
}

const at = (d: Date) => `${dayOf(d)} ${clockOf(d)}`
const answers = (a: Record<string, string>) => Object.entries(a).map(([k, v]) => `      ${k}: ${v}`)
const STATES: Record<string, string> = { pending_payment: 'not paid yet', confirmed: 'booked', in_progress: 'being made', ready: 'ready',
  handed_over: 'you have it', cancelled: 'cancelled', expired: 'never paid, so it ended' }

/** Everything of this person in one shop. Talks that somebody began with a typed number are only named: we do not know who sat there. */
async function inOneShop(db: Db, s: Known): Promise<string[]> {
  const c = (await one(db, 'select name, created_at, proven_at, updates_at, stopped_at from customers where id = $1', [s.customer_id]))!, out = [
    '', `== ${s.shop} ==`, `Name there: ${c.name}`, `Since: ${at(c.created_at)}`, `Messages to your phone: ${c.updates_at && !c.stopped_at ? 'yes' : 'no'}`]
  for (const q of await many(db, 'select wish, answers, wanted_on, asked_at, total_paise, cardinality(photos) n from quotes where customer_id = $1 order by asked_at', [s.customer_id])) {
    out.push('', `A price you asked for, ${at(q.asked_at)}`, `  For ${q.wanted_on}: ${q.wish}`, ...answers(q.answers), ...q.n ? [`  Photos: ${q.n}`] : [], ...q.total_paise ? [`  Their price: ${rupees(q.total_paise)}`] : [])
  }
  for (const o of await many(db, 'select * from orders where customer_id = $1 order by created_at', [s.customer_id])) {
    out.push('', `Order ${o.ref}, ${at(o.created_at)}, ${STATES[o.state] ?? o.state}`, `  For ${at(o.due_at)}`)
    for (const i of await many(db, 'select title, quantity, price_paise, answers from order_items where order_id = $1 order by title', [o.id])) out.push(`  ${i.quantity} x ${i.title}, ${rupees(i.price_paise)}`, ...answers(i.answers))
    out.push(`  Together ${rupees(o.total_paise)}, paid ${rupees(o.paid_paise + o.cash_paise)}`)
    if (o.ship_to) out.push(`  Sent to: ${[o.ship_to.name, o.ship_to.address, o.ship_to.city, o.ship_to.pincode].filter(Boolean).join(', ')}`)
    for (const [label, v] of [['Parcel number', o.tracking], ['Note', o.notes], ['Why cancelled', o.cancel_reason]]) if (v) out.push(`  ${label}: ${v}`)
    for (const p of await many(db, `select p.paise, p.status, p.opened_at, coalesce(p.buyer_ref, p.bank_ref) ref, r.paise back from payments p left join refunds r on r.payment_id = p.id where p.order_id = $1 and p.status <> 'open' order by p.opened_at`, [o.id])) {
      out.push(`  Payment ${at(p.opened_at)}: ${rupees(p.paise)}, ${p.status}, number ${p.ref ?? 'none'}${p.back ? `, given back ${rupees(p.back)}` : ''}`)
    }
    for (const e of await many(db, `select at, data->>'words' words from order_events where order_id = $1 and who = 'buyer' and data ? 'words' order by id`, [o.id])) out.push(`  You wrote ${at(e.at)}: ${e.words}`)
    for (const x of await many(db, `select created_at, becomes from order_changes where order_id = $1 and field <> 'hour' order by created_at`, [o.id])) out.push(`  A change you asked for ${at(x.created_at)}: ${x.becomes}`)
    const r = await one(db, 'select stars, words, at from reviews where order_id = $1', [o.id])
    if (r) out.push(`  Your review ${at(r.at)}: ${r.stars} of 5. ${r.words ?? ''}`.trimEnd())
  }
  const talk = await many(db, `select m.who, m.body, m.photo is not null photo, m.at from messages m join chats t on t.id = m.chat_id
    where t.customer_id = $1 and (t.proven or t.from_order is not null) order by t.id, m.seq`, [s.customer_id])
  if (talk.length) out.push('', 'Your talk', ...talk.map(m => `  ${at(m.at)} ${m.who === 'buyer' ? 'You' : s.shop}: ${[m.body, m.photo && '(a photo)'].filter(Boolean).join(' ')}`))
  const others = (await one<{ n: number }>(db, 'select count(*) n from chats where customer_id = $1 and not proven and from_order is null', [s.customer_id]))!.n
  if (others) out.push('', `${others} more ${others === 1 ? 'talk was' : 'talks were'} begun with your number, without a code. We cannot know if that was you, so the words are not in here. Deleting takes them away too.`)
  return out
}
export async function myFile(me: Person): Promise<Answer> {
  const [shops, rest] = [await known(me), await more(me)]
  const saved = await many(pool, 'select i.title, i.shop from saved_items s join lateral shops_of_items(array[s.item_id]) i on true where s.user_id = $1 order by s.at', [me.id])
  const out = ['Everything TheZeroApp keeps about you', `Made on ${at(new Date())}, times of India`, '', `Your number: ${me.phone}`, `Your name: ${me.name ?? 'none'}`, `Here since: ${at(rest.since)}`,
    `Address for parcels: ${rest.ship ? [rest.ship.name, rest.ship.address, rest.ship.city, rest.ship.pincode].join(', ') : 'none'}`, '', `Saved items: ${saved.length || 'none'}`, ...saved.map(i => `  ${i.title}, ${i.shop}`)]
  for (const s of shops) out.push(...await inShop(s.store_id, db => inOneShop(db, s), true))
  return { bytes: Buffer.from(out.join('\r\n') + '\r\n'), type: 'text/plain; charset=utf-8', name: 'my-data.txt' }
}

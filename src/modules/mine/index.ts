// What belongs to one buyer over all shops: saved items, talks, shops, their data, and a page for their driver.
import { type Db, did, inShop, many, one, pool } from '../../core/db.ts'
import { AppError } from '../../core/errors.ts'
import { linkTo, openLink } from '../../core/links.ts'
import { pickupCode } from '../../core/secret.ts'
import { limit } from '../../core/limits.ts'
import { anyone, type Call, type Person, person, maybePerson, type Route } from '../../http/route.ts'
import { kindOfShop } from '../../rules/kinds.ts'
import { LIVE, readAddress } from '../orders/index.ts'
import { myData, myFile } from './data.ts'
import { askCode, deleteMe } from './forget.ts'
import { save, savedItems, unsave } from './saved.ts'

/** All talks of a proven number, in every shop, each with its link. */
async function myTalks(me: Person) {
  const rows = await many(pool, 'select * from talks_of($1)', [me.id]), links = new Map<string, string>(), seen = new Set<string>()
  for (const [shop, own] of Map.groupBy(rows, t => t.store_id as string)) {
    await inShop(shop, async db => {
      for (const t of own) {
        links.set(t.chat_id, new URL(await linkTo(db, 'chat', t.chat_id)).pathname)
        if (await did(db, 'select from chats where id = $1 and shop_seen >= last_seq', [t.chat_id])) seen.add(t.chat_id)
      }
    })
  }
  return rows.map(t => ({ shop: t.shop, ref: t.ref, last: t.last, mine: t.last_who === 'buyer', seen: seen.has(t.chat_id), at: t.at, unread: t.unread, link: links.get(t.chat_id) }))
}
const myShops = async (me: Person) => (await many(pool, 'select * from shops_of_buyer($1) where is_open', [me.id]))
  .map(s => ({ name: s.shop, handle: s.handle, kindName: kindOfShop(s.kind).name, city: s.city, logo: s.logo, orders: s.orders }))
/** All empty: the address is taken out. */
async function saveAddress({ person: me, body }: Call & { person: Person }) {
  const ship = ['address', 'city', 'pincode'].some(k => body[k]) ? readAddress(body, me.name) : null
  await pool.query('update users set ship_to = $2 where id = $1', [me.id, ship])
  return { ship }
}

// ── the driver ──
type ForDriver = { id: string; ref: string; state: string; state_at: Date; due_at: Date; due_to: Date; shop: string; phone: string | null; hours: [string, string]; code_key: number; paid: boolean }
const forDriver = (db: Db, id: string) => one<ForDriver>(db, `select o.id, o.ref, o.state, o.state_at, o.due_at, o.due_to, s.name shop, s.whatsapp phone, o.code_key,
    o.paid_paise + o.cash_paise >= o.total_paise paid, case when d.opens is not null then json_build_array(to_char(d.opens, 'HH24:MI'), to_char(d.closes, 'HH24:MI'))
    else coalesce(s.other_hours->(extract(dow from o.due_at at time zone 'Asia/Kolkata')::text), to_jsonb(array[to_char(s.opens, 'HH24:MI'), to_char(s.closes, 'HH24:MI')]))::json end hours
  from orders o join stores s on s.id = o.store_id left join store_days d on d.store_id = o.store_id and d.day = (o.due_at at time zone 'Asia/Kolkata')::date where o.id = $1 and o.handover = 'buyer_cab'`, [id])
/** The buyer makes this link and sends it on. It shows nothing of theirs, and it opens only this one thing. */
async function driverLink(c: Call) {
  const l = await openLink('order', c.params.link)
  return inShop(l.storeId, async db => {
    const o = await forDriver(db, l.id)
    if (!o || !LIVE.includes(o.state)) throw new AppError('BAD_ORDER_STEP')
    return { link: await linkTo(db, 'driver', o.id) }
  })
}
async function driverPage(c: Call) {
  const l = await openLink('driver', c.params.link)
  return inShop(l.storeId, async db => {
    const o = await forDriver(db, l.id)
    if (!o) throw new AppError('LINK_NOT_FOUND')
    if (!LIVE.includes(o.state)) return { shop: o.shop, ref: o.ref, over: o.state === 'handed_over' ? 'collected' : 'cancelled', at: o.state_at }
    return {
      shop: o.shop, ref: o.ref, phone: o.phone, open: o.hours, due: o.due_at, until: o.due_to, ready: o.state === 'ready', code: o.state === 'ready' && o.paid ? pickupCode(o.id, o.code_key) : null,
      address: await one(db, 'select address, map_url "map", gate_note "note" from address_for_driver($1)', [l.hash]) ?? null,
    }
  }, true)
}

const own = (work: (me: Person, c: Call) => unknown) => async (c: Call & { person: Person }) => {
  await limit(`my-data:${c.person.id}`, 30, 60)
  return work(c.person, c)
}
export const routes: Route[] = [
  maybePerson('buyer', 'GET', '/api/saved', savedItems),
  person('buyer', 'POST', '/api/saved', save),
  person('buyer', 'DELETE', '/api/saved/:id', unsave),
  person('buyer', 'GET', '/api/my-talks', c => myTalks(c.person)),
  person('buyer', 'GET', '/api/my-shops', c => myShops(c.person)),
  person('buyer', 'GET', '/api/my-address', c => one(pool, 'select ship_to ship from users where id = $1', [c.person.id])),
  person('buyer', 'PUT', '/api/my-address', saveAddress),
  person('buyer', 'GET', '/api/my-data', own(myData)),
  person('buyer', 'GET', '/api/my-data/file', own(myFile)),
  person('buyer', 'POST', '/api/my-data/code', own(askCode)),
  person('buyer', 'POST', '/api/my-data/delete', own(deleteMe)),
  anyone('buyer', 'POST', '/api/o/:link/driver', driverLink),
  anyone('buyer', 'GET', '/api/d/:link', driverPage),
]

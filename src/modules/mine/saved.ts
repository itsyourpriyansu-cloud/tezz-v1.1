// The heart. Without signing in the list stays on the phone, and this only says how those items are now.
import { inShop, many, pool } from '../../core/db.ts'
import { list, uuid } from '../../core/input.ts'
import { limit } from '../../core/limits.ts'
import type { Call, Person } from '../../http/route.ts'
import { itemRows } from '../items/index.ts'
import { offersFor } from '../offers/index.ts'
import { shopRules } from '../shops/index.ts'

const MOST = 100
const mine = async (me: Person) => (await many<{ item_id: string }>(pool, 'select item_id from saved_items where user_id = $1 order by at desc, item_id limit $2', [me.id, MOST])).map(r => r.item_id)

/** Grouped by shop, the newest first, with today's prices. `gone`: not for sale any more, or the shop is closed here. */
export async function savedItems({ person: me, query, ip }: Call & { person?: Person }) {
  if (!me) await limit(`saved-ip:${ip}`, 300, 60)
  const ids = me ? await mine(me) : list((query.get('items') ?? '').split(',').filter(Boolean), 'items', MOST).map(i => uuid(i, 'items'))
  const found = new Map((await many(pool, 'select * from shops_of_items($1)', [ids])).map(r => [r.item_id as string, r]))
  const shops = []
  for (const [storeId, rows] of Map.groupBy(ids.flatMap(id => found.get(id) ?? []), r => r.store_id as string)) {
    const { shop: name, handle, is_open } = rows[0]!, wanted: string[] = rows.map(r => r.item_id)
    const now = is_open ? await inShop(storeId, async db => ({ rules: await shopRules(db), ...await offersFor(db), items: await itemRows(db, { ids: wanted }) }), true) : undefined
    shops.push({
      name, handle, noticeHours: now?.rules.noticeHours, takingOrders: now?.rules.status === 'live', offers: now?.offers ?? [],
      items: wanted.flatMap(id => now?.items.find(i => i.id === id) ?? []).map(i => ({
        id: i.id, title: i.title, foodMark: i.foodMark, photos: i.photos.slice(0, 1), fromPaise: i.fromPaise,
        noticeHours: i.noticeHours, sizes: i.sizes.map(({ pricePaise, stock }) => ({ pricePaise, stock })) })),
      gone: rows.filter(r => !now?.items.some(i => i.id === r.item_id)).map(r => ({ id: r.item_id, title: r.title })),
    })
  }
  return { signedIn: Boolean(me), items: ids, shops }
}
/** One heart, or all from this phone right after signing in. Gives back everything this person has saved. */
export async function save({ person: me, body }: Call & { person: Person }) {
  const ids = list(body.items, 'items', MOST).map(i => uuid(i, 'items'))
  // Something that is not here any more is left out, so one old heart does not stop the others.
  await pool.query('insert into saved_items (user_id, item_id) select $1, item_id from shops_of_items($2) on conflict do nothing', [me.id, ids])
  await pool.query('delete from saved_items where user_id = $1 and item_id not in (select item_id from saved_items where user_id = $1 order by at desc, item_id limit $2)', [me.id, MOST])
  return { items: await mine(me) }
}
export async function unsave({ person: me, params }: Call & { person: Person }) {
  await pool.query('delete from saved_items where user_id = $1 and item_id = $2', [me.id, uuid(params.id, 'id')])
  return { ok: true }
}

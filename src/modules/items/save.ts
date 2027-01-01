// Saving an item. The sizes that are sent replace the ones before. Old orders keep their own copy of name and price.
import { randomUUID } from 'node:crypto'
import { type Db, did, inShop, many, one } from '../../core/db.ts'
import { AppError } from '../../core/errors.ts'
import { type Body, has, list, maybe, name, object, objects, oneOf, paise, text, uuid, whole, yes } from '../../core/input.ts'
import type { Member } from '../../http/route.ts'
import { ALLERGENS, kindOfShop, type ShopKind } from '../../rules/kinds.ts'
import { usePhotos } from '../photos/index.ts'
import { shopRules } from '../shops/index.ts'
import { type Choice, type Item, itemRows } from './read.ts'

const bad = (field: string) => new AppError('BAD_INPUT', { field })
/** `offWhy`: our desk took it off the page, and only the desk can allow it again. */
export const sellerItems = (me: Member) => inShop(me.storeId, async db => {
  const off = new Map((await many<{ id: string; why: string }>(db, 'select offering_id id, why from taken_off')).map(t => [t.id, t.why]))
  return (await itemRows(db, { hidden: true })).map(i => ({ ...i, offWhy: off.get(i.id) ?? null }))
}, true)

function choices(v: unknown): Choice[] {
  const all = objects(v ?? [], 'choices', 6).map((c, i) => ({
    key: `choice_${i + 1}`, name: name(c.name, 'choices.name', 40), must: yes(c.must ?? true, 'choices.must'),
    picks: objects(c.picks, 'choices.picks', 20, 2).map(p => ({ name: name(p.name, 'choices.picks.name', 40), extraPaise: paise(p.extraPaise ?? 0, 'choices.picks.extraPaise', 0) })),
  }))
  // Two with one name could not be told apart, neither by a buyer nor by us.
  if (new Set(all.map(c => c.name.toLowerCase())).size !== all.length || all.some(c => new Set(c.picks.map(p => p.name.toLowerCase())).size !== c.picks.length)) throw bad('choices')
  return all
}
function details(v: unknown, kind: ShopKind): Record<string, string> {
  const given = object(v ?? {}, 'details'), known = new Set(kind.details.map(d => d.key))
  const own = Object.entries(given).filter(([, value]) => value != null && value !== '')
  if (own.length > 30 || own.some(([key]) => !known.has(key) && !/^[\p{L}\p{N} ]{2,40}$/u.test(key))) throw bad('details')
  return Object.fromEntries(own.map(([key, value]) => [key, text(value, 'details', 200)]))
}
const sizes = (v: unknown) => objects(v ?? [], 'sizes', 20).map(s => ({
  id: maybe(s.id, i => uuid(i, 'sizes.id')), label: name(s.label ?? 'Standard', 'sizes.label', 40), price: paise(s.pricePaise, 'sizes.pricePaise'),
  points: whole(s.points ?? 1, 'sizes.points', 0, 100), stock: has(s, 'stock') ? maybe(s.stock, n => whole(n, 'sizes.stock', 0, 100_000)) : undefined,
}))

export const saveItem = (me: Member, id: string | null, b: Body) => inShop(me.storeId, db => saveItemIn(db, id, b))
export async function saveItemIn(db: Db, id: string | null, b: Body): Promise<Item> {
  const kind = kindOfShop((await shopRules(db)).kind), itemId = id ?? randomUUID()
  if (id && !await one(db, 'select from offerings where id = $1 and gone_at is null for update', [id])) throw new AppError('ITEM_NOT_FOUND')
  const wanted = sizes(b.sizes), photos = list(b.photos ?? [], 'photos', 8).map(p => uuid(p, 'photos')), live = yes(b.live ?? false, 'live')
  const row = {
    title: name(b.title, 'title'), about: maybe(b.about, v => text(v, 'about', 1000)) ?? '', is_live: live, from_paise: maybe(b.fromPaise, v => paise(v, 'fromPaise')),
    food_mark: kind.food ? maybe(b.foodMark, v => oneOf(v, 'foodMark', ['veg', 'egg', 'nonveg'])) : null,
    allergens: kind.food ? maybe(b.allergens, v => list(v, 'allergens', ALLERGENS.length).map(a => oneOf(a, 'allergens', ALLERGENS))) : null,
    details: details(b.details, kind), choices: JSON.stringify(choices(b.choices)), notice_hours: maybe(b.noticeHours, v => whole(v, 'noticeHours', 0, 2160)),
    advance_percent: maybe(b.advancePercent, v => whole(v, 'advancePercent', 25, 100)),
    courier_paise: kind.handover.includes('courier') ? maybe(b.courierPaise, v => paise(v, 'courierPaise', 0)) : null,
    takes_words: yes(b.takesWords ?? kind.wordsAtStart, 'takesWords'),
    design_first: yes(b.designFirst ?? kind.designFirst, 'designFirst'), steps: list(b.steps ?? kind.steps[0]!.steps, 'steps', 6, 1).map(s => name(s, 'steps', 60)),
    fresh_days: whole(b.freshDays ?? 2, 'freshDays', 0, 60), photos,
  }
  if (live && !wanted.length && !row.from_paise) throw new AppError('PRICE_NEEDED')
  if (live && kind.food && !row.food_mark) throw new AppError('FOOD_MARK_NEEDED')
  await usePhotos(db, photos, 'item')
  const columns = Object.keys(row), values = Object.values(row)
  if (!id) {
    await db.query('select from stores where id = current_shop() for no key update')
    if ((await one<{ n: number }>(db, 'select count(*) n from offerings where gone_at is null'))!.n >= 200) throw new AppError('TOO_MANY_ITEMS')
    await db.query(`insert into offerings (id, store_id, ${columns.join(', ')}) values ($1, current_shop(), ${columns.map((_, i) => `$${i + 2}`).join(', ')})`, [itemId, ...values])
  } else await db.query(`update offerings set ${columns.map((c, i) => `${c} = $${i + 2}`).join(', ')} where id = $1`, [itemId, ...values])
  await saveSizes(db, itemId, wanted)
  return (await itemRows(db, { hidden: true, ids: [itemId] }))[0]!
}

/** A size without `stock` in the message keeps its count, so a box that was sold meanwhile is not back on the shelf. */
async function saveSizes(db: Db, itemId: string, wanted: ReturnType<typeof sizes>) {
  const kept: string[] = []
  for (const [i, s] of wanted.entries()) {
    if (s.id) {
      if (!await did(db, `update offering_variants set label = $3, price_paise = $4, points = $5, sort_order = $6, stock = case when $7 then $8::int else stock end where id = $1 and offering_id = $2 and gone_at is null`,
        [s.id, itemId, s.label, s.price, s.points, i, s.stock !== undefined, s.stock ?? null])) throw new AppError('ITEM_NOT_FOUND')
      kept.push(s.id)
    } else kept.push((await one<{ id: string }>(db,
      'insert into offering_variants (store_id, offering_id, label, price_paise, points, sort_order, stock) values (current_shop(), $1, $2, $3, $4, $5, $6) returning id',
      [itemId, s.label, s.price, s.points, i, s.stock ?? null]))!.id)
  }
  await db.query('update offering_variants set gone_at = now() where offering_id = $1 and gone_at is null and not (id = any($2))', [itemId, kept])
}

export const deleteItem = (me: Member, id: string) => inShop(me.storeId, db => deleteItemIn(db, id))
export async function deleteItemIn(db: Db, id: string) {
  if (!await did(db, 'update offerings set gone_at = now(), is_live = false where id = $1 and gone_at is null', [id])) throw new AppError('ITEM_NOT_FOUND')
  return { ok: true }
}
/** "I made 6 more": a change, not a number, so a sale at the same second still counts. */
export const setStock = (me: Member, sizeId: string, b: Body) => inShop(me.storeId, async db => {
  const add = whole(b.add, 'add', -100_000, 100_000)
  const s = await one<{ stock: number }>(db,
    'update offering_variants set stock = greatest(0, stock + $2) where id = $1 and gone_at is null and stock is not null returning stock', [sizeId, add])
  if (!s) throw new AppError('ITEM_NOT_FOUND')
  return s
})

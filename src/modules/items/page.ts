// The shop page that everybody may see. No address, no phone, no count of orders.
import { inShop, many, one } from '../../core/db.ts'
import { settings } from '../../core/settings.ts'
import { today } from '../../core/time.ts'
import type { Head } from '../../http/route.ts'
import { kindOfShop } from '../../rules/kinds.ts'
import { offersFor } from '../offers/index.ts'
import { cancelRule, findShop, shopLink, shopRules } from '../shops/index.ts'
import { itemRows } from './read.ts'

export async function shopPage(handle: string | undefined) {
  const found = await findShop(handle)
  if (found.movedTo) return { movedTo: found.movedTo }
  return inShop(found.id, async db => {
    const { id: _, advancePercent, cancelHours, dayHolds: __, licenceOver, ...s } = await shopRules(db), k = kindOfShop(s.kind)
    const more = await one(db, `select about, city, area, instagram, logo, cover, fssai, extract(year from approved_at)::int since from stores where id = current_shop()`)
    const stars = new Map((await many<{ id: string; count: number; average: number }>(db, `select x.id, count(*) "count", round(avg(x.stars), 1)::float8 "average" from
      (select distinct v.offering_id id, r.order_id, r.stars from reviews r join order_items i on i.order_id = r.order_id join offering_variants v on v.id = i.variant_id where r.hidden_reason is null) x group by x.id`)).map(({ id, ...n }) => [id, n]))
    return {
      ...s, ...more, ...await offersFor(db), link: await shopLink(db, s.handle), takingOrders: s.status === 'live' && !licenceOver,
      kindName: k.name, food: k.food, advancePercent, cancelHours, cancelRule: cancelRule(cancelHours),
      // A day that was set by hand, such as a holiday: the page says if the shop is open now.
      dayNow: await one(db, `select closed, to_char(opens, 'HH24:MI') "opens", to_char(closes, 'HH24:MI') "closes" from store_days where store_id = current_shop() and day = $1`, [today()]),
      handover: k.handover, questions: k.questions, detailNames: Object.fromEntries(k.details.map(d => [d.key, d.name])),
      items: (await itemRows(db)).map(({ live: _live, steps: _steps, freshDays: _fresh, ...i }) => ({ ...i, sizes: i.sizes.map(({ points: _points, ...size }) => size), stars: stars.get(i.id) })),
      answers: await many(db, `select question, answer from store_answers where answer is not null and topic not like 'own\\_%' order by topic`),
      stars: await one(db, 'select count(*) "count", round(avg(stars), 1)::float8 "average" from reviews where hidden_reason is null'),
      reviews: await many(db, `select r.stars, r.words, r.reply, r.at, split_part(c.name, ' ', 1) "by",
        array(select distinct v.offering_id from order_items i join offering_variants v on v.id = i.variant_id where i.order_id = o.id) "items" from reviews r join orders o on o.id = r.order_id join customers c on c.id = o.customer_id where r.hidden_reason is null and r.words <> '' order by r.at desc limit 20`),
    }
  }, true)
}

/** What a shared link shows, and the first data. `movedTo`: the shop has a new name. */
export async function shopHead(handle: string, itemId?: string): Promise<Head | { movedTo: string }> {
  const shop = await shopPage(handle)
  if ('movedTo' in shop) return { movedTo: shop.movedTo! }
  const item = itemId ? shop.items.find((i: { id: string }) => i.id === itemId) : undefined, photo = item?.photos[0] ?? (shop.cover || shop.logo)
  return {
    title: item ? `${item.title}, ${shop.name}` : shop.name, about: item?.about || shop.about || `${shop.kindName}${shop.city ? ` in ${shop.city}` : ''}`,
    picture: photo ? `${settings.buyerSite}/api/photos/${photo}` : undefined, address: `${shop.link}${item ? `/item/${item.id}` : ''}`, first: shop,
  }
}

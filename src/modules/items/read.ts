// One way to read items, for the seller, the shop page and an order.
import { type Db, many } from '../../core/db.ts'

export type Pick = { name: string; extraPaise: number }
/** Something the buyer picks, such as "With or without egg". */
export type Choice = { key: string; name: string; must: boolean; picks: Pick[] }
export type Size = { id: string; label: string; pricePaise: number; points: number; stock: number | null }
export type Item = {
  id: string; title: string; about: string; live: boolean; fromPaise: number | null; foodMark: 'veg' | 'egg' | 'nonveg' | null; allergens: string[] | null
  details: Record<string, string>; choices: Choice[]; noticeHours: number | null; advancePercent: number | null; courierPaise: number | null
  takesWords: boolean; designFirst: boolean; steps: string[]; freshDays: number; photos: string[]; sizes: Size[]
}

/** `hidden`: also the ones buyers do not see. `ids`: only these. */
export const itemRows = (db: Db, { hidden = false, ids = null as string[] | null } = {}): Promise<Item[]> => many<Item>(db, `
  select o.id, o.title, o.about, o.is_live "live", o.from_paise "fromPaise", o.food_mark "foodMark",
  o.allergens, o.details, o.choices, o.notice_hours "noticeHours", o.advance_percent "advancePercent",
    o.courier_paise "courierPaise", o.takes_words "takesWords", o.design_first "designFirst", o.steps, o.fresh_days "freshDays", o.photos,
    coalesce((select jsonb_agg(jsonb_build_object('id', v.id, 'label', v.label, 'pricePaise', v.price_paise, 'points', v.points, 'stock', v.stock) order by v.sort_order, v.price_paise) from offering_variants v where v.offering_id = o.id and v.gone_at is null),
    '[]') sizes
  from offerings o where o.store_id = current_shop() and o.gone_at is null and (o.is_live or $1) and ($2::uuid[] is null or o.id = any($2)) order by o.sort_order, o.created_at`, [hidden, ids])

// From a draft to an open shop: what is missing, and "please open my shop". Our desk answers (src/modules/desk).
import { type Db, inShop, one } from '../../core/db.ts'
import { AppError } from '../../core/errors.ts'
import { today } from '../../core/time.ts'
import type { Member } from '../../http/route.ts'
import { kindOfShop } from '../../rules/kinds.ts'

/** In the order of the first-day screens. The page has the words for each. */
export type Missing = 'item' | 'money' | 'address' | 'about' | 'fssai'
export async function missing(db: Db): Promise<Missing[]> {
  const s = (await one(db, `select kind, whatsapp is not null and city is not null about, coalesce(fssai_ends_on >= $1, false) fssai, has_address() address, exists (select from offerings where is_live and gone_at is null) item, exists (select from money_ways where is_on) money from stores where id = current_shop()`, [today()]))!
  const k = kindOfShop(s.kind)
  const there = { item: s.item, money: s.money, address: s.address || !k.handover.includes('pickup'), about: s.about, fssai: s.fssai || !k.food }
  return (Object.keys(there) as Missing[]).filter(what => !there[what])
}

export const askToOpen = (me: Member) => inShop(me.storeId, async db => {
  const { status } = (await one<{ status: string }>(db, 'select status from stores where id = current_shop() for update'))!
  if (status !== 'draft') throw new AppError('ALREADY_LIVE')
  const left = await missing(db)
  if (left.length) throw new AppError('NOT_READY', { missing: left })
  await db.query(`insert into shop_checks (store_id, asked_by) values (current_shop(), $1) on conflict (store_id) where status = 'waiting' do nothing`, [me.userId])
  return { check: 'waiting' }
})

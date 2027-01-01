// From a draft to an open shop: what is missing, "please open my shop", and the answer from the desk.
import { type Db, did, inShop, one } from '../../core/db.ts'
import { AppError } from '../../core/errors.ts'
import { type Body, oneOf, text } from '../../core/input.ts'
import type { Member } from '../../http/route.ts'
import { kindOfShop } from '../../rules/kinds.ts'
import { tell } from '../news/index.ts'

/** In the order of the first-day screens. The page has the words for each. */
export type Missing = 'item' | 'money' | 'address' | 'whatsapp' | 'fssai'
export async function missing(db: Db): Promise<Missing[]> {
  const s = (await one(db, `select kind, whatsapp, fssai, has_address() address, exists (select from offerings where is_live and gone_at is null) item, exists (select from money_ways where is_on) money from stores where id = current_shop()`))!
  const k = kindOfShop(s.kind)
  const there = { item: s.item, money: s.money, address: s.address || !k.handover.includes('pickup'), whatsapp: s.whatsapp, fssai: s.fssai || !k.food }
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

/** The desk says yes or no, stops a shop, or lets it go on. Every time with a reason, and written down for ever. */
export const decideShop = (deskId: string, storeId: string, b: Body) => inShop(storeId, async db => {
  const what = oneOf(b.what, 'what', ['yes', 'no', 'stop', 'go_on']), reason = text(b.reason, 'reason', 500)
  const s = await one<{ status: string }>(db, 'select status from stores where id = current_shop() for update')
  if (!s) throw new AppError('NOT_FOUND')
  if (what === 'yes' || what === 'no') {
    const check = await one<{ id: string }>(db, `update shop_checks set status = $1, reason = $2, decided_by = $3, decided_at = now() where status = 'waiting' returning id`, [what, reason, deskId])
    if (!check) throw new AppError('NOTHING_TO_DECIDE')
    if (what === 'yes') await db.query(`update stores set status = 'live', approved_at = now(), approved_by = $1, fssai_checked_at = case when fssai is not null then now() end where id = current_shop()`, [deskId])
    await tell(db, 'owner', what === 'yes' ? 'shop_open' : 'shop_not_open', { about: check.id })
  } else if (!await did(db, `update stores set status = $1 where id = current_shop() and status = any($2)`, what === 'stop' ? ['suspended', ['live', 'paused']] : ['paused', ['suspended']])) throw new AppError('NOTHING_TO_DECIDE')
  await db.query('insert into audit_log (store_id, who, action, reason) values (current_shop(), $1, $2, $3)', [deskId, `shop.${what}`, reason])
  return { ok: true }
})

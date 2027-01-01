// "Delete my data", over all shops. A fresh code first, then one shop after the other, and the sign-in last.
import { inShop, many, one, pool } from '../../core/db.ts'
import { AppError } from '../../core/errors.ts'
import { type Call, type Person, signedIn } from '../../http/route.ts'
import { checkCode, sendCode } from '../people/index.ts'

/** Orders that still run, and money that is not where it belongs. Nothing is deleted before they are over. */
export const waitsFor = (me: Person) => many<{ store_id: string; order_id: string; ref: string; shop: string; why: string }>(pool, 'select * from still_open($1)', [me.id])
const ready = async (me: Person) => { if ((await waitsFor(me)).length) throw new AppError('ORDER_STILL_OPEN') }

export async function askCode(me: Person, c: Call) {
  await ready(me)
  return { sentTo: me.phone.slice(-4), ask: await sendCode(me.phone, 'delete', c.ip, 'buyer') }
}
/**
 * Every shop is one step of its own, all of it or nothing. Should it stop in the middle, the person is still signed in and can do it again:
 * what is gone has no number any more, so only the rest is found. An order that arrives meanwhile waits for this step and then belongs to a new buyer.
 */
export async function deleteMe(me: Person, c: Call) {
  await ready(me)
  await checkCode(me.phone, 'delete', c.body, c.ip)
  let shop: { store_id: string } | undefined
  do {
    while ((shop = await one(pool, 'select store_id from shops_of_buyer($1) limit 1', [me.id]))) await inShop(shop.store_id, db => db.query('select forget_in_shop($1)', [me.id]))
  } while (!(await one<{ done: boolean }>(pool, 'select forget_person($1) done', [me.id]))!.done)
  return signedIn(null, { ok: true })
}

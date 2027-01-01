// Two open shops and the people in them, made through the app's own addresses. Every test starts from here.
import { randomUUID } from 'node:crypto'
import { addDays, today, weekday } from '../src/core/time.ts'
import type { App, Visitor } from './app.ts'

export const OWNER = '+919000000001', HELPER = '+919000000002', OTHER = '+919000000003', BUYER = '+919800000001'
/** A day far enough away, so the hour of the day a test runs at does not matter. */
export const soon = (days = 5) => { let d = addDays(today(), days); while (weekday(d) === 0) d = addDays(d, 1); return d }

export async function openShop(app: App, phone: string, handle: string, kind: 'bakery' | 'gifts') {
  const seller = await app.visitor('seller').signIn(phone)
  await seller.post('/api/shops', { kind, handle, name: kind === 'bakery' ? 'Crumb Studio' : 'Gift Corner' })
  const at = `/api/shops/${handle}`
  await seller.put(`${at}/settings`, {
    whatsapp: phone, city: 'Hyderabad', upi: 'crumb@okaxis', address: { text: '12 Lake Road, Hyderabad', note: 'Blue gate' },
    ...(kind === 'bakery' ? { fssai: '12345678901234', fssaiEndsOn: addDays(today(), 300) } : {}),
  })
  const cake = await seller.post(`${at}/items`, kind === 'bakery'
    ? { title: 'Chocolate cake', live: true, takesWords: true, foodMark: 'egg', sizes: [{ label: '1 kg', pricePaise: 120_000, points: 2 }, { label: 'Ready box', pricePaise: 30_000, stock: 3 }],
        choices: [{ name: 'With or without egg', picks: [{ name: 'With egg' }, { name: 'Without egg', extraPaise: 10_000 }] }] }
    : { title: 'Name mug', live: true, courierPaise: 8_000, sizes: [{ pricePaise: 50_000 }] })
  await seller.post(`${at}/open`)
  await app.owner(`update stores set status = 'live', approved_at = now() where handle = $1`, [handle])
  await app.owner(`update shop_checks set status = 'yes', decided_at = now() where status = 'waiting' and store_id = (select id from stores where handle = $1)`, [handle])
  return { seller, at, handle, item: cake, size: cake.sizes[0].id as string, box: cake.sizes[1]?.id as string }
}
export type Shop = Awaited<ReturnType<typeof openShop>>

/** What a buyer sends from the bag. */
export const bag = (shop: Shop, more: Record<string, unknown> = {}) => ({
  screenKey: randomUUID(), name: 'Riya Sharma', phone: BUYER, handover: 'pickup', day: soon(), hour: '16:00',
  items: [{ sizeId: shop.size, answers: { choice_1: 'With egg', words: 'Happy birthday Asha' } }], ...more,
})
export async function order(buyer: Visitor, shop: Shop, more: Record<string, unknown> = {}) {
  const { link } = await buyer.post(`/api/shop/${shop.handle}/orders`, bag(shop, more))
  return `/api${new URL(link).pathname}`
}
/** Pays by UPI, and the owner finds it in the bank app. */
export async function paid(buyer: Visitor, shop: Shop, at: string) {
  const bill = await buyer.post(`${at}/bill`)
  await buyer.post(`${at}/paid`, { ref: String(Math.floor(Math.random() * 1e12)).padStart(12, '0') })
  await shop.seller.post(`${shop.at}/payments/${bill.id}/answer`, { there: true })
}
export const idOf = async (app: App, at: string) => (await app.owner('select about_id id from links where token_hash = encode(sha256(convert_to($1, $2)), $3)', [at.split('/').at(-1), 'UTF8', 'hex']))[0]!.id as string

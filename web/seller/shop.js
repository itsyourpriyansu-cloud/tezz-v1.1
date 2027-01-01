// The shop we are in, kept for a moment, so a page does not ask for it again and again.
import { get } from '../shared/net.js'

let kept
export const api = c => `/api/shops/${c.params.shop}`
export async function shopOf(c, fresh = false) {
  const name = c.params.shop
  if (!fresh && kept?.name === name && Date.now() - kept.at < 30_000) return kept.shop
  const shop = await get(`/api/shops/${name}/settings`)
  kept = { name, at: Date.now(), shop }
  return shop
}
export const keep = (name, shop) => { kept = { name, at: Date.now(), shop }; return shop }
/** One-hour windows while the shop is open. */
export const hoursOf = s => Array.from({ length: 24 }, (_, h) => `${String(h).padStart(2, '0')}${s.opens.slice(2)}`).filter(h => h >= s.opens && h < s.closes)
/** "1,200.50" and "₹1200" are the same money. Nothing else is guessed. */
export const toPaise = v => { const n = Number(String(v ?? '').replace(/[₹,\s]/g, '')); return v && Number.isFinite(n) ? Math.round(n * 100) : undefined }
export const inRupees = paise => paise === null || paise === undefined ? '' : String(paise / 100)

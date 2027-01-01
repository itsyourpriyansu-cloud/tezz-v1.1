// The shop we are in, kept for a moment, so a page does not ask for it again and again.
import { html } from '../shared/html.js'
import { get } from '../shared/net.js'
import { clockHour } from '../shared/words.js'

let kept
export const api = c => `/api/shops/${c.params.shop}`
export async function shopOf(c, fresh = false) {
  const name = c.params.shop
  if (!fresh && kept?.name === name && Date.now() - kept.at < 30_000) return kept.shop
  const shop = await get(`/api/shops/${name}/settings`)
  kept = { name, at: Date.now(), shop }
  return shop
}
/** Words for the next page. They never stand in an address, because addresses are kept in lists. */
export const carry = (key, words) => { try { sessionStorage.setItem(key, words) } catch { /* a private window */ } }
export const carried = key => { try { const words = sessionStorage.getItem(key) ?? ''; sessionStorage.removeItem(key); return words } catch { return '' } }
/** The helper of this shop, when the shop was read before. The bar is drawn without waiting for it. */
export const helperOf = name => kept?.name === name ? kept.shop.helper : undefined
export const nameOf = name => kept?.name === name ? kept.shop.name : undefined
export const keep = (name, shop) => { kept = { name, at: Date.now(), shop }; return shop }
/** What stands under a day in the calendar, and the line that explains it. */
export const busy = r => !r ? {} : {
  words: !r.holds ? 'shut' : [r.used ? `${r.used}/${r.holds}` : '', (r.due.length ?? r.due) ? '•' : ''].join(' ').trim(),
  label: [r.closed || !r.holds ? 'closed' : `${r.used} of ${r.holds} used`, (r.due.length ?? r.due) ? `${r.due.length ?? r.due} to hand over` : ''].filter(Boolean).join(', '),
}
export const BUSY = html`<p class="small soft">2/8 means two of eight are taken. A dot means somebody gets an order on that day.</p>`
/** The other site, where the buyers are. */
export const buyerSite = () => location.origin.replace('//seller.', '//').replace('//localhost', '//buyer.localhost')
/** One-hour windows while the shop is open on that day. `row`: what was set by hand for it. The server counts in the same way. */
export function hoursOf(s, on, row) {
  const at = h => h.slice(0, 2) * 60 + +h.slice(3), [opens, closes] = row?.opens ? [row.opens, row.closes] : s.otherHours[new Date(on).getUTCDay()] ?? [s.opens, s.closes], out = []
  for (let m = at(opens); m < at(closes);) {
    const late = s.breakFrom && m >= at(s.breakFrom) && m < at(s.breakUntil)
    if (!late) out.push(`${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`)
    m = late ? at(s.breakUntil) : s.breakFrom && m < at(s.breakFrom) ? Math.min(m + 60, at(s.breakFrom)) : m + 60
  }
  return out
}
/** "1,200.50" and "₹1200" are the same money. Nothing else is guessed. */
export const toPaise = v => { const n = Number(String(v ?? '').replace(/[₹,\s]/g, '')); return v && Number.isFinite(n) ? Math.round(n * 100) : undefined }
export const inRupees = paise => paise === null || paise === undefined ? '' : String(paise / 100)
const WEEK = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday']
/** "Monday closed, 10 AM to 7 PM" */
export const hoursWords = s => `${s.closedWeekdays.length ? `${s.closedWeekdays.map(d => s.closedWeekdays.length > 2 ? WEEK[d].slice(0, 3) : WEEK[d]).join(' and ')} closed` : 'Open every day'}, ${clockHour(s.opens)} to ${clockHour(s.closes)}`
/** "Thursday 7 January" */
export const longDay = d => new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Kolkata', weekday: 'long', day: 'numeric', month: 'long' }).format(d ?? new Date()).replace(',', '')

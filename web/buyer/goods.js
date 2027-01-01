// What a shop sells, as the buyer sees it: the photo, when it is ready, what it costs, and its card.
import { html, icon } from '../shared/html.js'
import { whatOf } from '../shared/offer.js'
import { clockHour, count, rupees, today } from '../shared/words.js'
import { heart } from './hearts.js'
import { mark, noPhoto } from './rows.js'
import { at } from './store.js'

export const photo = (id, small) => `/api/photos/${id}${small ? '?small' : ''}`
/** The place of a photo. Without one it is a soft colour, always the same for the same thing. */
export const place = (id, name, { small = true, alt = '', more = '' } = {}) => id ? html`<img class="photo ${more}" src="${photo(id, small)}" alt="${alt}" width="300" height="300" loading="lazy">`
  : noPhoto(name, more)
export { mark }

const noticeOf = (shop, i) => Math.max(1, i.noticeHours ?? shop.noticeHours), long = h => h < 24 ? count(h, 'hour') : count(Math.ceil(h / 24), 'day')
/** `sizes`: all of them, or the one that is chosen. A ready box does not make the large cake ready. */
export const ready = (shop, i, sizes = i.sizes) => sizes.length && sizes.every(s => s.stock === 0) ? ['', 'Sold out'] : sizes.some(s => s.stock > 0) ? ['money', 'Ready now']
  : !sizes.length ? ['needs', 'Ask for a price'] : ['money', `Ready in ${long(noticeOf(shop, i))}`]
/** "2 to 5 days", over everything this shop makes to order. */
export function readyIn(shop) {
  const all = shop.items.filter(i => i.sizes.length).map(i => noticeOf(shop, i)), from = Math.min(...all), to = Math.max(...all)
  if (!all.length) return ''
  return long(from) === long(to) ? long(to) : from < 24 ? `${long(from)} to ${long(to)}` : `${Math.ceil(from / 24)} to ${long(to)}`
}
/** The offer that every buyer of this thing gets by itself. One with a smallest order is only said, because the bag decides. */
export const offerOn = (shop, i) => shop.takingOrders && shop.offers.find(o => o.kind === 'percent' && !o.leastPaise && (!o.items?.length || o.items.includes(i.id)))
/** The same rounding as src/rules/offers.ts. */
export const after = (offer, paise) => offer ? paise - Math.min(Math.ceil(paise * offer.value / 10_000) * 100, Math.max(0, paise - 100)) : paise

const weekdayOf = day => new Date(`${day}T12:00:00Z`).getUTCDay()
/** When the shop opens and closes on a day. */
export const hoursOn = (s, day) => day === today() && s.dayNow?.opens ? [s.dayNow.opens, s.dayNow.closes] : s.otherHours?.[weekdayOf(day)] ?? [s.opens, s.closes]
/** Is it open now, in the time of India. */
export function openNow(s) {
  const now = new Date(Date.now() + 19_800_000).toISOString(), clock = now.slice(11, 16), weekday = weekdayOf(today()), [opens, closes] = hoursOn(s, today())
  if (!s.takingOrders) return ['', 'On a break']
  if (s.dayNow?.closed || s.closedWeekdays.includes(weekday)) return ['', 'Closed today']
  if (clock < opens) return ['', `Opens at ${clockHour(opens)}`]
  if (clock >= closes) return ['', 'Closed now']
  if (s.breakFrom && clock >= s.breakFrom && clock < s.breakUntil) return ['', `Open again at ${clockHour(s.breakUntil)}`]
  return ['money', `Open until ${clockHour(closes)}`]
}

export function card(shop, i) {
  const [kind, words] = ready(shop, i), out = words === 'Sold out', offer = i.sizes.length && !out ? offerOn(shop, i) : undefined,
    paise = i.sizes.length ? Math.min(...i.sizes.map(s => s.pricePaise)) : i.fromPaise
  const from = paise && i.sizes.length !== 1, over = offer ? `${from ? 'From, was' : 'was'} ${rupees(paise)}` : from && 'From'
  return html`<li data-key="${i.id}"><a class="good" href="${at(shop, i.sizes.length ? `/item/${i.id}` : `/ask?item=${i.id}`)}">
    ${place(i.photos[0], i.title)}${offer && html`<span class="off-now">${whatOf(offer)}</span>`}
    <span class="what"><b>${mark(i.foodMark)} ${i.title}</b><span class="dot ${kind}">${words}</span></span>
    <span class="cost ${out ? 'soft' : ''}"><span class="grow">${over && html`<small class="${offer ? 'was' : ''}">${over}</small>`}<b class="number">${paise ? rupees(after(offer, paise)) : 'On request'}</b></span>
      <span class="round ${out ? '' : 'pale'}">${icon(out ? 'bell' : i.sizes.length ? 'bag' : 'chat-text')}</span></span></a>${heart(i)}</li>`
}

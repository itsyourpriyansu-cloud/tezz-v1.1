// What the bag and the order page both need: saving the bag, free days, and the price with the offer that counts.
import { get, post } from '../shared/net.js'
import { addDays, hours, today } from '../shared/words.js'
import { hoursOn } from './goods.js'
import { me, readBag, saveBag } from './store.js'

/** Everything of a bag that stays on the phone. */
const KEPT = ['handover', 'day', 'hour', 'notes', 'screenKey', 'said', 'code', 'from', 'more']
export function store(shop, more) {
  const bag = { ...readBag(shop), ...more }
  saveBag(shop.handle, { ...Object.fromEntries(KEPT.map(k => [k, bag[k]])), lines: bag.lines.map(({ key, sizeId, title, quantity, answers }) => ({ key, sizeId, title, quantity, answers })) })
}
const AT_ONCE = 42                                           // as many days as the server tells at once
const need = lines => lines.map(l => `${l.sizeId}:${l.quantity}`).join(',')
export const daysFrom = (shop, lines, from, days = AT_ONCE) => get(`/api/shop/${shop.handle}/days?from=${from}&days=${days}&bag=${need(lines)}`)
/** The next weeks. With nothing free in them it looks further, because some things take long. */
export async function nextDays(shop, lines) {
  let from = today(), days = []
  for (let i = 0; i < 3 && !days.some(d => d.free); i++) { days = [...days, ...await daysFrom(shop, lines, from)]; from = addDays(from, AT_ONCE) }
  return days
}
/** What the page sends. `more`: answers for the whole order, such as a gift note. Words are asked later, so a price never waits for them. */
export const itemsOf = (shop, bag, price = false) => bag.lines.map(l => ({ sizeId: l.sizeId, quantity: l.quantity,
  answers: { ...price ? Object.fromEntries(shop.questions.filter(q => q.must && (q.key !== 'words' || l.item.takesWords)).map(q => [q.key, '-'])) : {},
    ...Object.fromEntries(Object.entries(bag.more ?? {}).filter(([, v]) => v)), ...l.answers } }))
export const askPrice = (shop, bag, code = bag.code) => post(`/api/shop/${shop.handle}/price`, { items: itemsOf(shop, bag, true), handover: bag.handover ?? shop.handover[0], code, phone: me().phone })
/** Only a shop that has an offer is asked, and the code stays with the bag. */
export const priceFor = async (shop, bag) => bag.lines.length && (shop.offers.length || shop.codes || bag.code) ? askPrice(shop, bag).catch(() => undefined) : undefined
/** "4 to 5 PM" */
export function slot(shop, day, hour) {
  const end = `${String(Number(hour.slice(0, 2)) + 1).padStart(2, '0')}${hour.slice(2)}`, [, closes] = hoursOn(shop, day), at = h => `${day}T${h}:00+05:30`
  return hours(at(hour), at(end > closes ? closes : end))
}
export const sentPaise = bag => bag.handover === 'courier' ? Math.max(0, ...bag.lines.map(l => l.item.courierPaise ?? 0)) : 0
/** Things that can go along without a question: one size, nothing to choose, and not slower than what is there. */
export function goesWell(shop, items) {
  const notice = Math.max(0, ...items.map(i => i.noticeHours ?? shop.noticeHours)), there = new Set(items.map(i => i.id))
  return shop.items.filter(i => !there.has(i.id) && i.sizes.length === 1 && i.sizes[0].stock !== 0 && !i.choices.some(c => c.must)
    && (i.sizes[0].stock > 0 || (i.noticeHours ?? shop.noticeHours) <= notice)).slice(0, 2)
}
/** Puts a thing in. The same thing once more is one line with a higher number. */
export function putIn(shop, item, size, answers = {}) {
  const bag = readBag(shop), same = bag.lines.find(l => l.sizeId === size.id && item.choices.every(c => l.answers[c.key] === answers[c.key]))
  const lines = same ? bag.lines : [...bag.lines, { key: crypto.randomUUID(), sizeId: size.id, title: item.title, quantity: 1, answers }]
  store(shop, { lines, screenKey: undefined })
}

// What several pages of the desk show: the five places, a title, how old something is, and the lines that are stuck.
import { html, icon } from '../shared/html.js'
import { sign } from '../shared/pieces.js'
import { count, rupees } from '../shared/words.js'
import { rowOf, titled } from '../buyer/rows.js'
import { myName } from './ask.js'

export const PLACES = [['', 'Desk'], ['shops', 'Shops'], ['numbers', 'Numbers'], ['system', 'System'], ['log', 'Log']]
const links = at => PLACES.map(([to, words]) => html`<a href="/${to}" ${to === at ? html`aria-current="page"` : ''}>${words}</a>`)
/** The bar on top of a wide screen. On a phone the same five places stand under the title. */
export const bar = at => html`<nav class="nav deep" aria-label="Main"><a class="whose" href="/">${icon('storefront')}<b>TheZeroApp</b></a>
  <div class="bar">${links(at)}</div><a class="me" href="/more">${myName() ?? 'You'}</a></nav>`
export const head = (title, at) => html`${titled(title)}<nav class="switcher places" aria-label="Main">${links(at)}</nav>`

/** "3 h", "2 days": how long something has waited. */
export function age(since) {
  const minutes = Math.max(0, Math.floor((Date.now() - new Date(since)) / 60_000)), hours = Math.floor(minutes / 60)
  return minutes < 60 ? `${minutes} min` : hours < 24 ? `${hours} h` : count(Math.floor(hours / 24), 'day')
}
/** What is stuck, the worst first: [title, what about it, what we can do]. */
export const STUCK = {
  hurt: ['Somebody may be in danger', () => 'the shop has not answered', 'Call the shop now. You read only the one message it is about.'],
  danger: ['Ill after eating', () => 'the shop has not answered', 'Call the shop now. You read only the one message it is about.'],
  refund_failed: ['A refund failed', () => 'look at it, then try again', 'The bank refused it. The same amount can go the same way again, and to nobody else.'],
  refund_by_hand: ['A refund waits', x => `the shop has to send ${rupees(x.paise)}`, 'Only the seller can send it. Call them and ask.'],
  payment_unchecked: ['A buyer says paid', () => 'the seller is silent', 'Only the seller can see the money on their phone. Call them and ask.'],
  complaint: ['A complaint', () => 'the seller has not answered it', 'Look at the order, and then call the seller.'],
  order_late: ['An order is late', () => 'its day is over', 'The seller may only have forgotten to tap "Handed over". Call them and ask.'],
  no_answer: ['Buyers wait', x => `${count(x.n, 'buyer')} without an answer`, 'The seller sees them on their Today page too. Call them when it is many.'],
  job: ['Work does not move', x => `${x.place.replaceAll('_', ' ')}, ${count(x.n, 'time')}`, 'This is ours. Look at the system, and at the worker first.'],
}
const ORDER = Object.keys(STUCK)
export const isDanger = x => x.kind === 'hurt' || x.kind === 'danger'
export const keyOf = x => x.id ?? [x.kind, x.shopId, x.place].filter(Boolean).join('-')
export const worstFirst = rows => rows.toSorted((a, b) => ORDER.indexOf(a.kind) - ORDER.indexOf(b.kind) || new Date(a.since) - new Date(b.since))
export const stuckRow = (x, { shop = true } = {}) => rowOf(sign('stop', 'warning-circle-fill'), STUCK[x.kind][0], `${[shop && x.shop, x.ref].filter(Boolean).join(', ')}${shop || x.ref ? ' · ' : ''}${STUCK[x.kind][1](x)}`,
  { to: `/stuck?open=${keyOf(x)}`, end: html`<span class="soft small age">${age(x.since)}</span>` })

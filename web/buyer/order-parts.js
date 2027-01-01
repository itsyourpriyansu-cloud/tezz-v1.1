// The cards that stand on the page of an order in most of its states.
import { html, icon } from '../shared/html.js'
import { sign } from '../shared/pieces.js'
import { clockHour, day, hour, hours, rupees, when } from '../shared/words.js'
import { place } from './goods.js'
import { line, minus } from './parts.js'

export const api = c => `/api/o/${c.params.link}`
/** The words that are written on the thing, or nothing when nobody wanted any. */
export function wordsOf(o, s) {
  const q = s?.questions.find(x => x.key === 'words')
  return q ? o.items.map(i => i.answers[q.name]).filter(w => w && w !== q.none) : []
}
/** What was chosen and said, without the words on it where those already stand large. */
export const answersOf = (o, s, words = true) => { const q = s?.questions.find(x => x.key === 'words')?.name; return o.items.flatMap(i => Object.entries(i.answers)).filter(([k]) => words || k !== q) }
export const getsIt = (o, s) => o.handover === 'courier' ? 'By courier' : `${o.handover === 'pickup' ? 'Collect' : 'Your driver collects'}${s?.area ?? s?.city ? ` in ${s.area ?? s.city}` : ' at the shop'}`
export const shopHours = s => s && `${clockHour(s.opens)} to ${clockHour(s.closes)}`
/** When something happened, from the story of the order. */
export const wentTo = (o, state) => o.story?.findLast(x => x.kind === 'state' && x.data?.to === state)?.at

/** One answer out of two, large enough to hit without looking twice. */
export const answer = (kind, sign_, words, what, id) => html`<button type="button" class="answer ${kind}" data-do="${what}" data-id="${id}">${icon(sign_)}<b>${words}</b></button>`
/** A row that leads somewhere. Its last word is where to. */
export const row = (kind, sign_, title, words, to) => { const inside = html`${sign(kind, sign_)}<span class="grow"><b>${title}</b>${words && html`<small>${words}</small>`}</span>${icon('caret-right')}`
  return to.startsWith('/') ? html`<a class="line" href="${to}">${inside}</a>` : html`<button type="button" class="line" data-do="${to}">${inside}</button>` }
export { path } from './rows.js'

const things = o => html`<ul class="stack">${o.items.map(i => html`<li class="row">${place(i.photo, i.title, { more: 'small' })}<div class="grow"><b>${i.quantity > 1 && `${i.quantity} × `}${i.title}</b><small class="block">Order ${o.ref}</small></div></li>`)}</ul>`
/** What is being paid, in short. */
export const amount = (o, paise) => html`<section class="card"><ul class="stack">${o.items.map(i => html`<li class="row">${place(i.photo, i.title, { more: 'small' })}<div class="grow"><b>${i.quantity > 1 && `${i.quantity} × `}${i.title}</b><small class="block">${when(o)}</small></div></li>`)}</ul><dl class="sum">${line('Amount', rupees(paise), 'total')}</dl></section>`
export const money = (o, c, words) => {
  const m = o.money, paid = m.paidPaise + m.cashPaise, live = ['confirmed', 'in_progress', 'ready', 'handed_over'].includes(o.state)
  return html`<dl class="sum">${m.savedPaise > 0 && minus(m.offer, m.savedPaise)}${m.courierPaise > 0 && line('With courier', rupees(m.courierPaise), 'small')}${line('Total', rupees(m.totalPaise), 'small')}
    ${live && !m.leftPaise && words ? line('Paid', rupees(paid), 'total paid') : paid > 0 && line('Paid', rupees(paid), 'small paid')}${live && (m.leftPaise || !words) ? line('Left to pay', rupees(m.leftPaise), m.leftPaise ? 'total owed' : 'total paid') : ''}</dl>${words && html`<p class="small soft">${words}</p>`}`
}
export function yours(c, s) {
  const o = c.data.order, said = answersOf(o, s)
  return html`<section class="card"><h2>Your order</h2>${things(o)}${(said.length > 0 || o.notes) && html`<dl class="sum small">${said.map(([k, v]) => line(k.replace(/\?$/, ''), v))}${o.notes && line('Your note', o.notes)}</dl>`}<hr>${money(o, c)}
    ${o.can.pay && o.state !== 'ready' && o.money.leftPaise > 0 && html`<button type="button" class="plain small" data-do="bill">Pay the rest now</button>`}</section>`
}
/** Where to go. Before the first payment nobody gets the address, and a parcel goes to them. */
export function where(c, s, soon) {
  const o = c.data.order
  if (o.handover === 'courier') return o.shipTo && html`<section class="card"><h2>Where it goes</h2><p>${o.shipTo.name}, ${o.shipTo.address}, ${o.shipTo.city} ${o.shipTo.pincode}</p></section>`
  return o.address && html`<section class="card"><h2>Where to go</h2><p>${[o.shop.name, o.address.address].join(', ')}</p>${o.address.note && html`<p class="small soft">${o.address.note}</p>`}
    ${soon && html`<dl class="sum small">${line('Your hour', when(o))}${s && line('Shop is open', shopHours(s))}</dl>`}
    <div class="both">${html`<button type="button" class="quiet" data-do="copyPlace">Copy</button>`}${o.address.map && html`<a class="quiet" href="${o.address.map}" target="_blank" rel="noopener">Open map</a>`}</div></section>`
}
export const driverRow = o => o.handover !== 'courier' && o.address && html`<section class="card list">${row('tap', 'car', 'Share with my driver', 'Address, map, hour and code. Not your name or price', 'driver')}</section>`
/** What can be done about this order. */
export function help(c, s) {
  const o = c.data.order
  return html`<section class="card list">${row('tap', 'chat-text-fill', `Message ${o.shop.name}`, s && `A person answers, ${shopHours(s)}`, 'chat')}
    ${o.can.change && row('tap', 'pencil-simple-fill', 'Change something', o.handover === 'courier' ? 'Words, or something else' : 'Words, hour or day', 'change')}
    ${o.can.report && row('stop', 'warning-circle-fill', 'Something is wrong', 'Tell the shop within 24 hours', `/o/${c.params.link}/wrong`)}
    ${o.can.cancel && row('stop', 'x-circle-fill', 'Cancel this order', 'Free until work starts', 'cancel')}</section>`
}
export const updates = o => o.updates ? html`<section class="card close-by"><p class="small">You get a WhatsApp message when something changes.</p><button type="button" class="plain small" data-do="noUpdates">Stop the messages</button></section>`
  : html`<button type="button" class="quiet" data-do="askCode">Get news on WhatsApp</button>`

const CHANGED = { words: 'New words', hour: 'Another time', other: 'Your wish' }, ANSWERED = { asked: 'waiting for the shop', yes: 'agreed', no: 'not possible', ended: 'over' }
export const changes = o => o.changes.length > 0 && html`<section class="card"><h2>What you changed</h2><ul class="list small">${o.changes.map(x => html`<li class="line">
  <span class="grow"><b class="block">${CHANGED[x.field]}</b>${x.field === 'hour' ? `${day(x.due)}, ${hour(x.due)}` : x.becomes}</span><span class="soft">${ANSWERED[x.status]}</span></li>`)}</ul></section>`
/** The same hour on another day is said as such. */
export const sameHour = (o, q) => hours(o.due, o.until) === hours(q.due, q.until)

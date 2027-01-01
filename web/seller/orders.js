// All orders, day by day: what is made and what goes out. Search, and the ones that are not paid or over.
import { html, icon, pic } from '../shared/html.js'
import { get } from '../shared/net.js'
import { bones, pill, sign, top } from '../shared/pieces.js'
import { addDays, day, dayKey, hours, rupees, stateColour, today } from '../shared/words.js'
import { madeIcon, outIcon, views } from './calendar.js'
import { addSheet } from './days-do.js'
import { api, shopOf } from './shop.js'

const GROUPS = [['open', 'All'], ['unpaid', 'Not paid'], ['past', 'Ended']], AHEAD = 14
export const STATE = {
  pending_payment: 'Waiting for payment', confirmed: 'Booked', in_progress: 'In work', ready: 'Ready',
  handed_over: 'Handed over', cancelled: 'Cancelled', expired: 'Not paid in time',
}
const NONE = { open: 'No open orders', unpaid: 'Nobody is paying right now', past: 'Nothing has ended yet' }
const shown = c => GROUPS.some(([key]) => key === c.query.get('show')) ? c.query.get('show') : 'open', byDay = c => shown(c) === 'open' && !c.ui.find
/** With the calendar beside it, the list only has to bring what is older or further away. */
const ask = (c, page) => get(`${api(c)}/orders?show=${shown(c)}&page=${page}&find=${encodeURIComponent(c.ui.find ?? '')}${byDay(c) ? `&outside=${addDays(today(), AHEAD - 1)}` : ''}`)

const line = (c, signed, title, under, id, end = '') => html`<li data-key="${id}"><a class="line" href="/${c.params.shop}/orders/${id}">${signed}<span class="grow"><b class="clip">${title}</b><small class="clip">${under}</small></span>${end}${icon('caret-right')}</a></li>`
const goes = o => `${o.handover === 'courier' ? 'By courier' : `To collect, ${hours(o.due, o.until)}`}${o.state === 'pending_payment' ? ' · payment not checked' : o.leftPaise > 0 ? ` · ${rupees(o.leftPaise)} to come` : ''}`
const card = (title, rows) => html`<section class="card" data-key="${title}"><h2>${title}</h2><ul class="list">${rows}</ul></section>`
const title = d => d === today() ? `Today, ${day(d, { near: false })}` : day(d)
const ORDER = ['', '', 'second', 'third', 'fourth']
/** One card for each day on which something is made or goes out. */
function days(c) {
  const seen = new Map(), out = []
  for (const d of c.data.plan.days) {
    const make = d.work.filter(w => !w.done).map(w => { const n = (seen.get(w.order) ?? 0) + 1; seen.set(w.order, n); return line(c, sign('needs', madeIcon(c.data.shop)), `${w.item}, ${w.buyer}`, `To make${n > 1 ? `, ${ORDER[n] ?? 'next'} step` : ''}`, w.order, w.day < today() && pill('stop', 'Late')) })
    const due = d.due.map(o => line(c, sign('buyer', outIcon(o)), `${o.item}, ${o.buyer}`, goes(o), o.id))
    if (make.length || due.length) out.push(card(title(d.day), [...make, ...due]))
  }
  const rest = groups(c, c.data.orders), early = rest.filter(r => r.day < today()), late = rest.filter(r => r.day >= today())
  return [...early.map(r => r.card), ...out, ...late.map(r => r.card)]
}
function groups(c, orders) {
  const by = new Map(), open = shown(c) === 'open'
  for (const o of orders) by.set(dayKey(o.due), [...by.get(dayKey(o.due)) ?? [], o])
  return [...by].map(([d, list]) => ({ day: d, card: card(title(d), list.map(o => line(c, sign(stateColour(o.state), outIcon(o)), `${o.item}, ${o.buyer}`, goes(o), o.id, !(open && o.state === 'confirmed') && pill(stateColour(o.state), STATE[o.state])))) }))
}

export default {
  title: 'Orders',
  async load(c) { c.ui.page = 1; const [shop, list, plan] = await Promise.all([shopOf(c), ask(c, 1), byDay(c) ? get(`${api(c)}/plan?days=${AHEAD}`) : undefined]); return { shop, ...list, plan } },
  wait: () => html`<div class="page full">${bones(24, 48, 48, 300)}</div>`,
  view(c) {
    const show = shown(c), shop = c.params.shop, cards = c.data.plan && byDay(c) ? days(c) : groups(c, c.data.orders).map(g => g.card), half = Math.ceil(cards.length * 0.6), find = c.ui.find
    return html`<div class="page full has-foot"><div class="stack tight">${top('Orders', { right: html`<button type="button" class="round blue" data-do="add" aria-label="Add something">${icon('plus')}</button>` })}${views(shop, 'list')}</div>
      <div class="two"><div class="stack"><label class="find">
        <span class="unseen">Find a name, an item or an order number</span><input class="box" type="search" placeholder="Name, item or order number" data-input="find" value="${find}">
          ${find ? html`<button type="button" data-do="clear" aria-label="Empty the search">${icon('x')}</button>` : icon('magnifying-glass')}</label>
        <nav class="wrap" aria-label="Which orders">${GROUPS.map(([key, words]) => html`<a class="chip" href="/${shop}/orders${key === 'open' ? '' : `?show=${key}`}" ${key === show ? html`aria-current="true"` : ''}>${words}</a>`)}</nav>
        ${cards.length ? cards.slice(0, half) : html`<section class="card empty">${pic(find ? 'search' : 'receipt')}<p>${find ? `No order for "${find}".` : `${NONE[show]}.`}</p><p class="small soft">${find ? 'Try the item, or the order number.' : show === 'open' ? 'A new order stands here at once.' : ''}</p>
          ${find && show !== 'past' ? html`<a class="quiet" href="/${shop}/orders?show=past&find=${encodeURIComponent(find)}">Look in ended orders</a>` : ''}</section>`}</div>
      <div class="stack">${cards.slice(half)}${c.data.more && html`<button type="button" class="quiet" data-do="more">Show more</button>`}</div></div></div>`
  },
  ui: c => ({ find: c.query.get('find') ?? '' }),
  do: {
    find(c) { c.ui.find = c.el.value; clearTimeout(c.ui.wait); c.ui.wait = setTimeout(c.reload, 350) },
    clear: async c => { c.ui.find = ''; c.el.parentElement.querySelector('input').value = ''; await c.reload() },
    add: c => addSheet(c, { day: today() }),
    async more(c) { const next = await ask(c, ++c.ui.page); c.data.orders.push(...next.orders); c.data.more = next.more },
  },
}

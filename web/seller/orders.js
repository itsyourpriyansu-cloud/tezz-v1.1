// All orders, in four groups, and the way to one of them.
import { html, icon, pic } from '../shared/html.js'
import { get } from '../shared/net.js'
import { pill, top } from '../shared/pieces.js'
import { rupees, stateColour, when } from '../shared/words.js'
import { api } from './shop.js'

const GROUPS = [['open', 'Open'], ['unpaid', 'Not paid'], ['done', 'Done'], ['ended', 'Ended']]
export const STATE = {
  pending_payment: 'Waiting for payment', confirmed: 'Booked', in_progress: 'In work', ready: 'Ready',
  handed_over: 'Handed over', cancelled: 'Cancelled', expired: 'Not paid in time',
}
const NONE = { open: 'No open orders', unpaid: 'Nobody is paying right now', done: 'Nothing handed over yet', ended: 'Nothing was cancelled' }
const ask = (c, page) => get(`${api(c)}/orders?show=${c.query.get('show') ?? 'open'}&page=${page}&find=${encodeURIComponent(c.ui.find ?? '')}`)

export default {
  title: 'Orders',
  load: c => { c.ui.page = 1; return ask(c, 1) },
  view(c) {
    const show = c.query.get('show') ?? 'open', shop = c.params.shop
    return html`<div class="page has-foot">${top('Orders', { right: html`<a class="round" href="/${shop}/days" aria-label="Calendar">${icon('calendar-blank')}</a>` })}
      <nav class="switcher" aria-label="Which orders">${GROUPS.map(([key, words]) => html`<a href="/${shop}/orders?show=${key}" ${key === show ? html`aria-current="true"` : ''}>${words}</a>`)}</nav>
      <input class="box" type="search" aria-label="Find a name or an order number" placeholder="Name or order number" data-input="find" value="${c.ui.find}">
      ${show === 'open' && html`<a class="quiet" href="/${shop}/prices">${icon('tag')}Prices people asked for</a>`}
      ${c.data.orders.length ? html`<ul class="card list">${c.data.orders.map(o => html`<li data-key="${o.id}"><a class="line" href="/${shop}/orders/${o.id}">
        <span class="grow"><b>${o.item}</b><small>${o.buyer}, ${when(o)}</small>
        ${show === 'open' && o.leftPaise > 0 && html`<small>${rupees(o.leftPaise)} left</small>`}</span>${pill(stateColour(o.state), STATE[o.state])}</a></li>`)}</ul>`
        : html`<div class="empty">${pic('receipt')}<h2>${c.ui.find ? 'Nothing found' : NONE[show]}</h2></div>`}
      ${c.data.more && html`<button type="button" class="quiet" data-do="more">Show more</button>`}</div>`
  },
  do: {
    find(c) { c.ui.find = c.el.value; clearTimeout(c.ui.wait); c.ui.wait = setTimeout(c.reload, 350) },
    async more(c) { const next = await ask(c, ++c.ui.page); c.data.orders.push(...next.orders); c.data.more = next.more },
  },
}

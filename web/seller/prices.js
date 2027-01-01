// Wishes that need a price.
import { html, icon, pic } from '../shared/html.js'
import { get } from '../shared/net.js'
import { letter, pill } from '../shared/pieces.js'
import { day, rupees } from '../shared/words.js'
import { nothing, titled, way } from '../buyer/rows.js'
import { api } from './shop.js'

export const SAYS = { asked: ['needs', 'Name a price'], sent: ['tap', 'Sent'], accepted: ['money', 'An order now'], refused: ['', 'They said no'], ended: ['', 'Over'] }
export const stateOf = q => SAYS[q.status === 'sent' && new Date(q.endsAt) < new Date() ? 'ended' : q.status]
export default {
  title: 'Prices',
  load: c => get(`${api(c)}/prices`),
  view: c => html`<div class="page">${way('Orders', `/${c.params.shop}/orders`, { from: 'Orders' })}${titled('Prices people asked for')}<div class="two"><div class="stack">
    ${c.data.length ? html`<section class="card list">${c.data.map(q => html`<a class="line" data-key="${q.id}" href="/${c.params.shop}/prices/${q.id}">${letter(q.buyer)}<span class="grow"><b>${q.buyer}</b>
      <small class="two-lines">${q.wish}</small><small>${day(q.wantedOn)}${q.totalPaise ? `, ${rupees(q.totalPaise)}` : ''}</small></span>${pill(...stateOf(q))}${icon('caret-right')}</a>`)}</section>`
    : nothing(pic('tag'), 'Nobody asked yet.', { soft: 'Buyers can describe a wish on your shop page. Then you name one price.' })}</div></div></div>`,
}

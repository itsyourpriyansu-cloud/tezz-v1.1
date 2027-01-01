// Wishes that need a price.
import { html, icon, pic } from '../shared/html.js'
import { get } from '../shared/net.js'
import { pill, top } from '../shared/pieces.js'
import { day, rupees } from '../shared/words.js'
import { api } from './shop.js'

export const SAYS = { asked: ['needs', 'Name a price'], sent: ['tap', 'Sent'], accepted: ['money', 'An order now'], refused: ['', 'They said no'], ended: ['', 'Over'] }
export const stateOf = q => SAYS[q.status === 'sent' && new Date(q.endsAt) < new Date() ? 'ended' : q.status]
export default {
  title: 'Prices',
  load: c => get(`${api(c)}/prices`),
  view: c => html`<div class="page has-foot">${top('Prices people asked for', { back: `/${c.params.shop}/orders` })}${c.data.length ? html`<ul class="card list">${c.data.map(q => html`<li>
    <a class="line" href="/${c.params.shop}/prices/${q.id}"><span class="grow"><b>${q.buyer}</b>
    <small>${q.wish}</small><small>For ${day(q.wantedOn)}${q.totalPaise ? `, ${rupees(q.totalPaise)}` : ''}</small></span>${pill(...stateOf(q))}${icon('caret-right')}</a></li>`)}</ul>`
    : html`<div class="empty">${pic('tag')}<h2>Nobody asked yet</h2><p class="soft">Buyers can describe a wish on your shop page. Then you name one price.</p></div>`}</div>`,
}

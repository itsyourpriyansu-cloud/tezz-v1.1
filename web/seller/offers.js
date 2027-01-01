// The offers of this shop: what is on, what comes, and what an old one brought.
import { html, pic } from '../shared/html.js'
import { get } from '../shared/net.js'
import { sign } from '../shared/pieces.js'
import { count, day, rupees } from '../shared/words.js'
import { nothing, rowOf, titled, told, way } from '../buyer/rows.js'
import { nameOf } from './offer-ticket.js'
import { api, shopOf } from './shop.js'

const MOST = 5
const SIGN = { on: ['needs', 'tag-fill'], planned: ['buyer', 'gift-fill'], over: ['money', 'check-circle-fill'], stopped: ['', 'prohibit-fill'] }
const used = o => o.used ? `used ${count(o.used, 'time')}` : 'nobody used it yet'
const words = o => ({ on: `${o.code ? `With the code ${o.code}` : 'By itself'} · ${used(o)}`, planned: `Starts ${day(o.startsAt)} · ${o.code ? `with the code ${o.code}` : 'by itself'}`,
  stopped: `Stopped · ${used(o)}` })[o.state] ?? (o.used ? `Used ${count(o.used, 'time')}${o.result ? ` · ${rupees(o.result.soldPaise)} in orders` : ''}` : 'Nobody used it')
const group = (c, title, list) => list.length > 0 && html`<section class="card list"><h2>${title}</h2>${list.map(o => rowOf(sign(...SIGN[o.state]), nameOf(o), words(o), { to: `/${c.params.shop}/offers/${o.id}` }))}</section>`

export default {
  title: 'Offers',
  async load(c) { const [d, shop] = await Promise.all([get(`${api(c)}/offers`), shopOf(c)]); return { ...d, owner: shop.role === 'owner' } },
  view(c) {
    const { offers, owner } = c.data, at = `/${c.params.shop}`, of = (...states) => offers.filter(o => states.includes(o.state)), open = of('on', 'planned').length, full = open >= MOST
    return html`<div class="page has-foot">${way('Shop', `${at}/shop`, { from: 'Shop' })}${titled('Offers')}<div class="two"><div class="stack">
        ${!owner && told('tap', 'lock-simple-fill', '', 'You can see them. Only the owner makes or stops an offer.')}
        ${owner && full && told('needs', 'tag-fill', `${open} offers are on`, 'That is the most. Stop one to make a new one')}
        ${group(c, 'On now', of('on'))}${group(c, 'Coming', of('planned'))}${group(c, 'Over', of('over', 'stopped'))}
        ${!offers.length && nothing(pic('tag'), 'No offer yet.', { soft: 'Give 10% off for a festival, or ₹100 off with a code. You can stop it any time.' })}</div>
      <div class="stack">${offers.length > 0 && told('tap', 'info-fill', '', 'A buyer gets one offer for an order. If two fit, the better one counts.')}
        ${owner && html`<div class="foot">${full ? html`<button type="button" class="go" disabled><span><b>Make an offer</b></span></button>` : html`<a class="go" href="${at}/offers/new"><span><b>Make an offer</b></span></a>`}</div>`}</div></div></div>`
  },
}

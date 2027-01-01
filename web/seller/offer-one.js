// One offer: what it gives, what it brought, and a way to change or stop it.
import { tell } from '../shared/app.js'
import { html, icon } from '../shared/html.js'
import { get, No, post } from '../shared/net.js'
import { copy, sign } from '../shared/pieces.js'
import { count, day, hour, rupees } from '../shared/words.js'
import { line, rowOf, titled, told, way } from '../buyer/rows.js'
import { lastDay, nameOf, ticket } from './offer-ticket.js'
import { api, shopOf } from './shop.js'

const when = o => ({ on: `On now, until ${lastDay(o)}`, planned: `Starts ${day(o.startsAt)}, until ${lastDay(o)}`, over: `Over since ${lastDay(o)}`, stopped: o.stoppedAt ? `Stopped ${day(o.stoppedAt).replace(/^(To|Yester)day$/, s => s.toLowerCase())}, ${hour(o.stoppedAt)}` : 'Stopped' })[o.state]
export default {
  title: 'One offer',
  async load(c) {
    const [d, shop] = await Promise.all([get(`${api(c)}/offers`), shopOf(c)]), o = d.offers.find(x => x.id === c.params.id)
    if (!o) throw new No('NOT_FOUND', 'This offer is no longer there.')
    return { o, owner: shop.role === 'owner' }
  },
  view({ data: { o, owner }, params, ui }) {
    const at = `/${params.shop}/offers`, runs = ['on', 'planned'].includes(o.state), all = o.mostTimes && o.used >= o.mostTimes, r = o.result, orders = count(o.used, 'order')
    return html`<div class="page">${way('Offers', at, { from: 'Offers' })}${titled(nameOf(o))}<div class="two"><div class="stack">
        ${ticket(o, `${when(o)}${o.leastPaise ? ` · orders from ${rupees(o.leastPaise)}` : ''}${o.items.length ? ' · on some things' : ''}`, o.state === 'stopped' ? 'needs' : 'buyer')}
        ${all && runs && told('money', 'check-circle-fill', `All ${o.mostTimes} are used`, 'It ended by itself. You can add more under "Change it"')}
        ${ui.stop && runs && html`<section class="card"><h2>Stop this offer?</h2><p>Nobody new can use it.${o.used > 0 && ` The ${orders} ${o.used === 1 ? 'keeps its' : 'keep their'} price.`}</p>
          <button type="button" class="go red" data-do="stop"><span><b>Stop it</b></span></button><button type="button" class="quiet" data-do="leave">Leave it on</button></section>`}
        ${o.used || o.givenBack ? html`<section class="card"><h2>What it brought</h2><dl class="sum">${line('Used', o.mostTimes ? `${o.used} of ${o.mostTimes} times` : count(o.used, 'time'))}
            ${r && html`${line('Orders with it', rupees(r.soldPaise), 'total')}${line('You gave away', rupees(r.savedPaise))}`}${line('Cancelled, and given back', o.givenBack)}</dl></section>`
          : o.state === 'on' && html`<section class="card"><h2>Nobody used it yet</h2><p>${o.code ? 'Put the code in a story, or tell it to people who ask for the price.' : 'It counts by itself in every bag. Tell people about it in a story.'}</p>
            ${o.code && html`<button type="button" class="quiet" data-do="code">Copy the code</button>`}</section>`}</div>
      <div class="stack">${runs ? html`<section class="card list">
          ${o.code && html`<button type="button" class="line" data-do="code">${sign('tap', 'copy-fill')}<span class="grow"><b>The code ${o.code}</b><small>Put it in a story or a chat</small></span><span class="does">Copy</span></button>`}
          ${owner ? html`${rowOf(sign('tap', 'pencil-simple-fill'), 'Change it', 'For new orders only', { to: `${at}/${o.id}/change` })}
            <button type="button" class="line" data-do="ask">${sign('stop', 'prohibit-fill')}<span class="grow"><b>Stop it</b><small>Orders that used it keep their price</small></span>${icon('caret-right')}</button>`
            : rowOf(sign('', 'lock-simple-fill'), 'Only the owner changes it', '')}</section>`
        : owner && html`<section class="card list">${rowOf(sign('tap', 'plus'), 'Make one like this', '', { to: `${at}/new?like=${o.id}` })}</section>`}</div></div></div>`
  },
  do: {
    code: c => copy(c.data.o.code, tell),
    ask: c => { c.ui.stop = true },
    leave: c => { c.ui.stop = false },
    async stop(c) { await post(`${api(c)}/offers/${c.data.o.id}/stop`); c.ui.stop = false; await c.reload(); tell('The offer is stopped') },
  },
}

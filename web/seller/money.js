// What came in, month by month, and what is still open. Only the owner sees this.
import { html, pic } from '../shared/html.js'
import { get } from '../shared/net.js'
import { top } from '../shared/pieces.js'
import { ago, count, month, rupees } from '../shared/words.js'
import { api } from './shop.js'

export default {
  title: 'Money',
  load: c => get(`${api(c)}/money`),
  view(c) {
    const d = c.data, [now, ...before] = d.months, order = o => `/${c.params.shop}/orders/${o.order}`
    return html`<div class="page has-foot">${top('Money', { back: `/${c.params.shop}/shop` })}
      ${now ? html`<section class="fold money"><p class="tab">${month(`${now.month}-01`)}</p><div class="top"><div class="row">${pic('coin')}<div>
        <h2 class="number">${rupees(now.inPaise - now.backPaise)}</h2>
        <p class="small soft">from ${count(Number(now.orders), 'order')}${now.backPaise > 0 ? `, after ${rupees(now.backPaise)} went back` : ''}</p></div></div></div></section>` : html`<div class="empty">${pic('coin')}<h2>No payments yet</h2></div>`}
      ${d.toCheck.length > 0 && html`<section class="card"><h2>Look for these in your bank app</h2><ul class="list">${d.toCheck.map(p => html`<li><a class="line" href="${order(p)}">
        <span class="grow"><b>${rupees(p.paise)}</b><small>${p.buyer}, UPI number ${p.ref}</small></span><small>${ago(p.at)}</small></a></li>`)}</ul></section>`}
      ${d.toSendBack.length > 0 && html`<section class="card"><h2>To send back</h2><ul class="list">${d.toSendBack.map(r => html`<li><a class="line" href="${order(r)}">
        <span class="grow"><b>${rupees(r.paise)}</b><small>${r.buyer}, ${r.phone}</small></span></a></li>`)}</ul><p class="small soft">On the page Today you tick it off after sending.</p></section>`}
      ${before.length > 0 && html`<section class="card"><h2>Before</h2>
        <dl class="sum">${before.map(m => html`<div><dt>${month(`${m.month}-01`)}</dt><dd>${rupees(m.inPaise - m.backPaise)}</dd></div>`)}</dl></section>`}
      ${d.cash > 0 && html`<p class="small soft">Cash of the last year: ${rupees(d.cash)}. It is not in the numbers above.</p>`}</div>`
  },
}

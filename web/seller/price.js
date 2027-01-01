// One wish: read it, and name one price.
import { html, pic } from '../shared/html.js'
import { tell } from '../shared/app.js'
import { del, get, post } from '../shared/net.js'
import { choose, field, pill, send, sure, top } from '../shared/pieces.js'
import { day, hour, rupees } from '../shared/words.js'
import { stateOf } from './prices.js'
import { api, shopOf, toPaise } from './shop.js'

const at = c => `${api(c)}/prices/${c.params.id}`
export default {
  title: 'A price',
  async load(c) { const [shop, q] = await Promise.all([shopOf(c), get(at(c))]); return { shop, q } },
  view(c) {
    const { q, shop } = c.data, owner = shop.role === 'owner'
    return html`<div class="page">${top(q.buyer, { back: `/${c.params.shop}/prices`, under: `Wants it on ${day(q.wantedOn, { near: false })}`, right: pill(...stateOf(q)) })}
      <section class="card"><h2>The wish</h2><p>${q.wish}</p>${q.photos.length > 0 && html`<div class="wrap">${q.photos.map(p => html`<a href="${api(c)}/photos/${p}" target="_blank"><img class="photo small" src="${api(c)}/photos/${p}" alt="Picture from the buyer"></a>`)}</div>`}</section>
      ${q.status === 'asked' ? owner ? html`<form class="card" data-do="send"><div class="row">${pic('tag')}<h2>Your price</h2></div>
        ${field('title', 'What you will make', { most: 80, hint: 'Such as: Two tier flower cake' })}${field('totalPaise', 'Price for everything, in rupees', { more: html`inputmode="numeric"` })}
        ${field('advancePercent', 'How much is paid first, in percent', { value: shop.advancePercent, type: 'number', more: html`min="25" max="100" inputmode="numeric"` })}
          ${choose('points', 'How much work is it?', shop.weights.map(w => [w.points, w.name]), c.ui.points ?? shop.weights[0].points, { redraw: 'points' })}
        ${field('words', 'A few words to the buyer', { long: true, most: 500, must: false })}
          <p class="small soft">The buyer has 48 hours to say yes. The day is kept only after they have paid.</p>${send('Send the price')}</form>
          <button type="button" class="quiet" data-do="no">I cannot do it</button>` : html`<p class="soft">Only the owner can name a price.</p>`
      : html`<section class="card"><h2>${q.title ?? 'No price'}</h2>${q.totalPaise && html`<dl class="sum"><div class="total"><dt>Price</dt><dd>${rupees(q.totalPaise)}</dd></div>
        <div><dt>Paid first</dt><dd>${rupees(q.advancePaise)}</dd></div></dl>`}
        <p>${q.words}</p>${q.status === 'sent' && html`<p class="small soft">Open until ${hour(q.endsAt)} on ${day(q.endsAt)}.</p>${owner && html`<button type="button" class="quiet" data-do="no">Take it back</button>`}`}</section>`}</div>`
  },
  do: {
    points: c => { c.ui.points = Number(c.el.value) },
    async send(c) {
      const v = c.values
      c.data.q = await post(at(c), { title: v.title, totalPaise: toPaise(v.totalPaise), advancePercent: Number(v.advancePercent), points: Number(v.points), words: v.words || undefined })
      tell(`${c.data.q.buyer} gets your price`)
    },
    no: c => sure('No price for this wish?', 'The buyer sees that it is over, and can ask again.', 'End it', async () => { await del(at(c)); await c.go(`/${c.params.shop}/prices`) }),
  },
}

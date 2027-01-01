// What a person liked, in all shops. On a seller's own domain only what was saved there.
import { html, icon, pic } from '../shared/html.js'
import { get } from '../shared/net.js'
import { note, sign } from '../shared/pieces.js'
import { arrived, heartTaps } from './hearts.js'
import { card } from './goods.js'
import { nothing, rowOf, titled, way } from './parts.js'
import { at, bagOf, forgetMe, keepSaved, lastShop, ours, own, savedHere, signedIn } from './store.js'

const ask = () => get(signedIn() ? '/api/saved' : `/api/saved?items=${savedHere().join(',')}`)
const inBag = s => bagOf(s.handle).lines.length
const shopCard = s => html`<section class="stack saved-in" data-key="${s.handle}"><div class="row ends"><h2><a class="plain-line" href="${at(s)}">${s.name}</a></h2>${inBag(s) > 0 && html`<a class="small soft plain-line" href="${at(s, '/bag')}">${inBag(s)} in your bag</a>`}</div>
  ${s.items.length > 0 && !s.takingOrders && note('needs', `${s.name} takes no new orders right now.`)}
  ${s.items.length > 0 && html`<ul class="goods">${s.items.map(i => card(s, i))}</ul>`}
  ${s.gone.length > 0 && html`<ul class="card list">${s.gone.map(i => html`<li class="line" data-key="${i.id}"><span class="grow"><b>${i.title}</b><small>Not for sale any more</small></span>
    ${savedHere().includes(i.id) ? html`<button type="button" class="round" data-do="heart" data-id="${i.id}" aria-label="Take out ${i.title}">${icon('x')}</button>` : html`<small>Taken out</small>`}</li>`)}</ul>`}</section>`
export default {
  title: 'Saved',
  async load() {
    if (own && !savedHere().length) return { shops: [] }
    let now = await ask()
    if (signedIn() && !now.signedIn) { forgetMe(); return { shops: [] } }      // the sign-in is over, and the list belongs to that person
    if (!signedIn() && now.signedIn) { await arrived(); now = await ask() }    // the hearts of this phone did not arrive when they signed in
    if (signedIn()) keepSaved(now.items)
    return now
  },
  // A heart that was just taken out stays until the page is opened again, so a wrong tap is easy to take back.
  view(c) {
    const shop = lastShop()
    return html`<div class="page full">${way(shop?.name ?? 'TheZeroApp', shop ? at(shop) : true, { kind: 'only' })}${titled('Saved')}
      ${c.ui.out && html`<div class="note buyer" role="status">${icon('heart')}<p>${c.ui.out} is out. Tap the heart again to put it back.</p></div>`}
      ${c.data.shops.length ? c.data.shops.map(shopCard)
      : nothing(pic('love'), 'Nothing saved yet.', { soft: 'Tap the heart on anything you like. It waits here.', button: shop && html`<a class="quiet" href="${at(shop)}">Look around</a>` })}
      ${!signedIn() && !own && html`<section class="card list">${rowOf(sign('tap', 'user-circle-fill'), 'This list is only on this phone', 'Sign in to have it on every phone', { to: '/account?then=/saved' })}</section>`}
      ${own && html`<p class="small soft">This list stays on this phone. What you saved in other shops is on <a href="${ours('/saved')}">TheZeroApp</a>.</p>`}</div>`
  },
  do: {
    async heart(c) {
      const all = c.data.shops.flatMap(s => [...s.items, ...s.gone])
      c.ui.out = savedHere().includes(c.set.id) ? all.find(i => i.id === c.set.id)?.title : undefined
      await heartTaps.heart(c)
    },
  },
}

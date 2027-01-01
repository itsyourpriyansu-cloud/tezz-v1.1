// The way through the app: a glass bar at the foot of a phone, the same links at the top of a tablet and a laptop.
import { html, icon } from './html.js'

/** `tabs`: [address, icon, words, number]. `at`: which one is open. `right`: what stands beside it. `deep`: on a phone this page has a main button in its place. */
export const bar = ({ name, home = '/', tabs, at, right, deep }) => html`<nav class="nav ${deep ? 'deep' : ''}" aria-label="Main">
  <a class="whose" href="${home}">${icon('storefront')}<b class="clip">${name}</b></a>
  <div class="bar glass of-${tabs.length}"><span class="lens lens-${at}"></span>${tabs.map(([to, sign, words, n], i) => html`<a href="${to}" ${i === at ? html`aria-current="page"` : ''}>
    <span class="up">${icon(i === at ? `${sign}-fill` : sign)}${n > 0 && html`<b class="how-many">${n > 99 ? '99+' : n}</b>`}</span><span>${words}</span>${n > 0 && html`<span class="unseen">, ${n} waiting</span>`}</a>`)}</div>${right}</nav>`

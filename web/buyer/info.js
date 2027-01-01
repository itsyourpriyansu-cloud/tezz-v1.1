// Our own pages: the front page, and what we keep about people. Only what is true today.
import { html, icon, pic } from '../shared/html.js'
import { top } from '../shared/pieces.js'

const PAGES = {
  '/': () => html`<div class="page">${top('TheZeroApp')}<div class="empty">${pic('shop')}<h2>Small shops, clear orders</h2>
    <p class="soft">You come here from the link of a shop. Your orders are behind the links you got, or here:</p><a class="quiet" href="/orders">${icon('receipt')}Your orders</a></div></div>`,
  '/terms': () => html`<div class="page">${top('Terms', { back: true })}<section class="card">
    <p>You buy from the shop, not from us. The shop makes your order, sets its price and its rule for cancelling, and gets your money directly.</p>
    <p>The rule for cancelling stands on every shop page, before you pay, and on your order.</p></section></div>`,
  '/privacy': () => html`<div class="page">${top('What we keep about you', { back: true })}<section class="card"><h2>What</h2><ul class="stack">
    <li>Your name and your phone number.</li><li>Your orders, and the address for a parcel.</li><li>Your messages and photos to a shop.</li></ul></section>
    <section class="card"><h2>Who sees it</h2><p>Only the shop you ordered from or wrote to, and its helpers. Each shop sees only its own buyers.</p>
      <p>We do not sell it, show no adverts, and do not train an AI with your messages.</p></section>
    <section class="card"><h2>How long</h2><p>A photo that was never sent goes after 30 days. Orders stay, because a shop has to keep its bills, and talks stay with them.</p></section></div>`,
}
export default { title: c => ({ '/terms': 'Terms', '/privacy': 'What we keep about you' })[c.path.split('?')[0]], view: c => (PAGES[c.path.split('?')[0]] ?? PAGES['/'])() }

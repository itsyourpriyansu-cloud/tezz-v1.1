// Our own pages: the front page, and the terms and what we keep, in short and in full. Only what is true today.
import { html, pic } from '../shared/html.js'
import { sign } from '../shared/pieces.js'
import { foot, rowOf, titled, way } from './parts.js'

/** The seller's side has the same name with "seller." in front. */
const sellerSite = () => location.origin.replace('//buyer.', '//').replace('//', '//seller.')
const CHANGED = '1 January 2027'
const legal = html`<p class="small soft legal"><a href="/terms">Terms</a> · <a href="/privacy">Privacy</a> · <a href="/account/data">Your data</a></p>`
const front = () => html`<div class="page narrow mist has-foot"><header class="way only"><b class="clip">TheZeroApp</b></header>${titled('From comment to paid order', 'For people who sell on Instagram in India')}
  <div class="front-photo">${pic('shop')}</div>
  <section class="card list">${rowOf('chat', 'All your messages in one place', 'Instagram, Facebook, WhatsApp')}
    ${rowOf('sparkle', 'Replies are written, you tap Send', 'From your own prices and days')}${rowOf('coin', 'Money goes straight to you', 'Free for now')}</section>
  <section class="card list">${rowOf('receipt', 'I bought something', 'Find my order', { to: '/orders' })}</section>${legal}
  ${foot(html`<a class="go" href="${sellerSite()}"><span><b>Open my shop</b></span></a>`)}</div>`

const short = () => html`<div class="page narrow">${way('TheZeroApp', true)}${titled('Terms and privacy', 'The short version. The full text is below it')}
  <section class="card list"><h2>In short</h2>${rowOf('shop', 'You buy from the shop, not from us', 'The shop makes it and answers for it')}
    ${rowOf('coin', 'Your money goes to the shop', 'You pay us nothing')}
    ${rowOf('sparkle', 'AI writes, a person sends', 'Automatic words are marked as automatic')}
    ${rowOf(sign('money', 'shield-check-fill'), 'Your data stays yours', 'See "Your data"', { to: '/account/data', end: '' })}</section>
  <section class="card list"><h2>The full text</h2>${rowOf('notebook', 'Terms for buyers', '', { to: '/terms?for=buyers' })}
    ${rowOf('notebook', 'Privacy', '', { to: '/privacy' })}${rowOf('notebook', 'Refunds and cancelling', '', { to: '/terms?for=refunds' })}</section>
  <p class="small soft">Last changed on ${CHANGED}.</p></div>`
const text = (title, parts) => html`<div class="page narrow">${way('TheZeroApp', '/terms', { from: 'Terms and privacy', kind: 'stays' })}${titled(title)}${parts.map(([head, words]) => html`<section class="card"><h2>${head}</h2>${words}</section>`)}
  <p class="small soft">Last changed on ${CHANGED}.</p></div>`
const points = (...all) => html`<ul class="stack points">${all.map(x => html`<li>${x}</li>`)}</ul>`
const BUYERS = [
  ['Who you buy from', html`<p>You buy from the shop, not from us. The shop makes your order, sets its price and its rule for cancelling, and gets your money directly.</p>`],
  ['What you pay us', html`<p>Nothing. The price in the bag is the whole price, and it goes to the shop.</p>`],
  ['If something is wrong', html`<p>Open your order and tap "Something is wrong". The shop sees it at once, with your photos.</p>`],
]
const REFUNDS = [
  ['When you can cancel', html`<p>Each shop has its own rule. It stands on the shop's page, in front of you before you pay, and on your order. Until the shop starts your order, cancelling is free.</p>`],
  ['How you do it', html`<p>Open your order and tap "Cancel". Before you say yes, it shows how much comes back.</p>`],
  ['How the money comes back', html`<p>The shop gives it back. Your order shows when it is on its way, and when it was sent.</p>`],
]
const PRIVACY = [
  ['What we keep', points('Your name and your phone number.', 'Your orders, and the address for a parcel.', 'Your messages and photos to a shop.', 'What you saved with the heart, if you signed in.')],
  ['Who sees it', html`<p>Only the shop you ordered from or wrote to, and its helpers. Each shop sees only its own buyers.</p><p>We do not sell it, show no adverts, and your messages train no shared AI.</p>`],
  ['How long', html`<p>A photo that was never sent goes after 30 days. Orders stay, because a shop has to keep its bills, and talks stay with them until you delete them.</p>
    <p>You can see, download and delete it: <a href="/account/data">Your data</a>, <a href="/delete-data">how deleting works</a>.</p>`],
]
const which = c => { const path = c.path.split('?')[0]; return path === '/privacy' ? 'privacy' : path === '/terms' ? c.query.get('for') ?? 'terms' : '' }
const PAGES = { '': ['', front], terms: ['Terms and privacy', short], privacy: ['Privacy', () => text('Privacy', PRIVACY)],
  buyers: ['Terms for buyers', () => text('Terms for buyers', BUYERS)], refunds: ['Refunds and cancelling', () => text('Refunds and cancelling', REFUNDS)] }
const page = c => PAGES[which(c)] ?? PAGES.terms
export default { title: c => page(c)[0], view: c => page(c)[1]() }

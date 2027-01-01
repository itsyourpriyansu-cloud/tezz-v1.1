// The account: signing in, and everything that belongs to a person. Nobody needs it to order.
import { html, icon } from '../shared/html.js'
import { openSheet } from '../shared/app.js'
import { get, No, post } from '../shared/net.js'
import { field, letter, send, sign, sure } from '../shared/pieces.js'
import { back } from '../shared/sign-in.js'
import { count } from '../shared/words.js'
import { codeField } from './code-field.js'
import { codeTaps, firstLinkForm, hasFirstLink, waitNote } from './code-taps.js'
import { arrived } from './hearts.js'
import { allShops } from './mine.js'
import { rowOf, told, titled, way } from './parts.js'
import { isOnPhone, putOnPhone } from './phone.js'
import { forgetMe, lastShop, signedIn } from './store.js'

/** Nobody, when the sign-in is over. Then what this person left on the phone goes too. */
export const whoAmI = () => get('/api/me').catch(err => {
  if (!(err instanceof No && err.code === 'LOGIN_NEEDED')) throw err
  if (signedIn()) forgetMe()
  return null
})

// ── signing in ──
const taps = codeTaps(async c => { await arrived(); await c.go(back(c, '/orders'), { replace: true }) })
function signInCard({ ui }) {
  if (hasFirstLink()) return firstLinkForm
  const wait = waitNote(ui)
  if (wait) return html`<section class="card">${wait}${send('Send me a code', { off: true })}</section>`
  if (ui.sentTo) return html`<form class="card" data-do="enter">${codeField('The code from WhatsApp', `Sent to the number ending in ${ui.sentTo}.`)}${send('Sign in')}
    ${ui.wrong ? html`<button type="button" class="plain middle" data-do="askAgain">Send a new code</button>` : html`<button type="button" class="plain middle" data-do="otherNumber">Use another number</button>`}</form>`
  return html`<form class="card" data-do="askCode">${ui.linkOver && html`<p>${ui.linkOver}</p>`}
    ${field('phone', 'Your phone number', { value: ui.phone ?? '', type: 'tel', most: 16, hint: 'We send a code by WhatsApp. There is no password.', more: html`autocomplete="tel" inputmode="tel" placeholder="10 digits"` })}${send('Send me a code')}</form>`
}
const signedOut = c => html`<div class="page narrow mist">${way(lastShop()?.name ?? 'TheZeroApp', true)}${titled('Account')}${signInCard(c)}
  <section class="card list"><h2>What you get</h2>${rowOf('receipt', 'Every order, from every shop', 'On any phone')}
    ${rowOf('chat', 'All your messages in one place')}${rowOf('love', 'What you saved')}</section>
  ${told('tap', 'info-fill', '', 'You can buy without an account too.')}</div>`

// ── signed in ──
const INSTALL = html`<section class="card"><div class="row"><span class="app-face">${icon('storefront-fill')}</span>
    <p><b>TheZeroApp on your phone</b><small>No download, almost no space</small></p></div>
  <div class="both"><button type="button" class="quiet" data-do="notNow">Not now</button><button type="button" class="quiet" data-do="putThere">Put it there</button></div></section>`
const LEAVE = html`<section class="card"><h2>Sign out?</h2><p>Your orders stay safe in your account. This phone forgets them.</p>
  <div class="both"><button type="button" class="quiet" data-do="stay">Stay</button><button type="button" class="quiet stop" data-do="out">Sign out</button></div>
  <button type="button" class="plain middle" data-do="outAll">Sign out on all phones</button></section>`
const HOW = [['iPhone', 'Open this page in Safari. Tap the button Share, then "Add to Home Screen".'], ['Android', 'Open the menu of your browser, the three dots. Tap "Add to Home screen".']]
function signedOn(c) {
  const { me: who, talks, shops, orders } = c.data, fresh = talks.filter(t => t.unread).length
  return html`<div class="page">${way(lastShop()?.name ?? 'TheZeroApp', true, { kind: 'only' })}<div class="two parted">${titled('Account')}
    <div class="stack rest">${c.ui.install && INSTALL}
      <section class="card"><div class="row who">${letter(who.name || '?')}
        <p><b>${who.name || 'No name yet'}</b><small>Number ends in ${who.phoneEnds}${orders > 0 && ` · ${count(orders, 'order')}`}</small></p></div></section>
      <section class="card list">${rowOf('chat', 'Messages', fresh ? count(fresh, 'is new', 'are new') : talks.length ? 'Nothing new' : 'None yet', { to: '/account/messages' })}
        ${rowOf('shop', 'Your shops', shops.length ? count(shops.length, 'shop') : 'None yet', { to: '/account/shops' })}
        ${rowOf('key', 'Name and address', 'Fills itself in when you order', { to: '/account/you' })}</section></div>
    <aside class="stack">${c.ui.leave ? LEAVE : html`<section class="card list">${!isOnPhone() && rowOf(sign('tap', 'device-mobile-fill'), 'Put it on your phone', 'Opens like an app', { tap: 'install' })}
      ${rowOf(sign('money', 'shield-check-fill'), 'Your data', '', { to: '/account/data' })}${rowOf(sign('', 'sign-out'), 'Sign out', '', { tap: 'leave' })}</section>`}</aside></div></div>`
}
const afterwards = c => { forgetMe(); return c.go('/orders') }
export default {
  title: 'Account',
  async load() {
    const me = await whoAmI()
    if (!me) return { me }
    const [talks, { shops, orders }] = await Promise.all([get('/api/my-talks'), allShops(true)])
    return { me, talks, shops, orders }
  },
  view: c => c.data.me ? signedOn(c) : signedOut(c),
  do: {
    ...taps,
    install(c) { c.ui.install = true; scrollTo({ top: 0, behavior: 'smooth' }) },
    notNow(c) { c.ui.install = false },
    async putThere(c) {
      if (await putOnPhone()) { c.ui.install = false; return }
      openSheet({ title: 'Put it on your phone', view: () => html`<div class="stack">${HOW.map(([name, words]) => html`<section class="card"><h3>${name}</h3><p>${words}</p></section>`)}</div>` })
    },
    leave(c) { c.ui.leave = true },
    stay(c) { c.ui.leave = false },
    out: async c => { await post('/api/sign-out'); await afterwards(c) },
    outAll: c => sure('Sign out everywhere?', 'Every phone and computer needs a new code then.', 'Sign out everywhere', async () => { await post('/api/sign-out-everywhere'); await afterwards(c) }),
  },
}

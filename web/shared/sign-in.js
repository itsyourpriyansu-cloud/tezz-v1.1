// Signing in with a code, for buyers, sellers and the desk.
import { html } from './html.js'
import { post } from './net.js'
import { field, send } from './pieces.js'

/** A link that we made for a tester. It stands behind the #, so it is not sent anywhere before the tap. */
const firstLink = () => /^#first=(.+)/.exec(location.hash)?.[1]
const dropLink = () => history.replaceState(history.state, '', location.pathname + location.search)

/** `after(c)`: where to go then. */
export const signInCard = (c, why) => html`<section class="card">${firstLink()
  ? html`<form class="stack" data-do="useLink"><p>This link signs you in once.</p>${send('Sign in')}</form>` : c.ui.sentTo
  ? html`<form class="stack" data-do="enter"><p>We sent six digits on WhatsApp to the number that ends in ${c.ui.sentTo}.</p>
    ${field('code', 'Code', { most: 6, more: html`inputmode="numeric" autocomplete="one-time-code" id="code"` })}${send('Sign in')}
    <button class="quiet" type="button" data-do="otherNumber">Another number, or a new code</button></form>`
  : html`<form class="stack" data-do="askCode">${(c.ui.linkOver ?? why) && html`<p>${c.ui.linkOver ?? why}</p>`}
    ${field('phone', 'Your WhatsApp number', { value: c.ui.phone, type: 'tel', most: 16, more: html`autocomplete="tel" inputmode="tel"` })}${send('Send me a code')}</form>`}</section>`
export const signInTaps = after => ({
  async useLink(c) {
    try { await post('/api/sign-in/link', { link: firstLink() }) } catch (err) {
      if (err.code === 'FIRST_LINK_OVER') { c.ui.linkOver = err.words; dropLink(); c.draw() }      // the words stay, and the usual sign-in stands below them
      throw err
    }
    dropLink()
    await after(c)
  },
  async askCode(c) { c.ui.phone = c.values.phone; Object.assign(c.ui, await post('/api/sign-in/code', { phone: c.ui.phone })); setTimeout(() => document.querySelector('#code')?.focus(), 50) },
  otherNumber: c => { c.ui.sentTo = undefined },
  async enter(c) { await post('/api/sign-in', { phone: c.ui.phone, ask: c.ui.ask, code: c.values.code }); c.ui.sentTo = undefined; await after(c) },
})
/** Only an address on our own site, never one that somebody put into a link. */
export const back = (c, or) => { const to = c.query.get('then') ?? ''; return /^\/(?!\/)[^\\]*$/.test(to) ? to : or }

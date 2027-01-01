// Two doors: the code on WhatsApp, and then the six digits from the authenticator app.
import { html, pic } from '../shared/html.js'
import { get, post } from '../shared/net.js'
import { field, send, sign } from '../shared/pieces.js'
import { nothing, rowOf, titled } from '../buyer/rows.js'
import { back, signInCard, signInTaps } from '../shared/sign-in.js'

const on = c => c.go(back(c, '/'), { replace: true })
/** The other two sides of the app, for somebody who came here by mistake. */
const base = location.origin.replace('//desk.', '//'), shops = base.replace('//', '//seller.'), buyers = base.includes('localhost') ? base.replace('//', '//buyer.') : base
const first = c => html`${titled('This page is only for us')}${c.data.step === 'in' ? nothing(pic('lock'), 'You are signed in.', { button: html`<a class="quiet" href="/">Go to your desk</a>` })
  : html`${!c.ui.sentTo && nothing(pic('lock'), 'Sign in with the number that we know.')}${signInCard(c)}`}
  <section class="card list">${rowOf(sign('tap', 'storefront-fill'), 'Go to your shops', '', { to: shops })}${rowOf(sign('tap', 'receipt-fill'), 'Find my order', '', { to: `${buyers}/orders/find` })}</section>`
const second = html`${titled('Your second code')}<form class="card" data-do="appCode">
    ${field('code', 'Six numbers from your code app', { most: 6, more: html`inputmode="numeric" autocomplete="one-time-code"`, hint: 'A stolen SIM card alone does not open this desk.' })}${send('Go on')}</form>
  <section class="card list">${rowOf(sign('needs', 'key-fill'), 'I lost the phone', 'A new code can be made only on the server')}</section>
  <button type="button" class="quiet" data-do="out">Sign in with another number</button>`
export default {
  title: 'Sign in',
  async load() {
    try { await get('/api/me'); return { step: 'in' } } catch (err) {
      const step = { APP_CODE_NEEDED: 'app', LOGIN_NEEDED: 'phone' }[err.code]
      if (!step) throw err
      return { step }
    }
  },
  view: c => html`<div class="page narrow"><b class="brand">TheZeroApp</b>${c.data.step === 'app' ? second : first(c)}</div>`,
  do: {
    ...signInTaps(c => c.reload()),
    async appCode(c) { await post('/api/app-code', { code: c.values.code }); await on(c) },
    async out(c) { await post('/api/sign-out'); await c.reload() },
  },
}

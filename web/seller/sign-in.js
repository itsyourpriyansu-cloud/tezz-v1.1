// Signing in as a seller or a helper. For somebody new these are the first two steps to an own shop.
import { html } from '../shared/html.js'
import { No } from '../shared/net.js'
import { field, send } from '../shared/pieces.js'
import { back } from '../shared/sign-in.js'
import { codeField } from '../buyer/code-field.js'
import { codeTaps, firstLinkForm, hasFirstLink, waitNote } from '../buyer/code-taps.js'
import { foot } from '../buyer/rows.js'
import { buyerSite } from './shop.js'
import { stepHead } from './steps.js'

const taps = codeTaps(c => c.go(back(c, '/'), { replace: true }))
const legal = () => html`By going on you accept the <a href="${buyerSite()}/terms" target="_blank">terms</a> and the <a href="${buyerSite()}/privacy" target="_blank">privacy page</a>.`
const first = (ui, wait) => html`<form class="page narrow mist has-foot" data-do="askCode">${stepHead(1, 'Open your shop', buyerSite())}
  <p>Free to open. You need a phone number, a name and one photo.</p>${ui.linkOver && html`<p>${ui.linkOver}</p>`}
  <section class="card">${wait ?? field('phone', 'Your phone', {
     value: ui.phone ?? '', type: 'tel', most: 16, hint: 'Only for signing in. Buyers do not see it.', more: html`autocomplete="tel" inputmode="tel" placeholder="10 digits"` })}</section>
  <p class="small soft">You have a shop already, or you help in one? Your number takes you there.</p>${foot(send('Send me a code', { off: Boolean(wait) }), { under: legal() })}</form>`
const second = ui => html`<form class="page narrow has-foot" data-do="enter">${stepHead(2, 'Type the code', { tap: 'otherNumber' })}<p>We sent it by WhatsApp to the number ending in ${ui.sentTo}.</p>
  ${codeField(html`<span class="unseen">Code</span>`)}<div class="foot stack">${send('Go on')}<button type="button" class="quiet" data-do="askAgain">Send a new code</button></div></form>`
/** What is missing is said before a code is paid for. */
function checked(c) {
  const digits = c.values.phone.replace(/\D/g, '').replace(/^(91|0)(?=\d{10}$)/, ''), short = 10 - digits.length
  if (digits && short > 0) throw new No('SHORT', `${short === 1 ? 'One number is' : `${short} numbers are`} missing. It needs 10.`, { field: 'phone' })
}
export default {
  title: 'Open your shop',
  view({ ui }) {
    if (hasFirstLink()) return html`<div class="page narrow"><h1>Sign in</h1>${firstLinkForm}</div>`
    return ui.sentTo ? second(ui) : first(ui, waitNote(ui))
  },
  do: { ...taps, askCode: async c => { checked(c); await taps.askCode(c) } },
}

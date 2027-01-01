// Signing in as a seller or a helper.
import { html, pic } from '../shared/html.js'
import { back, signInCard, signInTaps } from '../shared/sign-in.js'

export default {
  title: 'Sign in',
  view: c => html`<div class="page">${pic('shop')}<h1>Your shop, in one place</h1>
    <p class="soft">Orders, messages and your day. Sign in with the number you use for your shop.</p>${signInCard(c)}</div>`,
  do: signInTaps(c => c.go(back(c, '/'), { replace: true })),
}

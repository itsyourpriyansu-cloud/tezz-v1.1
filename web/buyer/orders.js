// All orders of a number, in every shop. And help for somebody who lost a link.
import { html, icon, pic } from '../shared/html.js'
import { tell } from '../shared/app.js'
import { get, post } from '../shared/net.js'
import { field, pill, send, top } from '../shared/pieces.js'
import { signInCard, signInTaps } from '../shared/sign-in.js'
import { day, stateColour } from '../shared/words.js'
import { whoAmI } from './account.js'

const WORDS = { pending_payment: 'Waiting for payment', confirmed: 'Booked', in_progress: 'Being made', ready: 'Ready', handed_over: 'With you', cancelled: 'Cancelled', expired: 'Over' }
export default {
  title: 'Your orders',
  async load() { const me = await whoAmI(); return { me, orders: me ? await get('/api/my-orders') : [] } },
  view: c => html`<div class="page">${top('Your orders', { right: c.data.me && html`<a class="round" href="/account" aria-label="You">${icon('user-circle')}</a>` })}
    ${!c.data.me ? html`${signInCard(c, 'Sign in with the number you ordered with. Then you see all your orders here.')}
      <form class="card" data-do="lost"><h2>Lost the link of one order?</h2><p class="small soft">If this number is known to us, we send the link there again on WhatsApp.</p>
        ${field('phone', 'Number you ordered with', { type: 'tel', most: 16 })}${field('ref', 'Order number', { most: 12, hint: 'Letters and digits, such as K7M2P9' })}
        ${send('Send me the link')}</form>`
      : c.data.orders.length ? html`<ul class="card list">${c.data.orders.map(o => html`<li><a class="line" href="${o.link}"><span class="grow"><b>${o.title}</b>
        <small>${o.shop}, ${day(o.due)}</small></span>${pill(stateColour(o.state), WORDS[o.state] ?? o.state)}${icon('caret-right')}</a></li>`)}</ul>`
      : html`<div class="empty">${pic('receipt')}<p>No orders with this number yet.</p></div>`}</div>`,
  do: {
    ...signInTaps(c => c.reload()),
    async lost(c) { await post('/api/lost-link', { phone: c.values.phone, ref: c.values.ref }); tell('If we know this order, the link is on its way') },
  },
}

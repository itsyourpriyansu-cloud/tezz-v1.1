// For somebody who lost the link of an order. We never say whether the number and the order belong together.
import { html } from '../shared/html.js'
import { tell } from '../shared/app.js'
import { post } from '../shared/net.js'
import { field, folder, send } from '../shared/pieces.js'
import { foot, titled, told, way } from './parts.js'
import { lastShop, me } from './store.js'

const ask = sent => post('/api/lost-link', sent)
export default {
  title: 'Find your order',
  view({ ui }) {
    const head = way(lastShop()?.name ?? 'TheZeroApp', '/orders')
    if (ui.sent) return html`<div class="page narrow has-foot">${head}${titled('Look in WhatsApp')}${told('money', 'check-circle-fill', '', 'If the phone and the order number match, the link is there now.')}
      <div class="foot"><button type="button" class="quiet" data-do="again">Send it again</button></div></div>`
    return html`<form class="page narrow has-foot" data-do="lost">${head}${titled('Find your order')}${folder({ kind: 'info', picture: 'key' }, html`<h2>We send the link to your WhatsApp</h2><p>Only if the phone and the order number match.</p>`)}
      <section class="card">${field('phone', 'Your phone', { value: me().phone, type: 'tel', most: 16, more: html`autocomplete="tel" inputmode="tel" placeholder="10 digits"` })}
        ${field('ref', 'Order number', { most: 12, hint: 'It is in the first WhatsApp message.', more: html`autocapitalize="characters" autocomplete="off" placeholder="Like K7M2P9"` })}</section>${foot(send('Send me the link'))}</form>`
  },
  do: {
    async lost(c) { const sent = { phone: c.values.phone, ref: c.values.ref }; await ask(sent); c.ui.sent = sent },
    async again(c) { await ask(c.ui.sent); tell('Sent again') },
  },
}

// Meta sends the owner back to this page after they allowed Instagram, Facebook or WhatsApp. The word in the address must be the one this page made.
import { html } from '../shared/html.js'
import { go, tell } from '../shared/app.js'
import { No, post } from '../shared/net.js'
import { CHANNEL } from './channels.js'

export default {
  title: 'Connecting',
  async load(c) {
    const channel = c.path.slice(1)
    let kept
    try { kept = JSON.parse(sessionStorage.getItem('connecting')) } catch { /* a private window */ }
    sessionStorage.removeItem('connecting')
    const code = c.query.get('code')
    if (!kept || kept.channel !== channel || kept.state !== c.query.get('state')) throw new No('CONNECTING', `This did not begin on our page. Please connect ${CHANNEL[channel].name} once more from "Shop".`)
    if (code) { await post(`/api/shops/${kept.shop}/${channel}`, { code }); tell(`${CHANNEL[channel].name} is connected`) } else tell('Nothing was connected')
    go(`/${kept.shop}/channels`, { replace: true })
  },
  view: () => html`<div class="wait"><p>Connecting</p></div>`,
}

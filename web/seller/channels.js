// Instagram, Facebook and WhatsApp of this shop: what is connected, and what is not. All three end in the same inbox.
import { html, icon } from '../shared/html.js'
import { openSheet } from '../shared/app.js'
import { del, get, newKey } from '../shared/net.js'
import { main, sign as round, sure } from '../shared/pieces.js'
import { titled, told, way } from '../buyer/rows.js'
import { api, shopOf } from './shop.js'

/** `app`: where a seller finds the same talk by hand. */
export const CHANNEL = {
  instagram: { name: 'Instagram', colour: 'buyer', icon: 'instagram-logo', app: 'Instagram', open: () => 'https://www.instagram.com/direct/inbox/',
    about: 'Messages, comments and automatic replies. It has to be a business or creator account.' },
  facebook: { name: 'Facebook', colour: 'tap', icon: 'facebook-logo', app: 'Messenger', open: () => 'https://business.facebook.com/latest/inbox',
    about: 'Messages to your Page, comments and automatic replies. Please choose one Page only.' },
  whatsapp: { name: 'WhatsApp', colour: 'money', icon: 'whatsapp-logo', app: 'WhatsApp', open: phone => `https://wa.me/${phone ?? ''}`, about: 'The number in your WhatsApp Business app. You keep using the app, and every message stands here too.' },
}
export const sign = channel => html`<span class="tiny soft">${CHANNEL[channel].name}</span>`

/** What stands under the name. "Ended": Meta asks for a new sign-in, and nothing goes out until then. */
const state = ({ ready, account: a }) => a?.on ? `${a.name}, connected` : a ? `${a.name}, needs a sign-in` : ready ? 'Not connected' : 'Not possible yet'
/** The next thing to connect: what ended comes first. */
const nextOf = list => list.find(x => x.ready && x.account && !x.account.on) ?? list.find(x => x.ready && !x.account)
function row(x, next, owner) {
  const { name, colour, icon: pic } = CHANNEL[x.channel], tap = x.account ? 'look' : owner && x.ready && x !== next ? 'connect' : undefined
  const inside = html`${round(colour, `${pic}-fill`)}<span class="grow"><b>${x.channel === 'facebook' ? 'Facebook page' : name}</b><small>${state(x)}</small></span>${tap && html`<b class="does">${tap === 'look' ? 'Look' : 'Connect'}</b>`}`
  return tap ? html`<button type="button" class="line" data-do="${tap}" data-channel="${x.channel}">${inside}</button>` : html`<div class="line">${inside}</div>`
}
export default {
  title: 'Instagram and WhatsApp',
  async load(c) { const [list, shop] = await Promise.all([get(`${api(c)}/channels`), shopOf(c)]); return { list, owner: shop.role === 'owner' } },
  view({ data: { list, owner }, params }) {
    const next = nextOf(list), ended = list.filter(x => x.account && !x.account.on)
    return html`<div class="page ${owner && next ? 'has-foot' : ''}">${way('Settings', `/${params.shop}/settings`, { from: 'Settings' })}${titled('Instagram and WhatsApp')}<div class="two"><div class="stack">
        ${ended.map(({ channel }) => { const { name } = CHANNEL[channel]; return told('needs', 'warning-circle-fill', `${name} is not connected`, `${name} asks you to sign in again. Nothing goes out until then. What waits is kept.`) })}
        <section class="card list">${list.map(x => row(x, next, owner))}</section>
        <section class="card list"><h2>What we may do</h2><div class="line">${round('tap', 'chat-text-fill')}<b class="grow">Read messages and comments to your shop</b></div>
          <div class="line">${round('tap', 'paper-plane-tilt-fill')}<b class="grow">Send only what you tap, or words you approved</b></div></section></div>
      <div class="stack">${told('money', 'shield-check-fill', '', 'Your messages never train an AI that other shops use.')}
        <p class="small soft">${owner ? "You allow it on Meta's own page. We never see your password, and you can take it back at any time." : 'Only the owner can connect or disconnect.'}</p>
        ${owner && next && html`<div class="foot">${main(`Connect ${CHANNEL[next.channel].name}${next.account ? ' again' : ''}`, { do: 'next' })}</div>`}</div></div></div>`
  },
  do: {
    next: c => connect(c, nextOf(c.data.list).channel),
    connect: c => connect(c, c.set.channel),
    look(c) {
      const { channel } = c.set, x = c.data.list.find(l => l.channel === channel), { name, about, app, open } = CHANNEL[channel]
      openSheet({
        title: name,
        view: () => html`<div class="stack"><p><b>${x.account.name}</b></p><p class="small soft">${about}</p>${channel !== 'whatsapp' && html`<a class="quiet" href="${open()}" target="_blank" rel="noopener">Open ${app}${icon('arrow-square-out')}</a>`}
          ${c.data.owner && html`<button type="button" class="quiet stop" data-do="leave">Disconnect</button>`}</div>`,
        do: { leave: () => sure(`Disconnect ${name}?`, channel === 'whatsapp' ? 'Nothing that waits goes out, and your talks stay here. Please also end it in the WhatsApp Business app: Settings, Account, Business Platform.'
          : 'All automatic replies there are off at once, and nothing that waits goes out. Your talks stay here.', 'Disconnect', async () => { await del(`${api(c)}/${channel}`); await c.reload() }) },
      })
    },
  },
}
async function connect(c, channel) {
  const state = newKey()
  sessionStorage.setItem('connecting', JSON.stringify({ state, channel, shop: c.params.shop }))
  location.assign((await get(`${api(c)}/${channel}?state=${state}`)).url)
}

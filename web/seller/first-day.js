// From nothing to an open shop: the few things that are missing, each one tap away.
import { html, icon, pic } from '../shared/html.js'
import { tell } from '../shared/app.js'
import { post } from '../shared/net.js'
import { main, note, top } from '../shared/pieces.js'
import { api, shopOf } from './shop.js'

const TODO = [
  ['item', 'Your first item', 'A photo, a name and a price', 'items/new'], ['money', 'Where the money goes', 'Your UPI name', 'settings/money'],
  ['address', 'Where buyers pick up', 'They see it only after they have paid', 'settings/address'], ['whatsapp', 'Your WhatsApp number', 'So we can tell you about new orders', 'settings/about'],
  ['fssai', 'Your food licence', 'The FSSAI number, 14 digits. The law asks for it', 'settings/licence'],
]
export default {
  title: 'Open your shop',
  load: c => shopOf(c, true),
  view({ data: s, params }) {
    const list = TODO.filter(([key]) => key !== 'fssai' || s.food), left = s.missing.length, waiting = s.check?.status === 'waiting'
    return html`<div class="page">${top(s.status === 'draft' ? 'Open your shop' : s.name, { back: `/${params.shop}` })}
      ${s.check?.status === 'no' && note('stop', html`<b>Not yet.</b> ${s.check.reason}`)}
      ${waiting ? html`<section class="fold tap"><p class="tab">We look at it</p><div class="top"><div class="row">${pic('clock')}<div><h2>Your shop is being checked</h2></div></div>
        <p>A person looks at every new shop, so buyers can trust all of them. You get a message, usually within a day. You can go on adding items.</p></div></section>`
        : html`<p>${left ? `${list.length - left} of ${list.length} done. It does not have to be perfect.` : 'Everything is there.'}</p>`}
      <ul class="card list">${list.map(([key, title, why, to]) => { const done = !s.missing.includes(key); return html`<li><a class="line" href="/${params.shop}/${to}">
        <span class="face">${icon(done ? 'check' : 'plus')}</span><span class="grow"><b>${title}</b><small>${done ? 'Done' : why}</small></span>${icon('caret-right')}</a></li>` })}</ul>
      ${s.status === 'draft' && !waiting && main('Open my shop', { do: 'open', off: left > 0 })}</div>`
  },
  do: { open: async c => { await post(`${api(c)}/open`); await c.reload(); tell('We look at your shop now') } },
}

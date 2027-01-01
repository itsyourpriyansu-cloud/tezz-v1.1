// People who help in the shop, and what they can do.
import { html, icon } from '../shared/html.js'
import { openSheet, tell } from '../shared/app.js'
import { del, get, post } from '../shared/net.js'
import { field, letter, main, send, sure } from '../shared/pieces.js'
import { titled, way } from '../buyer/rows.js'
import { api } from './shop.js'

/** As in src/rules/rights.ts. */
const CAN = [['See and tick the calendar', true], ['Answer buyers', true], ['Stop automatic replies', true], ['See money, give it back', false], ['Close a day', false], ['Change prices', false]]
const row = p => p.role === 'owner' ? html`<div class="line">${letter(p.name ?? 'You')}<span class="grow"><b>${p.name ?? 'You'}</b><small>${p.name ? 'You, the owner' : 'The owner'}</small></span></div>`
  : html`<button type="button" class="line" data-do="one" data-id="${p.id}">${letter(p.name)}<span class="grow"><b>${p.name}</b><small>Helper, ${p.phone}</small></span>${icon('caret-right')}</button>`
export default {
  title: 'Helpers',
  load: c => get(`${api(c)}/helpers`),
  view: c => html`<div class="page has-foot">${way('Settings', `/${c.params.shop}/settings`, { from: 'Settings' })}${titled('Helpers')}<div class="two"><div class="stack">
      <section class="card list people">${c.data.map(row)}</section>
      <section class="card"><h2>What a helper can do</h2><dl class="sum">${CAN.map(([what, yes]) => html`<div><dt>${what}</dt><dd class="${yes ? 'yes' : ''}">${yes ? 'Yes' : 'No'}</dd></div>`)}</dl></section></div>
    <div class="foot">${main('Add a helper', { do: 'add' })}</div></div></div>`,
  do: {
    add: c => openSheet({
      title: 'Add a helper',
      view: () => html`<form class="stack" data-do="save">${field('name', 'Name', { most: 60 })}${field('phone', 'WhatsApp number', { type: 'tel', most: 16, more: html`inputmode="tel"` })}
        <p class="small soft">They sign in on this page with their own number. We send them nothing, so please tell them.</p>${send('Add')}</form>`,
      do: { async save(s) { await post(`${api(c)}/helpers`, s.values); s.closeSheet(); tell(`${s.values.name} can sign in now`); await c.reload() } },
    }),
    one(c) {
      const p = c.data.find(x => x.id === c.set.id)
      openSheet({
        title: p.name,
        view: () => html`<div class="stack"><p>${p.phone}</p><p class="small soft">Sees orders, chats and the calendar. Never what you earn.</p><button type="button" class="quiet stop" data-do="away">Take ${p.name} away</button></div>`,
        do: { away: () => sure(`Take ${p.name} away?`, 'They can no longer open this shop, from this second on.', 'Take away', async () => { await del(`${api(c)}/helpers/${p.id}`); await c.reload() }) },
      })
    },
  },
}

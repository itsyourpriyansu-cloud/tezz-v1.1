// People who help in the shop.
import { html } from '../shared/html.js'
import { del, get, post } from '../shared/net.js'
import { field, pill, send, sure, top } from '../shared/pieces.js'
import { api } from './shop.js'

export default {
  title: 'People who help',
  load: c => get(`${api(c)}/helpers`),
  view: c => html`<div class="page">${top('People who help', { back: `/${c.params.shop}/shop` })}
    <p class="soft">A helper sees orders, chats and the calendar. They never see what you earn, and cannot change prices or your UPI name.</p>
    <ul class="card list">${c.data.map(p => html`<li class="line"><span class="grow"><b>${p.name ?? 'You'}</b>
      <small>${p.phone}</small></span>${p.role === 'owner' ? pill('tap', 'Owner') : html`<button type="button" class="quiet" data-do="away" data-id="${p.id}" data-name="${p.name}">Take away</button>`}</li>`)}</ul>
    <form class="card" data-do="add"><h2>Add somebody</h2>${field('name', 'Name', { most: 60 })}${field('phone', 'WhatsApp number', { type: 'tel', most: 16 })}
      <p class="small soft">They sign in on this page with their own number.</p>${send('Add')}</form></div>`,
  do: {
    async add(c) { c.data.splice(0, 50, ...await post(`${api(c)}/helpers`, c.values)); c.form.reset() },
    away: c => sure(`Take ${c.set.name} away?`, 'They can no longer open this shop, from this second on.', 'Take away', async () => { await del(`${api(c)}/helpers/${c.set.id}`); await c.reload() }),
  },
}

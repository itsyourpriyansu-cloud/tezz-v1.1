// One buyer: what they ordered here, where they wrote, and a note that only the shop sees.
import { html, icon } from '../shared/html.js'
import { tell } from '../shared/app.js'
import { get, put } from '../shared/net.js'
import { field, sign } from '../shared/pieces.js'
import { ago, count, day, dayKey, month, rupees } from '../shared/words.js'
import { line, rowOf, switched, titled, told, way } from '../buyer/rows.js'
import { api, shopOf } from './shop.js'

const OPEN = ['pending_payment', 'confirmed', 'in_progress', 'ready']
const now = o => `${day(o.due, { near: false })} · ${o.state === 'pending_payment' ? 'not paid yet' : o.leftPaise > 0 ? `${rupees(o.leftPaise)} to come` : 'all paid'}`
const before = o => `${o.state === 'handed_over' ? 'Done' : 'Cancelled'}, ${day(o.due, { near: false })}${o.stars ? ` · ${o.stars} of 5 stars` : ''}`
export default {
  title: c => c.data?.b.name ?? 'Buyer',
  async load(c) { const [shop, b] = await Promise.all([shopOf(c), get(`${api(c)}/buyers/${c.params.id}`)]); return { b, owner: shop.role === 'owner' } },
  view({ data: { b, owner }, params }) {
    const at = `/${params.shop}`, open = b.list.filter(o => OPEN.includes(o.state)), done = b.list.filter(o => !OPEN.includes(o.state)), [talk, ...talks] = b.talks
    const typed = t => t.typed ? 'They typed this number themselves, so it may be somebody else' : ''
    return html`<div class="page">${way('Inbox', true, { from: 'Inbox' })}${titled(b.name)}<div class="two"><div class="stack">
        ${b.missed > 0 && html`${told('tap', 'info-fill', `${count(b.missed, 'time')} nobody came`, `${owner ? 'You may ask for the full price first. ' : ''}Only your shop sees this, no other shop.`)}
          ${owner && !b.allFirst && html`<button type="button" class="quiet" data-do="allFirst" data-on="yes">Ask for all of it first</button>`}`}
        ${!b.hears && told('needs', 'warning-circle-fill', '', `${b.name} gets no messages from us. Please call or write yourself.`)}
        ${open.length > 0 && html`<section class="card list"><h2>Open now</h2>${open.map(o => rowOf(sign('needs', 'gift-fill'), o.item, now(o), { to: `${at}/orders/${o.id}` }))}</section>`}
        ${done.length > 0 && html`<section class="card list"><h2>Before</h2>${done.map(o => rowOf(o.state === 'handed_over' ? sign('money', 'receipt-fill') : sign('', 'x'), o.item, before(o), { to: `${at}/orders/${o.id}` }))}</section>`}
        ${!b.list.length && html`<p class="soft">No orders yet.</p>`}</div>
      <div class="stack"><section class="card list"><dl class="sum">${b.since && line('With you since', month(dayKey(b.since)))}${line('Orders', b.orders)}${b.paidPaise !== undefined && html`<div class="total"><dt>Paid in all</dt><dd>${rupees(b.paidPaise)}</dd></div>`}</dl>
          ${talk && rowOf(sign('tap', 'chat-text-fill'), `Write to ${b.name}`, typed(talk) || `Last chat ${ago(talk.at)}`, { to: `${at}/inbox/${talk.id}` })}
          ${talks.map(t => rowOf(sign('', 'chat-text'), 'Another chat', typed(t) || ago(t.at), { to: `${at}/inbox/${t.id}` }))}
          ${b.phone && html`<a class="line" href="tel:${b.phone}">${sign('tap', 'phone-fill')}<span class="grow"><b>Call</b><small>Number ends in ${b.phone.slice(-4)}</small></span>${icon('caret-right')}</a>`}</section>
        ${owner && (b.allFirst || !b.missed) && html`<section class="card tight">${switched('allFirst', 'Must pay everything first', b.allFirst, html`data-change="allFirst"`)}</section>`}
        <form class="card" data-do="note">${field('note', 'A note, only for your shop', { value: b.note, most: 1000, more: html`data-change="note" placeholder="Such as: likes walnut boxes"` })}</form></div></div></div>`
  },
  do: {
    async note(c) { const note = c.values.note || null; if (note === (c.data.b.note ?? null)) return; await put(`${api(c)}/buyers/${c.params.id}/note`, { note }); c.data.b.note = note; tell('Saved') },
    async allFirst(c) { await put(`${api(c)}/buyers/${c.params.id}/all-first`, { on: c.set.on === 'yes' || Boolean(c.el.checked) }); await c.reload(); tell(c.data.b.allFirst ? 'They pay everything first, from the next order on' : 'They pay as everybody does') },
  },
}

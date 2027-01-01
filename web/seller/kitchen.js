// The list for the kitchen: what to make on one day, added up, then order by order. Made to be printed and read from a wall. No money on it.
import { html, icon, pic } from '../shared/html.js'
import { get, post } from '../shared/net.js'
import { bones, note, pill } from '../shared/pieces.js'
import { addDays, asked, COMES, day, dayKey, hours, onDay, today } from '../shared/words.js'
import { titled, way } from '../buyer/rows.js'
import { longDay } from './calendar.js'
import { api, shopOf } from './shop.js'
import { tick } from './today.js'

const chosen = c => /^\d{4}-\d\d-\d\d$/.test(c.query.get('day') ?? '') ? c.query.get('day') : today()
const EGG = { without: 'Without egg', with: 'With egg' }
const egg = e => e && html`<b class="egg ${e}">${EGG[e]}</b>`
const strip = (kind, mark, title, words, button) => html`<div class="note ${kind} strip">${icon(mark)}<p class="grow"><b>${title}</b>${words && html`<small>${words}</small>`}</p>${button}</div>`

/** One order: the hour, the tick, the exact words, and what may hurt somebody. */
const order = (c, l) => html`<section class="card cook" data-key="${l.id}"><div class="row ends"><small class="soft">${l.handover === 'courier' ? `Leaves ${day(l.due)}` : `${dayKey(l.due) === c.data.day ? '' : `${day(l.due)}, `}${hours(l.due, l.until)}`}</small>${l.done ? pill('money', 'Done') : l.late ? pill('stop', 'Late') : l.items.length === 1 && egg(l.items[0].egg)}</div>
  ${l.items.map((i, n) => html`<div class="stack tight">${n === 0 ? html`<label class="tick"><input type="checkbox" data-redraw data-change="${l.done ? 'undone' : 'made'}" data-id="${l.id}" ${l.done ? html`checked` : ''}><span><b>${i.title}${i.quantity > 1 ? ` × ${i.quantity}` : ''}</b>
      <small class="block soft">${l.buyer}. ${COMES[l.handover]}</small></span></label>` : html`<h2>${i.title}${i.quantity > 1 ? ` × ${i.quantity}` : ''}</h2>`}${(l.items.length > 1 || l.done || l.late) && egg(i.egg)}
    ${i.words ? html`<p class="exact">${i.words}</p>` : html`<p class="soft">No words</p>`}${[...Object.entries(i.picked), ...Object.entries(i.more)].filter(([, v]) => v !== EGG[i.egg]).map(([k, v]) => html`<small class="block">${asked(k)} <b>${v}</b></small>`)}${i.shelf && html`<small class="block">From the shelf</small>`}
    ${i.allergy && strip('stop', 'warning-circle-fill', i.allergy, i.clash ? `But it is made with egg. Call ${l.buyer} first` : `${l.buyer} told you so`)}</div>`)}
  ${l.steps > 1 && html`<small class="soft">Step ${l.no} of ${l.steps}: ${l.step}</small>`}${l.wish && html`<p class="small"><b>The wish:</b> ${l.wish}</p>`}${l.notes && html`<p class="small"><b>Note:</b> ${l.notes}</p>`}
  ${l.photos.length > 0 && html`<div class="wrap">${l.photos.map(p => html`<img class="photo small" src="${api(c)}/photos/${p}" alt="Photo of the wish">`)}</div>`}
  ${l.unchecked && strip('needs', 'clock-fill', l.unchecked.asked ? `${l.buyer} has not checked it yet` : `${l.buyer} was not asked yet to check it`, '', l.phone && html`<a class="quiet small" href="tel:${l.phone}">Call</a>`)}
  <a class="plain small" href="/${c.params.shop}/orders/${l.order}">Order ${l.ref}</a></section>`

export default {
  title: c => `Kitchen, ${day(chosen(c), { near: false })}`,
  load: async c => { const [d, shop] = await Promise.all([get(`${api(c)}/kitchen?day=${chosen(c)}`), shopOf(c)]); return { ...d, word: shop.food ? 'bake' : 'make' } },
  wait: () => html`<div class="page">${bones(24, 48, 60, 180)}</div>`,
  view(c) {
    const d = c.data, shop = c.params.shop, at = `/${shop}/kitchen?day=`, next = addDays(d.day, 1), plain = d.lines.filter(l => l.items.some(i => i.egg === 'without'))
    return html`<div class="page has-foot kitchen">${way('Calendar', `/${shop}/days?day=${d.day}`, { from: 'Calendar', right: html`<button type="button" class="round" data-do="print" aria-label="Print the list">${icon('printer')}</button>` })}${titled(longDay(d.day))}
      <nav class="switcher" aria-label="Which day">${[d.today, addDays(d.today, 1), addDays(d.today, 2)].map(x => html`<a href="${at}${x}" ${x === d.day ? html`aria-current="true"` : ''}>${day(x)}</a>`)}</nav>
      ${d.lines.length === 0 ? html`<section class="card empty">${pic('sparkle')}<p>Nothing to ${d.word} ${onDay(d.day)}.</p><a class="quiet" href="${at}${next}">See ${day(next)}</a></section>` : html`<div class="two"><div class="stack">${d.lines.map(l => order(c, l))}</div>
      <div class="stack first-on-phone"><section class="card"><dl class="facts"><div class="strong"><dt>To ${d.word}</dt><dd>${d.used} of ${d.holds}</dd></div>${plain.length > 0 && html`<div><dt>Without egg</dt><dd>${plain.filter(l => l.done).length} of ${plain.length} done</dd></div>`}</dl></section>
        ${d.lines.length > 1 && html`<section class="card"><h2>All together</h2><ul class="list">${d.sums.map(s => html`<li class="line"><b class="number big">${s.quantity}</b><span class="grow"><b>${s.title}</b>${egg(s.egg)}<small>${s.step}${s.done ? `, ${s.done} done` : ''}</small></span></li>`)}</ul></section>`}
        ${note('tap', 'Words and allergies show only here and inside an order, not in the calendar. A helper sees no money.', 'info-fill')}<button type="button" class="quiet" data-do="print">${icon('printer')}Print the list</button></div></div>`}</div>`
  },
  do: { print: () => print(), made: tick, undone: async c => { await post(`${api(c)}/plan/${c.set.id}/done`, { done: false }); await c.reload() } },
}

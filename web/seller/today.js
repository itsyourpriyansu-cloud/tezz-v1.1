// The first page: what waits for the seller, what is made today, and who comes today.
import { html, icon, pic } from '../shared/html.js'
import { tell } from '../shared/app.js'
import { get, post } from '../shared/net.js'
import { field, note, pill, send, sure, top } from '../shared/pieces.js'
import { ago, count, day, hours, rupees, when } from '../shared/words.js'
import { at, markDone, noticesNow } from './news.js'
import { api, shopOf } from './shop.js'

const CHANGE = { words: 'New words', hour: 'Another time', other: 'A wish' }
/** The one thing that should be done first. */
function first(d) {
  const n = noticesNow().find(x => x.tone === 'danger') ?? noticesNow().find(x => x.tone === 'needs_you' && x.event !== 'claimed')
  const fold = (kind, picture, label, title, rest) => html`<section class="fold ${kind}"><p class="tab">${label}</p><div class="top"><div class="row">${pic(picture)}
    <h2 class="grow">${title}</h2></div>${rest}</div></section>`
  if (n?.tone !== 'danger' && d.payments.length) {
    const p = d.payments[0]
    return fold('needs', 'coin', d.payments.length > 1 ? `${d.payments.length} payments to look for` : 'Look in your bank app', `${p.buyer} says ${rupees(p.paise)} is paid`, html`<p class="small">UPI number <b class="number">${p.ref}</b>, ${ago(p.at)}. Please look in your bank app, never at a screenshot.</p>
      <div class="both"><button type="button" class="quiet" data-do="money" data-id="${p.id}" data-there="">Not there</button>
        <button type="button" class="quiet" data-do="money" data-id="${p.id}" data-there="yes">${icon('check')}It is there</button></div>`)
  }
  if (!n) return ''
  return fold(n.tone === 'danger' ? 'danger' : 'needs', n.chat ? 'chat' : n.quote ? 'tag' : 'bell', n.label, n.title, html`<a class="go ${n.tone === 'danger' ? 'red' : ''}" href="${at(n)}">
    <span><b>${n.button}</b></span></a>${n.tone !== 'danger' && html`<button type="button" class="plain" data-do="done" data-id="${n.id}">${icon('check')}Mark as done</button>`}`)
}
const buyerLine = (shop, o, right) => html`<li><a class="line" href="/${shop}/orders/${o.id ?? o.order}"><span class="grow"><b>${o.item}</b>
  <small>${o.buyer}, ${o.due ? when(o) : ''}</small></span>${right}${icon('caret-right')}</a></li>`

export default {
  title: 'Today',
  async load(c) { const [shop, d] = await Promise.all([shopOf(c), get(`${api(c)}/today`)]); return { shop, ...d } },
  view(c) {
    const d = c.data, shop = c.params.shop, news = noticesNow().length, waiting = [
      d.prices.length && ['tag', `${count(d.prices.length, 'price')} to send`, `${shop}/prices`], d.changes.length && ['pencil-simple', `${d.changes[0].buyer}: ${CHANGE[d.changes[0].field]}`, `${shop}/orders/${d.changes[0].order}`],
      d.chats && ['chat-text', `${count(d.chats, 'chat')} to answer`, `${shop}/inbox?show=waiting`]].filter(Boolean)
    const nothing = !d.make.length && !d.handOver.length && !waiting.length && !d.payments.length
    return html`<div class="page has-foot wide">${top(day(d.day, { near: false }), { under: d.shop.name, right: html`<a class="round" href="/${shop}/notices" aria-label="Notices, ${news}">${icon('bell')}</a>` })}
      ${d.shop.status === 'draft' && html`<section class="fold needs"><p class="tab">First steps</p><div class="top"><div class="row">${pic('shop')}<h2>Your shop is not open yet</h2></div>
        <a class="go" href="/${shop}/open"><span><b>See what is missing</b></span></a></div></section>`}
      ${d.shop.status === 'paused' && note('needs', html`Your shop takes no new orders. <a href="/${shop}/settings/orders">Change it</a>`)}
      ${first(d)}
      ${waiting.length > 0 && html`<ul class="card list">${waiting.map(([sign, words, to]) => html`<li>
        <a class="line" href="/${to}">${icon(sign)}<b class="grow">${words}</b>${icon('caret-right')}</a></li>`)}</ul>`}
      <section class="card"><div class="row ends"><h2>Make today</h2><a class="plain small" href="/${shop}/days">All days${icon('caret-right')}</a></div>
        ${d.make.length ? html`<ul class="list">${d.make.map(w => html`<li class="line" data-key="${w.id}">
          <label class="tick"><input type="checkbox" data-change="made" data-id="${w.id}" data-redraw aria-label="${w.name}, ${w.item}, is done"></label>
          <a class="grow plain-line" href="/${shop}/orders/${w.order}"><b>${w.item}</b>
          <small>${w.name}, for ${w.buyer} on ${day(w.due)}</small></a>${w.late && pill('stop', 'Late')}</li>`)}</ul>` : html`<p class="soft">Nothing to make today.</p>`}</section>
      <section class="card"><h2>Hand over today</h2>${d.handOver.length ? html`<ul class="list">${d.handOver.map(o => html`<li>
        <a class="line" href="/${shop}/orders/${o.id}"><b class="number together">${o.handover === 'courier' ? 'Courier' : hours(o.due, o.due)}</b><span class="grow"><b>${o.item}</b>
        <small>${o.buyer}</small></span>${o.leftPaise > 0 ? pill('needs', `${rupees(o.leftPaise)} left`) : pill('money', 'Paid')}</a></li>`)}</ul>` : html`<p class="soft">Nobody comes today.</p>`}</section>
      ${d.notCollected.length > 0 && html`<section class="card"><h2>Not collected</h2><ul class="list">${d.notCollected.map(o => buyerLine(shop, o))}</ul></section>`}
      ${d.sendBack.length > 0 && html`<section class="card"><h2>Send money back</h2><p class="small soft">From your own UPI app, to the number of the buyer.</p>
        <ul class="list">${d.sendBack.map(r => html`<li class="line"><span class="grow"><b>${rupees(r.paise)}</b><small>${r.buyer}, ${r.phone}</small></span>
        <button type="button" class="quiet" data-do="sent" data-id="${r.id}" data-words="${rupees(r.paise)} to ${r.buyer}">I sent it</button></li>`)}</ul></section>`}
      ${d.waitingForBuyers.length > 0 && html`<section class="card"><h2>You asked, they think</h2><ul class="list">${d.waitingForBuyers.map(q => html`<li>
        <a class="line" href="/${shop}/orders/${q.order}"><span class="grow"><b>${q.buyer}</b>
        <small>${day(q.due)} instead? Asked ${ago(q.at)}</small></span>${icon('caret-right')}</a></li>`)}</ul></section>`}
      ${nothing && d.shop.status === 'live' && html`<div class="empty">${pic('day-done')}<h2>All done for now</h2></div>`}
      <form class="card" data-do="note">${field('title', 'Something to remember', { most: 120 })}${send('Put on my list')}<a class="plain small" href="/${shop}/days">See my list</a></form></div>`
  },
  do: {
    async money(c) {
      if (!c.set.there) return sure('The money is not there?', 'The buyer hears that you could not find it, and can try again. The day stays kept for 30 minutes.', 'Not there', async () => { await post(`${api(c)}/payments/${c.set.id}/answer`, { there: false }); await c.reload() })
      await post(`${api(c)}/payments/${c.set.id}/answer`, { there: true })
      await c.reload()
      tell('Counted as paid')
    },
    done: c => markDone(noticesNow().find(n => n.id === c.set.id)),
    made: tick,
    sent: c => sure('Did you send it?', `${c.set.words}. The buyer hears that it is on its way.`, 'Yes, I sent it', async () => { await post(`${api(c)}/refunds/${c.set.id}/sent`); await c.reload() }, { colour: 'green' }),
    async note(c) { await post(`${api(c)}/tasks`, { title: c.values.title, day: c.data.day }); c.form.reset(); tell('It is on your list for today') },
  },
}
/** A step is finished. Ten seconds to take it back. */
export async function tick(c) {
  const path = `${api(c)}/plan/${c.set.id}/done`, { allDone, order } = await post(path, { done: true })
  await c.reload()
  tell(allDone ? 'All steps are done. Tell the buyer on the order page when it is ready' : 'Done', () => post(path, { done: false }))
  return order
}

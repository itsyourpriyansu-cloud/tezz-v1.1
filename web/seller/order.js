// One order from the shop's side: what was agreed, what to do next, and what to ask the buyer.
import { html, icon, pic } from '../shared/html.js'
import { tell } from '../shared/app.js'
import { get, post } from '../shared/net.js'
import { note, pill, stars, top } from '../shared/pieces.js'
import { asked, ago, day, hours, rupees, stateColour, when } from '../shared/words.js'
import { act, cashSheet, moreSheet, photoSheet, handSheet, backSheet, dateSheet, priceSheet, replySheet } from './order-do.js'
import { STATE } from './orders.js'
import { api, shopOf } from './shop.js'

const WISH = { words: 'New words', hour: 'Another time', other: 'Something else' }
const STORY = {
  cash: d => `Cash ${d.paise ? rupees(d.paise) : ''}`, date_agreed: d => `New date, agreed: ${day(d.to)}`, date_asked: d => `Asked for ${day(d.to)}`, date_yes: () => 'Yes to the new date', date_no: () => 'Keeps the old date',
  date_cancel: () => 'Cancelled instead of a new date', design: d => `Design shown${d.words ? `: ${d.words}` : ''}`, design_yes: () => 'Design is right', design_no: d => `Design should change${d.words ? `: ${d.words}` : ''}`,
  photo: () => 'Photo of the finished order', price_asked: d => `Asked for a new price${d.paise ? `: ${rupees(d.paise)}` : ''}`, price_yes: () => 'Yes to the new price', price_no: () => 'Keeps the old price',
  change_yes: d => `Your yes: ${d.becomes ?? 'the new time'}`, change_no: () => 'Your no to a change', checked: () => 'Looked at everything, all right', problem: d => `Something is wrong: ${d.words ?? ''}`, ill: d => `Somebody feels ill: ${d.words ?? ''}`,
  part_back: d => `Money back ${d.paise ? rupees(d.paise) : ''}`, rest_paid: () => 'Paid the rest', words: d => `New words: ${d.becomes ?? ''}`, state: d => STATE[d.to] ?? 'Changed',
}
const WHO = { shop: 'Shop', buyer: 'Buyer', app: 'App', desk: 'Our team' }

/** What to do next, in the folder. */
function next(o, c) {
  const fold = (kind, picture, label, title, rest) => html`<section class="fold ${kind}"><p class="tab">${label}</p><div class="top"><div class="row">${pic(picture)}
    <h2 class="grow">${title}</h2></div>${rest}</div></section>`
  const go = (words, act, extra) => html`<button type="button" class="go" data-do="${act}" ${extra}>
    <span><b>${words}</b></span></button>`, x = o.questions.change, claimed = o.money?.payments.find(p => p.status === 'claimed')
  if (claimed) return fold('needs', 'coin', 'Look in your bank app', `${rupees(claimed.paise)}, is it there?`, html`<p class="small">UPI number <b class="number">${claimed.ref}</b></p>
    <div class="both"><button type="button" class="quiet" data-do="money" data-id="${claimed.id}">Not there</button>
    <button type="button" class="quiet" data-do="money" data-id="${claimed.id}" data-there="yes">It is there</button></div>`)
  if (x) return fold('needs', 'envelope', WISH[x.field], x.field === 'hour' ? `${day(x.due)}, ${hours(x.due, x.due)} instead?` : x.becomes, html`<div class="both">
    <button type="button" class="quiet" data-do="wish" data-id="${x.id}">Not possible</button><button type="button" class="quiet" data-do="wish" data-id="${x.id}" data-yes="yes">Yes, we do it</button></div>`)
  if (o.questions.date) return fold('tap', 'calendar', `Asked ${ago(o.questions.date.at)}`, `${day(o.questions.date.due)} instead?`, html`<p class="small soft">${o.buyer.name} has not answered. Until then it stays ${when(o)}.</p>`)
  if (o.questions.price) return fold('tap', 'tag', 'You asked', `${rupees(o.questions.price.totalPaise)} instead?`, html`<p class="small soft">${o.buyer.name} has not answered. Until then the old price counts.</p>`)
  if (o.state === 'pending_payment') return fold('needs', 'clock', 'Waiting for payment', 'The day is kept', html`<p class="small soft">If nobody pays by ${hours(o.payUntil, o.payUntil)}, the day is free again.</p>`)
  if (o.state === 'confirmed' && o.design && !o.design.ok) return fold('needs', 'envelope', 'First the design', 'The buyer wants to see it', go('Show a design', 'design'))
  if (o.state === 'confirmed') return fold('tap', 'calendar', 'Booked', when(o), go('I start now', 'step', html`data-to="in_progress"`))
  if (o.state === 'in_progress') return fold('tap', 'calendar', 'In work', when(o), go('It is ready', 'readyNow'))
  if (o.state === 'ready' && o.leftPaise > 0) return fold('needs', 'coin', 'Ready, but not paid', `${rupees(o.leftPaise)} left`, html`<p class="small soft">The buyer can pay on their page, or give you cash.</p>${c.data.owner && go('I got cash', 'cash')}`)
  if (o.state === 'ready' && o.handover === 'courier') return fold('buyer', 'parcel', 'Ready', 'Send it', go('It is on its way', 'hand'))
  if (o.state === 'ready') return fold('buyer', 'gift', 'Ready', 'Somebody comes for it', go('Hand it over', 'hand'))
  return ''
}

export default {
  title: c => c.data ? `Order ${c.data.o.ref}` : 'Order',
  async load(c) { const [shop, o] = await Promise.all([shopOf(c), get(`${api(c)}/orders/${c.params.id}`)]); return { shop, o, owner: shop.role === 'owner' } },
  view(c) {
    const { o, owner } = c.data, m = o.money, shop = c.params.shop, allergy = o.items.flatMap(i => Object.entries(i.answers)).find(([k]) => /allerg/i.test(k))?.[1]
    return html`<div class="page wide">${top(o.buyer.name, { back: `/${shop}/orders`, under: `Order ${o.ref}`, right: html`<button type="button" class="round" data-do="chat" aria-label="Write to ${o.buyer.name}">${icon('chat-text')}</button>` })}
      ${allergy && note('stop', html`<b>Allergy:</b> ${allergy}`)}${next(o, c)}
      <section class="card"><div class="row ends"><h2>What</h2>${pill(stateColour(o.state), o.stage)}</div><ul class="list">${o.items.map(i => html`<li class="line">
        <div class="grow"><b>${i.title}${i.quantity > 1 ? ` × ${i.quantity}` : ''}</b>
        ${Object.entries(i.answers).map(([k, v]) => html`<small>${asked(k)} <b>${v}</b></small>`)}</div>${i.pricePaise !== undefined && html`<span class="number">${rupees(i.pricePaise * i.quantity)}</span>`}</li>`)}</ul>
        ${o.wish && html`<p class="small"><b>The wish:</b> ${o.wish}</p>`}${o.wishPhotos.length > 0 && html`<div class="wrap">${o.wishPhotos.map(p => html`<a href="${api(c)}/photos/${p}" target="_blank"><img class="photo small" src="${api(c)}/photos/${p}" alt="Picture from the buyer"></a>`)}</div>`}
        ${o.notes && o.notes !== o.wish && html`<p class="small"><b>Note:</b> ${o.notes}</p>`}</section>
      <section class="card"><h2>When and how</h2><p><b>${when(o)}</b></p>${o.shipTo && html`<p>${o.shipTo.name}, ${o.shipTo.address}, ${o.shipTo.city} ${o.shipTo.pincode}</p>`}${o.tracking && html`<p class="small">Parcel number ${o.tracking}</p>`}
        ${o.checkedByBuyer && html`<p class="small soft">${icon('check')} The buyer looked at everything once more.</p>`}<div class="wrap">
          <a class="quiet" href="tel:${o.buyer.phone}">${icon('phone')}Call</a><button type="button" class="quiet" data-do="print">${icon('printer')}Print the slip</button></div></section>
      ${o.work.length > 0 && html`<section class="card"><h2>Steps</h2>
        <ul class="list">${o.work.map(w => html`<li class="line">${icon(w.done ? 'check-circle' : 'clock')}<b class="grow">${w.name}</b><small>${day(w.day)}</small></li>`)}</ul>
        ${o.work.some(w => !w.done) && html`<a class="plain small" href="/${shop}/days?day=${o.work.find(w => !w.done).day}">Move it in the calendar</a>`}</section>`}
      ${m && html`<section class="card"><h2>Money</h2><dl class="sum"><div><dt>Together</dt><dd>${rupees(m.totalPaise)}</dd></div>
        <div><dt>Paid by UPI</dt><dd>${rupees(m.paidPaise)}</dd></div>${m.cashPaise > 0 && html`<div><dt>Cash</dt><dd>${rupees(m.cashPaise)}</dd></div>`}
        <div class="total"><dt>Left</dt><dd>${rupees(o.leftPaise)}</dd></div></dl>
        ${o.state === 'handed_over' && m.payments.some(p => p.status === 'paid' && !p.refund) && html`<button type="button" class="quiet" data-do="back">Give some money back</button>`}</section>`}
      ${o.review && html`<section class="card"><h2>Review</h2>${stars(o.review.stars)}
        <p>${o.review.words}</p>${o.review.reply ? html`<p class="small soft"><b>You:</b> ${o.review.reply}</p>` : owner && html`<button type="button" class="quiet" data-do="reply">Answer it</button>`}</section>`}
      ${o.cancelReason && note('stop', `Cancelled: ${o.cancelReason}`)}
      ${['confirmed', 'in_progress'].includes(o.state) && html`<div class="both">
        <button type="button" class="quiet" data-do="date">${icon('calendar-blank')}Another day</button>${owner ? html`<button type="button" class="quiet" data-do="price">${icon('currency-inr')}New price</button>` : ''}</div>`}
      ${owner && o.leftPaise > 0 && ['confirmed', 'in_progress'].includes(o.state) && html`<button type="button" class="quiet" data-do="cash">I got cash</button>`}
      ${owner && ['pending_payment', 'confirmed', 'in_progress', 'ready'].includes(o.state) && html`<button type="button" class="quiet stop" data-do="more">End this order</button>`}
      ${o.story.length > 0 && html`<section class="card"><h2>What happened</h2><ol class="list small">${o.story.map(e => html`<li class="line"><span class="grow"><b>${(STORY[e.kind] ?? (() => e.kind))(e.data ?? {})}</b>
        <small>${e.person ?? WHO[e.who] ?? ''}</small></span>${e.photo && html`<a href="${api(c)}/photos/${e.photo}" target="_blank"><img class="photo small" src="${api(c)}/photos/${e.photo}" alt="Photo"></a>`}<small>${ago(e.at)}</small></li>`)}</ol></section>`}
    </div>`
  },
  do: {
    chat: async c => c.go(`/${c.params.shop}/inbox/${(await post(`${api(c)}/orders/${c.params.id}/chat`)).id}`),
    step: c => act('step', { to: c.set.to })(c), readyNow: photoSheet('step'), design: photoSheet('design'),
    hand: handSheet, cash: cashSheet, date: dateSheet, price: priceSheet, more: moreSheet, back: backSheet, reply: replySheet,
    wish: c => act('change', { question: c.set.id, yes: !!c.set.yes })(c),
    print: () => print(),
    async money(c) { await post(`${api(c)}/payments/${c.set.id}/answer`, { there: !!c.set.there }); await c.reload(); tell(c.set.there ? 'Counted as paid' : 'The buyer hears about it and can try again') },
  },
}

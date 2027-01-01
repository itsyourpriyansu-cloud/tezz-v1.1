// One order behind its private link: what comes next, paying, and every question between buyer and shop.
import { html, icon, pic } from '../shared/html.js'
import { listen, openSheet, tell } from '../shared/app.js'
import { get, post } from '../shared/net.js'
import { choose, copy, field, note, photoPicker, photoTaps, send, stars, sure, top } from '../shared/pieces.js'
import { asked, clockHour, day, dayKey, hours, rupees, when } from '../shared/words.js'
import { payCard, refField } from './pay.js'

const at = c => `/api/o/${c.params.link}`
/** Sends one thing and shows the order as it is then. */
const act = (path, body) => async c => { c.data.order = await post(`${at(c)}/${path}`, typeof body === 'function' ? body(c) : body) }
const STEPS = [['confirmed', 'Booked'], ['in_progress', 'Being made'], ['ready', 'Ready'], ['handed_over', 'With you']]

function steps(o) {
  const now = STEPS.findIndex(([s]) => s === o.state)
  return now < 0 ? '' : html`<ol class="steps">${STEPS.map(([, words], i) => html`<li class="${i < now ? 'past' : i === now ? 'now' : ''}" ${i === now ? html`aria-current="step"` : ''}>${i === now && i < 3 ? o.stage : words}</li>`)}</ol>`
}
/** The one most important thing, in the folder. */
function news(o, c) {
  const fold = (kind, picture, label, title, rest) => html`<section class="fold ${kind}"><p class="tab">${label}</p>
    <div class="top"><div class="row">${pic(picture)}<div class="grow"><h2>${title}</h2></div></div>${rest}</div></section>`
  const q = o.questions
  if (o.state === 'pending_payment') return payCard(o, c)
  if (o.state === 'expired' && o.paymentBeingChecked) return fold('tap', 'clock', 'Being checked', `${o.shop.name} looks for your payment`, html`<p>A person looks, so it can take a while. If the day is still free, it is yours. Otherwise the money comes back to you. Please do not pay again.</p>`)
  if (o.state === 'expired') return fold('', 'clock', 'This order is over', 'It was not paid in time', html`<p>The day is free for others again.</p>${o.can.claim && html`<form class="stack" data-do="paid"><p>Have you paid already? Then tell us. If the day is still free, it is yours, and otherwise the money comes back to you.</p>
      ${refField()}${send('I have paid')}</form>`}<a class="go" href="/${o.shop.handle}"><span><b>Order again</b></span></a>`)
  if (o.state === 'cancelled') return fold('stop', 'receipt', 'Cancelled', 'This order is cancelled', o.cancelReason && html`<p>${o.cancelReason}</p>`)
  if (q.date) return fold('needs', 'calendar', `${o.shop.name} asks you`, `${day(q.date.due, { near: false })} instead?`, html`<p>${o.handover === 'courier' ? '' : `At ${hours(q.date.due, q.date.until)}. `}${q.date.reason ?? ''}</p>
    <p class="small soft">You decide. If you say no, or nothing, it stays ${when(o)}. Please answer before ${hours(q.date.endsAt, q.date.endsAt)} on ${day(q.date.endsAt)}.</p>
    <div class="both"><button type="button" class="quiet" data-do="dateYes" data-id="${q.date.id}">Yes, that is fine</button>
      <button type="button" class="quiet" data-do="dateNo" data-id="${q.date.id}">No, keep my day</button></div>
    ${q.date.canCancel && html`<button type="button" class="quiet stop" data-do="dateCancel" data-id="${q.date.id}">Cancel, and all my money back</button>`}`)
  if (q.price) return fold('needs', 'tag', `${o.shop.name} asks you`, `A new price: ${rupees(q.price.totalPaise)}`, html`<p>${q.price.reason}</p>
    <p class="small soft">Until now it is ${rupees(o.money.totalPaise)}. It only changes if you say yes.</p>
    <div class="both"><button type="button" class="quiet" data-do="priceYes" data-id="${q.price.id}">Yes, ${rupees(q.price.totalPaise)}</button>
      <button type="button" class="quiet" data-do="priceNo" data-id="${q.price.id}">No</button></div>`)
  if (q.design) return fold('needs', 'envelope', 'Your design is here', 'Is this right?', html`<img class="photo" src="${at(c)}/photos/${q.design.photo}" alt="The design">
    <p>${q.design.words}</p><p class="small soft">${o.shop.name} starts only after your yes.</p>
    <div class="both"><button type="button" class="quiet" data-do="designYes" data-id="${q.design.id}">Yes, make it</button>
      <button type="button" class="quiet" data-do="designNo" data-id="${q.design.id}">Change something</button></div>`)
  if (o.code) return fold('buyer', 'gift', 'Ready', 'Your order is ready', html`<p>Say this code when you collect it. ${o.handover === 'buyer_cab' ? 'Your driver needs it too.' : ''}</p>
    <p class="pass">${o.code}</p>`)
  if (o.state === 'handed_over') return fold('money', 'gift-open', o.stage, o.handover === 'courier' ? 'Your parcel is on its way' : 'We hope you love it', html`${o.tracking && html`<p>Parcel number <b>${o.tracking}</b></p>`}`)
  if (o.can.check) return fold('needs', 'bell', 'One last look', 'Is everything right?', html`<p>Please read the words and the day below once more.</p>
    <button type="button" class="go green" data-do="allRight"><span><b>All right</b></span></button>`)
  return fold('tap', 'calendar', 'Booked', when(o), o.state === 'ready' && o.money.leftPaise > 0 ? html`<p>It is ready. Please pay the rest, then you get the code to collect it.</p>` : html`<p>${o.shop.name} has it in their plan.</p>`)
}
const CHANGED = { words: 'New words', hour: 'Another time', other: 'Your wish' }, ANSWERED = { asked: 'waiting for the shop', yes: 'agreed', no: 'not possible', ended: 'over' }
const BACK = {
  cancelled: 'because the order was cancelled', too_late: 'because it came too late', other_amount: 'because it was another amount', paid_twice: 'because it was paid twice',
  not_collected: 'because it was not collected', part: 'as agreed with the shop',
}

export default {
  title: c => c.data?.order ? `Order ${c.data.order.ref}` : 'Your order',
  load: async c => ({ order: await get(at(c)) }),
  live: (c, again) => listen(`kind=order&link=${c.params.link}`, again),
  view(c) {
    const o = c.data.order, m = o.money, live = ['confirmed', 'in_progress', 'ready'].includes(o.state)
    return html`<div class="page">${top(o.shop.name, { back: `/${o.shop.handle}`, under: `Order ${o.ref}`, right: html`<button type="button" class="round" data-do="chat" aria-label="Write to ${o.shop.name}">${icon('chat-text')}</button>` })}
      ${news(o, c)}${live && steps(o)}
      ${live && m.leftPaise > 0 && payCard(o, c)}
      ${o.refunds.map(r => note(r.status === 'failed' ? 'needs' : 'money', `${rupees(r.paise)} ${r.status === 'sent' ? `went back to you on ${day(r.sentAt)}` : 'is going back to you'}, ${BACK[r.why] ?? ''}.${r.status === 'sent' ? ' Your bank may need some days to show it.' : ''}`))}
      ${o.can.review && html`<form class="card" data-do="review"><h2>How was it?</h2>
        <div class="stars" role="group" aria-label="Stars">${[1, 2, 3, 4, 5].map(n => html`<button type="button" class="${n <= (c.ui.stars ?? 0) ? '' : 'off'}" data-do="star" data-n="${n}" aria-label="${n} stars" aria-pressed="${String(n === c.ui.stars)}">${icon('star-fill')}</button>`)}</div>
        ${c.ui.stars && html`${field('words', 'Tell others', { long: true, most: 1000, must: false })}${send('Send')}`}</form>`}
      ${o.review && html`<section class="card">${stars(o.review.stars)}<p>${o.review.words}</p>${o.review.reply && html`<p class="small soft"><b>${o.shop.name}:</b> ${o.review.reply}</p>`}</section>`}
      <section class="card"><h2>What you ordered</h2><ul class="list">${o.items.map(i => html`<li class="line">${i.photo && html`<img class="photo small" src="/api/photos/${i.photo}?small" alt="">`}<div class="grow"><b>${i.title}${i.quantity > 1 ? ` × ${i.quantity}` : ''}</b>
        ${Object.entries(i.answers).map(([k, v]) => html`<small>${asked(k)} <b>${v}</b></small>`)}</div>
          <span class="number">${rupees(i.pricePaise * i.quantity)}</span></li>`)}</ul>${o.notes && html`<p class="small"><b>Your note:</b> ${o.notes}</p>`}</section>
      <section class="card"><h2>${o.handover === 'courier' ? 'Where it goes' : 'When and where'}</h2><p><b>${when(o)}</b></p>
        ${o.handover === 'courier' ? html`<p>${o.shipTo.name}, ${o.shipTo.address}, ${o.shipTo.city} ${o.shipTo.pincode}</p>` : o.address ? html`<p>${o.address.address}</p>${o.address.note && html`<p class="small soft">${o.address.note}</p>`}
          ${o.address.map && html`<a class="quiet" href="${o.address.map}" target="_blank" rel="noopener">${icon('map-pin')}Open the map</a>`}` : html`<p class="small soft">You see the address as soon as the first payment is there.</p>`}</section>
      <section class="card"><h2>Money</h2><dl class="sum"><div><dt>Together</dt><dd>${rupees(m.totalPaise)}</dd></div>${m.paidPaise + m.cashPaise > 0 && html`<div><dt>Paid</dt><dd>${rupees(m.paidPaise + m.cashPaise)}</dd></div>`}
        ${live && html`<div class="total"><dt>Left</dt><dd>${rupees(m.leftPaise)}</dd></div>`}</dl>${['pending_payment', 'confirmed'].includes(o.state) && html`<p class="small soft">${o.cancelRule}</p>`}</section>
      ${o.changes.length > 0 && html`<section class="card"><h2>What you changed</h2><ul class="list small">${o.changes.map(x => html`<li class="line">
        <span class="grow"><b>${CHANGED[x.field]}</b><br>${x.field === 'hour' ? `${day(x.due)}, ${hours(x.due, x.due)}` : x.becomes}</span>
        <span class="soft">${ANSWERED[x.status]}</span></li>`)}</ul></section>`}
      ${(live || o.state === 'handed_over') && updates(o)}
      <div class="stack">${o.can.change && html`<button type="button" class="quiet" data-do="change">${icon('pencil-simple')}Change something</button>`}${o.can.report && html`<button type="button" class="quiet" data-do="report">${icon('warning')}Something is wrong</button>`}
        ${o.can.cancel && html`<button type="button" class="quiet stop" data-do="cancel">Cancel this order</button>`}</div>
      ${o.can.cancel || o.state !== 'confirmed' ? '' : html`<p class="small soft">Cancelling for free is over. Please write to ${o.shop.name} if something happened.</p>`}
    </div>`
  },
  do: {
    ...payCard.do,
    chat: async c => c.go((await post(`${at(c)}/chat`)).link),
    dateYes: act('date', c => ({ question: c.set.id, answer: 'yes' })), dateNo: act('date', c => ({ question: c.set.id, answer: 'no' })),
    dateCancel: c => sure('Cancel this order?', 'The order ends, and all your money goes back to you.', 'Cancel, money back', () => act('date', { question: c.set.id, answer: 'cancel' })(c)),
    priceYes: act('price', c => ({ question: c.set.id, yes: true })), priceNo: act('price', c => ({ question: c.set.id, yes: false })),
    designYes: act('design', c => ({ design: Number(c.set.id), yes: true })),
    designNo: c => openSheet({ title: 'What should be different?', view: () => html`<form class="stack" data-do="send">${field('text', 'In your words', { long: true, most: 500 })}
      ${send('Send')}</form>`,
      do: { send: async x => { await act('design', { design: Number(c.set.id), yes: false, text: x.values.text })(c); x.closeSheet() } } }),
    allRight: act('all-right', {}),
    star: c => { c.ui.stars = Number(c.set.n) },
    review: act('review', c => ({ stars: c.ui.stars, words: c.values.words || undefined })),
    cancel: c => sure('Cancel this order?', c.data.order.cancelRule, 'Cancel the order', v => act('cancel', { reason: v.reason || undefined })(c), { ask: 'Why? The shop would like to know.' }),
    change: changeSheet, report: reportSheet,
    async askCode(c) { c.ui.ask = (await post(`${at(c)}/updates/code`)).ask; openSheet({ title: 'The code from WhatsApp', view: () => html`<form class="stack" data-do="allow">
      <p>We sent six digits to your number that ends in ${c.data.order.phoneEnds}.</p>
      ${field('code', 'Code', { most: 6, more: html`inputmode="numeric" autocomplete="one-time-code"` })}
        ${send('Yes, write to me')}</form>`, do: { allow: async x => { await act('updates', { ask: c.ui.ask, code: x.values.code })(c); x.closeSheet(); tell('You get a message when something changes') } } }) },
    noUpdates: async c => { await fetch(`${at(c)}/updates`, { method: 'DELETE' }); await c.reload() },
    copyLink: () => copy(location.href, tell),
  },
}
const updates = o => html`<section class="card"><h2>So you do not miss it</h2>${o.updates ? html`<p class="small">You get a WhatsApp message when something changes.</p>
  <button type="button" class="quiet" data-do="noUpdates">Stop the messages</button>`
  : html`<p class="small">This page always shows how things are. Keep the link, or let us write to you on WhatsApp.</p><div class="wrap">
    <button type="button" class="quiet" data-do="askCode">${icon('whatsapp-logo')}Write to me</button><button type="button" class="quiet" data-do="copyLink">${icon('copy')}Copy the link</button></div>`}</section>`

function changeSheet(c) {
  const o = c.data.order
  openSheet({
    title: 'Change something', ui: { field: 'words' },
    view: ({ ui }) => html`<form class="stack" data-do="send">
      ${choose('field', 'What?', [['words', 'The words on it'], ...(o.handover === 'courier' ? [] : [['hour', 'The time']]), ['other', 'Something else']], ui.field, { redraw: 'what' })}
      ${ui.field === 'words' ? html`${o.items.length > 1 && choose('item', 'On which one?', o.items.map((i, n) => [n, i.title]), 0)}
        ${field('text', 'The new words', { most: 120, hint: 'Exactly as they should be written. They count at once.' })}`
        : ui.field === 'hour' ? html`<label class="field"><span>New time on ${day(o.due, { near: false })}</span><select name="hour">${(c.ui.hours ?? []).map(h => html`<option value="${h}">${clockHour(h)}</option>`)}</select></label><p class="small soft">${o.shop.name} has to say yes first.</p>`
        : html`${field('text', 'What should be different?', { long: true, most: 500 })}<p class="small soft">${o.shop.name} has to say yes first.</p>`}
          ${send(ui.field === 'words' ? 'Change the words' : 'Ask the shop')}</form>`,
    do: {
      async what(x) {
        x.ui.field = x.el.value
        if (x.ui.field === 'hour' && !c.ui.hours) c.ui.hours = (await get(`/api/shop/${o.shop.handle}/days?from=${dayKey(o.due)}&days=1`))[0]?.hours ?? []
      },
      async send(x) {
        const { field: what, text, hour, item } = x.values
        await act('change', what === 'hour' ? { field: what, day: dayKey(o.due), hour } : { field: what, text, ...(what === 'words' && item ? { item: Number(item) } : {}) })(c)
        x.closeSheet()
        tell(what === 'words' ? 'The new words are with the shop' : 'We have asked the shop')
      },
    },
  })
}
function reportSheet(c) {
  openSheet({
    title: 'Something is wrong', ui: { photos: [] },
    view: ({ ui }) => html`<form class="stack" data-do="send"><label class="tick"><input type="checkbox" name="ill" data-change="ill"><span>Somebody feels ill after eating it</span></label>
      ${ui.ill && note('stop', html`Please get medical help first. In an emergency call <a href="tel:112"><b>112</b></a>.`)}${field('text', 'What happened?', { long: true, most: 1000 })}
        ${photoPicker(ui.photos, 1)}${send('Tell the shop')}</form>`,
    do: {
      ...photoTaps(() => `/api/shop/${c.data.order.shop.handle}/photos`), ill: x => { x.ui.ill = x.el.checked },
      send: async x => { await act('report', { ill: x.values.ill, text: x.values.text, photo: x.ui.photos[0]?.id })(c); x.closeSheet(); tell(`${c.data.order.shop.name} knows about it now`) },
    },
  })
}

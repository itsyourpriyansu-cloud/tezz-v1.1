// "Check and pay": the order once more, and paying straight to the shop by UPI. The page says "paid" only when the shop has seen the money.
import { html, icon } from '../shared/html.js'
import { go, tell } from '../shared/app.js'
import { post } from '../shared/net.js'
import { copy, field, send, sign } from '../shared/pieces.js'
import { day, hour, rupees, when } from '../shared/words.js'
import { amount, answersOf, api, getsIt, wordsOf, yours } from './order-parts.js'
import { cancelWords, foot, line, minus, titled, told, way } from './parts.js'
import { placedAs, saveBag } from './store.js'

/** Inside Instagram and Facebook some phones cannot open a payment app, and say nothing about it. */
const inside = /Instagram|FBAN|FBAV/.test(navigator.userAgent)
const refField = shop => field('ref', 'UPI reference number', { most: 20, more: html`inputmode="numeric" autocomplete="off" placeholder="12 digits, from your UPI app"`, hint: `${shop} looks for it in the bank app, then your order is booked.` })
const slim = (o, title, rest) => html`<div class="page narrow has-foot">${way(o.shop.name, `/${o.shop.handle}`)}${titled(title)}${rest}</div>`

/** Somebody at the shop looks for the money. */
const looking = (c, o, paise, s) => slim(o, `${o.shop.name} is looking for it`, html`${told('tap', 'clock-fill', '', `${o.shop.name} is looking for your payment in the bank app. This page changes by itself. Please do not pay again.`)}${amount(o, paise)}
  ${told('money', 'check-circle-fill', '', o.state === 'expired' ? 'You can close this page. If the day is still free, it is yours. Otherwise the money comes back to you.'
    : 'You can close this page. We keep your day while we check.')}
  ${c.ui.see ? yours(c, s) : html`<button type="button" class="quiet" data-do="see">See my order</button>`}`)
const notFound = (o, paise) => slim(o, 'Your payment was not found', html`${told('needs', 'warning-circle-fill', '', `${o.shop.name} could not find your payment with the number ${o.notFound}. Check the reference number. Message the shop before you pay again.`)}${amount(o, paise)}
  <div class="foot"><div class="stack close-by"><button type="button" class="go" data-do="bill"><span><b>Open the payment again</b></span></button><button type="button" class="quiet" data-do="chat">Message ${o.shop.name}</button></div></div>`)

const upi = (c, o, bill) => html`<section class="card"><h2>Pay ${rupees(bill.paise)} to ${o.shop.name}</h2>
  ${c.ui.qr && html`<svg class="qr" viewBox="0 0 ${c.ui.qr.size} ${c.ui.qr.size}" role="img" aria-label="Code to scan, for ${rupees(bill.paise)} to ${bill.upi}"><path d="${c.ui.qr.path}"/></svg><p class="small soft">Scan this with the payment app on your phone, or type the name.</p>`}
  <div class="row"><div class="grow"><b>${bill.upi}</b><small class="block">Use any UPI app</small></div><button type="button" class="quiet small" data-do="copyUpi">Copy</button></div>
  ${!c.ui.qr && bill.link && html`<a class="quiet" href="${bill.link}" target="_top">${icon('arrow-square-out')}Open my payment app</a>`}
  ${inside && told('needs', 'warning-circle-fill', '', 'No payment app opened? Tap the three dots on top, choose "Open in browser", and try again there.')}${refField(o.shop.name)}</section>`
const before = (o, s) => html`<section class="card"><h2>Before you pay</h2><ul class="stack small before"><li class="row">${sign('money', 'arrow-u-up-left')}<p>${cancelWords(s?.cancelHours)}</p></li>
  ${o.handover !== 'courier' && html`<li class="row">${sign('needs', 'clock-fill')}<p>If you do not come, the shop decides how much of your money it gives back.</p></li>`}<li class="row">${sign('money', 'shield-check-fill')}<p>If the shop cancels, you get everything back.</p></li></ul></section>`
const exactly = (c, o, s) => {
  const words = wordsOf(o, s)
  return html`<section class="card">${words.length > 0 && html`<div class="exactly"><p class="small soft">We write exactly this:</p>${words.map(w => html`<p class="large">${w}</p>`)}</div>`}
    <dl class="sum small">${o.items.map(i => line('Item', `${i.quantity > 1 ? `${i.quantity} × ` : ''}${i.title}`))}${answersOf(o, s, false).map(([k, v]) => line(k.replace(/\?$/, ''), v))}${o.notes && line('Your note', o.notes)}${line('Day', when(o))}${line('You get it', getsIt(o, s))}
      ${o.shipTo && line('To', `${o.shipTo.address}, ${o.shipTo.city} ${o.shipTo.pincode}`)}</dl>
    ${o.state === 'pending_payment' && !o.notFound && placedAs(location.pathname) && html`<button type="button" class="plain" data-do="edit">Go back and edit</button>`}</section>`
}

/** True when the page of this order is about paying and nothing else. */
export const isPaying = (o, c) => ['pending_payment', 'expired'].includes(o.state) || !!c.ui.bill && o.can.pay
export function payPage(c, s) {
  const o = c.data.order, m = o.money, first = ['pending_payment', 'expired'].includes(o.state),
    paise = first ? m.advancePaise : m.leftPaise, bill = c.ui.bill?.paise === paise && o.can.pay ? c.ui.bill : undefined
  if (o.paymentBeingChecked) return looking(c, o, paise, s)
  if (o.notFound && !bill && o.can.pay) return notFound(o, paise)
  const over = o.state === 'expired' || first && new Date(o.payUntil) < new Date(), claim = o.can.claim || over && o.state === 'pending_payment',
    things = m.totalPaise + m.savedPaise - (m.courierPaise ?? 0), long = day(o.due, { near: false })
  return html`<form class="page has-foot" data-do="paid"><div class="two"><div>${way(o.shop.name, first ? `/${o.shop.handle}` : location.pathname)}${titled(first ? 'Check and pay' : 'Pay the rest', first ? 'Step 2 of 2' : `Order ${o.ref}`)}
      ${first && exactly(c, o, s)}${over ? '' : bill ? upi(c, o, bill) : before(o, s)}
      ${claim && html`<section class="card"><h2>Have you paid already?</h2><p>Then tell us. If the day is still free, it is yours, and otherwise the money comes back to you.</p>${refField(o.shop.name)}<button class="quiet">I have paid</button></section>`}</div>
    <aside><section class="card"><dl class="sum">${line(o.items.length === 1 ? o.items[0].title : 'Things', rupees(things), 'small')}${m.savedPaise > 0 && minus(m.offer, m.savedPaise)}
        ${o.handover === 'courier' ? line('Courier', m.courierPaise ? rupees(m.courierPaise) : 'Free', m.courierPaise ? 'small' : 'small free')
          : line(o.handover === 'pickup' ? 'I collect it' : 'My driver collects it', 'Free', 'small free')}</dl><hr>
      <dl class="sum">${line('Total', rupees(m.totalPaise), 'small')}${!first && line('Paid', rupees(m.paidPaise + m.cashPaise), 'small paid')}
        ${line('To pay now', rupees(paise), 'total now')}
          ${first && m.totalPaise > paise && line('When it is ready', rupees(m.totalPaise - paise), 'small')}</dl><p class="small soft">No extra fees are added.</p></section>
      ${over ? told('needs', 'clock-fill', 'The time to pay is over', claim ? 'Your day was given back.' : 'Your day was given back. No money was taken.') : first && told('tap', 'clock-fill', '', `We keep ${long} for you until ${hour(o.payUntil)}.`)}
      ${over ? foot(html`<button type="button" class="go" data-do="again"><span><b>${placedAs(location.pathname) ? 'Pick a day again' : `Look around ${o.shop.name}`}</b></span></button>`)
        : bill ? foot(send('I have paid')) : foot(html`<button type="button" class="go" data-do="bill"><span><b>Pay ${rupees(paise)}</b></span></button>`, { under: `By UPI, straight to ${o.shop.name}` })}</aside></div></form>`
}
/** Every word of the order goes back into the bag. */
function backToBag(o) {
  const was = placedAs(location.pathname)
  if (was) saveBag(was.shop, { ...was.bag, screenKey: undefined, said: undefined })
  return go(`/${o.shop.handle}${was ? '/bag/day' : ''}`)
}
payPage.do = {
  async bill(c) {
    const bill = await post(`${api(c)}/bill`)
    // With a mouse it is a computer, and there the payment app is on the phone beside it.
    c.ui.qr = matchMedia('(pointer: fine)').matches && bill.link ? (await import('./qr.js')).qr(bill.link) : undefined
    c.ui.bill = bill
  },
  copyUpi: c => copy(c.ui.bill.upi, tell),
  async paid(c) { await post(`${api(c)}/paid`, { ref: c.values.ref }); c.ui.bill = undefined; await c.reload() },
  see: c => { c.ui.see = true },
  again: c => backToBag(c.data.order),
  async edit(c) { await post(`${api(c)}/cancel`, { reason: 'went back to edit' }); return backToBag(c.data.order) },
}

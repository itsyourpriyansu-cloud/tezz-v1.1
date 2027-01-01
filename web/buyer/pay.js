// Paying straight to the shop by UPI. The app says "paid" only when the shop has seen the money.
import { html, icon } from '../shared/html.js'
import { tell } from '../shared/app.js'
import { post } from '../shared/net.js'
import { copy, field, note, send } from '../shared/pieces.js'
import { hour, rupees } from '../shared/words.js'

/** Inside Instagram and Facebook some phones cannot open a payment app, and say nothing about it. */
const inside = /Instagram|FBAN|FBAV/.test(navigator.userAgent)

export const refField = () => field('ref', 'The 12 digits of your payment', { most: 20, more: html`inputmode="numeric" autocomplete="off"`,
  hint: 'In your payment app they are called UTR, UPI Ref No. or transaction number.' })

export function payCard(o, c) {
  const m = o.money, first = o.state === 'pending_payment', paise = first ? m.advancePaise : m.leftPaise, bill = c.ui.bill?.paise === paise ? c.ui.bill : undefined
  const box = inside => html`<section class="fold ${o.paymentBeingChecked ? 'tap' : 'needs'}">
    <p class="tab">${o.paymentBeingChecked ? 'Being checked' : first ? `Kept for you until ${hour(o.payUntil)}` : 'The rest'}</p><div class="top">${inside}</div></section>`
  if (o.paymentBeingChecked) return box(html`<h2>${o.shop.name} looks for your payment</h2><p>This can take a little while, because a person looks. Your day stays kept. Please do not pay again.</p>`)
  if (first && new Date(o.payUntil) < new Date()) return box(html`<h2>The time to pay is over</h2>
    <form class="stack" data-do="paid"><p>Have you paid already? Then tell us. If the day is still free, it is yours, and otherwise the money comes back to you.</p>${refField()}${send('I have paid')}</form><a class="go" href="/${o.shop.handle}"><span><b>Order again</b></span></a>`)
  if (!o.can.pay) return ''
  if (!bill) return box(html`<h2>Pay ${rupees(paise)}</h2><p>${first ? `Then your order is booked. ${m.totalPaise > paise ? `The other ${rupees(m.totalPaise - paise)} you pay later.` : ''}` : 'You can pay it now, or at the shop.'} The money goes straight to ${o.shop.name}.</p>
    <button type="button" class="go" data-do="bill"><span><b>Pay ${rupees(paise)}</b></span></button>`)
  return box(html`<h2>1. Pay ${rupees(bill.paise)} by UPI</h2><a class="go" href="${bill.link}" target="_top"><span><b>Open my payment app</b></span></a>
    ${inside && note('needs', 'No payment app opened? Tap the three dots on top, choose "Open in browser", and try again there.')}
    <p class="small">Or send it by hand to this UPI name:</p><button type="button" class="quiet" data-do="copyUpi">${icon('copy')}${bill.upi}</button>
    <form class="stack" data-do="paid"><h2>2. Tell us it is paid</h2>
      ${refField()}${send('I have paid')}</form>`)
}
payCard.do = {
  bill: async c => { c.ui.bill = await post(`/api/o/${c.params.link}/bill`) },
  copyUpi: c => copy(c.ui.bill.upi, tell),
  async paid(c) { await post(`/api/o/${c.params.link}/paid`, { ref: c.values.ref }); c.ui.bill = undefined; await c.reload() },
}

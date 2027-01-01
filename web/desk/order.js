// One order, when somebody complains. Who looks says why. Without their number, address or chat.
import { html } from '../shared/html.js'
import { post } from '../shared/net.js'
import { field, main, note, send } from '../shared/pieces.js'
import { ago, day, hour, rupees, when, within } from '../shared/words.js'
import { line, path, titled, told, way } from '../buyer/rows.js'
import { because, change, KEPT, look } from './ask.js'

const SAYS = { pending_payment: 'Ordered by the buyer', confirmed: 'Booked', in_progress: 'The seller started', ready: 'Ready', handed_over: 'Handed over',
  cancelled: 'Cancelled', expired: 'Never paid' }
const PAID = { open: 'not paid yet', claimed: 'the buyer says it is paid', paid: 'paid', failed: 'the payment did not work' }
const BACK = { queued: 'Refund on its way', failed: 'Refund failed', by_hand: 'The shop has to send it back', sent: 'Given back' }
const WHO = { buyer: 'by the buyer', shop: 'by the seller', system: 'by itself' }
const KIND = { problem: 'The buyer reported a problem', ill: 'The buyer reported that somebody felt ill',
  rest_paid: 'The rest is paid', design: 'A design was shown', design_no: 'The buyer wants another design' }
const at = d => `${day(d)}, ${hour(d)}`, rows = (title, all, row) => all.length > 0 && html`<section class="card"><h2>${title}</h2>${all.map(row)}</section>`
/** Everything that happened, in its order. The last one is where it stands. */
function story(o) {
  const all = [{ at: o.madeAt, words: SAYS.pending_payment }, ...o.story.filter(e => e.to !== 'pending_payment' && (e.to ? e.to !== 'confirmed' : KIND[e.kind]))
    .map(e => ({ at: e.at, words: e.to ? `${SAYS[e.to] ?? e.to.replaceAll('_', ' ')}${e.to === 'cancelled' ? ` ${WHO[e.who] ?? WHO.shop}` : ''}` : KIND[e.kind] })),
  ...o.payments.map(p => ({ at: p.at, words: `${rupees(p.paise)} ${PAID[p.status] ?? p.status}` })), ...o.refunds.map(r => ({ at: r.at, words: BACK[r.status] ?? r.status }))]
  return path(all.sort((a, b) => new Date(a.at) - new Date(b.at)).map((x, i) => [i === all.length - 1 ? 'now' : 'done', x.words, at(x.at)]))
}
const refund = r => r.status === 'failed' ? told('stop', 'warning-circle-fill', `A refund of ${rupees(r.paise)} failed`, `The bank refused it. It was asked for ${within(at(r.at))}.`)
  : r.status === 'queued' ? told('money', 'check-circle-fill', `The ${rupees(r.paise)} is on its way`, 'The buyer hears of it when it arrives.') : r.status === 'by_hand' && told('needs', 'clock-fill', `The shop has to send ${rupees(r.paise)}`, 'Only the seller can do it. Call them and ask.')
const hidden = told('money', 'shield-check-fill', '', 'Chats, addresses, sizes and full phone numbers are never shown here.')
const found = (o, may) => html`${way('Your desk', '/', { from: 'Your desk' })}${titled(o.ref)}<div class="two"><div class="stack">${o.refunds.map(refund)}
    ${o.complaints.length > 0 && note(o.answered ? 'money' : 'needs', o.answered ? 'The shop has dealt with the complaint.' : 'The shop has not dealt with the complaint yet.')}
    <section class="card"><dl class="sum">${line('Shop', html`<a href="/shops/${o.shop.id}">${o.shop.name}</a>`)}${line('For', when(o))}${o.items.map(i => line(i.title, `${i.quantity} ×`))}
      ${line('Buyer', o.buyer.name)}
      ${line('Buyer\'s number ends in', o.buyer.phoneEnds ?? 'nothing')}</dl><hr>
    <dl class="sum">${line('Total', rupees(o.totalPaise))}${line(o.payments.some(p => p.way !== 'upi') ? 'Paid through the bank' : 'Paid by UPI', rupees(o.paidPaise - o.cashPaise), 'strong')}
      ${o.cashPaise > 0 && line('Cash', rupees(o.cashPaise), 'green')}</dl></section>
    ${rows('What the buyer reported', o.complaints, x => html`<div><b>${x.ill ? 'Somebody felt ill' : 'Something was wrong'}</b><p class="asked">${x.words}</p><p class="small soft">${ago(x.at)}${x.photo && ', with a photo'}</p></div>`)}
    <section class="card">${story(o)}</section></div>
  <div class="stack">${hidden}${may && o.refunds.filter(r => r.status === 'failed').slice(0, 1).map(r => html`<div class="foot">${main('Try the refund again', { do: 'again' })}</div>`)}</div></div>`
const ask = c => html`${way('Your desk', '/', { from: 'Your desk' })}${titled('One order', 'The buyer and the shop both have its number.')}<div class="two"><div class="stack"><form class="card" data-do="find">
    ${field('ref', 'Order number', { value: c.query.get('ref') ?? '', most: 12, more: html`autocapitalize="characters" autocomplete="off" spellcheck="false"` })}${field('reason', 'Why do you look?', { most: 300, hint: KEPT })}${send('Look at it')}</form></div>
  <div class="stack">${hidden}</div></div>`

export default {
  title: 'One order', load: () => look('/api/me'),
  view: c => html`<div class="page ${c.ui.order?.refunds.some(r => r.status === 'failed') && c.data.may ? 'has-foot' : ''}">${c.ui.order ? found(c.ui.order, c.data.may) : ask(c)}</div>`,
  do: {
    async find(c) { c.ui.why = because(c.values); c.ui.order = await post('/api/order', c.values) },
    again(c) {
      const o = c.ui.order, r = o.refunds.find(x => x.status === 'failed'), { why } = c.ui
      change(c, 'Try the refund again?', `${rupees(r.paise)} goes the same way as before, to the one who paid. We cannot send it to anybody else.`, 'Try the refund again', async reason => {
        await post('/api/refunds/again', { id: r.id, reason })
        c.ui.order = await post('/api/order', { ref: o.ref, reason: why })
      })
    },
  },
}

// What is still open, and what came in, month by month. Only the owner sees this.
import { html, icon, pic } from '../shared/html.js'
import { get } from '../shared/net.js'
import { sign } from '../shared/pieces.js'
import { ago, count, day, dayKey, month, rupees, today } from '../shared/words.js'
import { nothing, rowOf, titled, way } from '../buyer/rows.js'
import { api } from './shop.js'

const HOW = { courier: 'by courier', buyer_cab: 'when their cab comes' }, lateBy = o => Math.round((new Date(today()) - new Date(dayKey(o.due))) / 86_400_000)
/** Opens the seller's own WhatsApp with the words in it. They read them and tap Send there. */
const remind = o => `https://wa.me/${o.phone.slice(1)}?text=${encodeURIComponent(`Hi ${o.buyer}, ${rupees(o.paise)} for ${o.item} is still open. You can pay it on the page of your order. Thank you!`)}`
function toCome(d, order) {
  const late = d.toCome.find(o => lateBy(o) > 0)
  return html`<section class="card list"><div class="row ends"><h2>Still to come</h2><h2 class="number">${rupees(d.toCome.reduce((n, o) => n + o.paise, 0))}</h2></div>
    ${d.toCome.map(o => { const n = lateBy(o); return rowOf(n > 0 ? sign('needs', 'clock-fill') : n === 0 ? sign('buyer', 'bag-fill') : sign('needs', 'bag-fill'), `${o.buyer}, ${o.item}`,
      n > 0 ? `${count(n, 'day')} late` : `${day(o.due)}, ${HOW[o.handover] ?? 'at pickup'}`, { to: order(o), end: html`<span class="number">${rupees(o.paise)}</span>` }) })}
    ${late && html`<a class="quiet" href="${remind(late)}" target="_blank" rel="noopener">Remind ${late.buyer}</a>`}</section>`
}

export default {
  title: 'Money',
  load: c => get(`${api(c)}/money`),
  view({ data: d, params }) {
    const at = `/${params.shop}`, order = o => `${at}/orders/${o.order}`, now = d.months.find(m => m.month === today().slice(0, 7))
    const before = d.months.filter(m => m !== now), any = d.months.length > 0 || d.toCome.length > 0 || d.toCheck.length > 0
    return html`<div class="page">${way('Shop', `${at}/shop`, { from: 'Shop' })}${titled('Money')}<div class="two"><div class="stack">
        ${d.toSendBack.length > 0 && html`<section class="card list"><h2>${count(d.toSendBack.length, 'payment')} to send back</h2>${d.toSendBack.map(r => rowOf(sign('tap', 'arrow-u-up-left'), `${rupees(r.paise)} to ${r.buyer}`, r.phone, { to: order(r) }))}
          <p class="small soft">Send it in your bank app. On the page Today you tick it off after that.</p></section>`}
        ${d.toCheck.length > 0 && html`<section class="card list"><h2>Look for these in your bank app</h2>${d.toCheck.map(p => rowOf(sign('needs', 'bank-fill'), `${rupees(p.paise)} from ${p.buyer}`, `UPI number ${p.ref}, ${ago(p.at)}`, { to: order(p) }))}</section>`}
        ${d.toCome.length ? toCome(d, order) : any ? nothing(pic('done'), 'Everybody has paid.')
          : nothing(pic('coin'), 'No payments yet.', { soft: 'What buyers pay goes straight to you, and stands here.' })}</div>
      <div class="stack"><section class="card list">
        <div class="stack close"><p class="small soft">Received in ${month(today()).split(' ')[0]}</p><p class="figure number">${rupees(now ? now.inPaise - now.backPaise : 0)}</p>
          ${now?.backPaise > 0 && html`<p class="small soft">After ${rupees(now.backPaise)} went back</p>`}</div>
        ${rowOf(sign('tap', 'list-bullets'), 'Every payment', '', { to: `${at}/payments` })}
        <a class="line" href="${api({ params })}/payments/file" download>${sign('tap', 'download-simple')}<b class="grow">Get it as an Excel file</b>${icon('caret-right')}</a>
        ${rowOf(sign('tap', 'chart-bar-fill'), 'Your numbers', '', { to: `${at}/numbers` })}</section>
        ${before.length > 0 && html`<section class="card"><h2>Before</h2><dl class="sum">${before.map(m => html`<div><dt>${month(`${m.month}-01`)}</dt><dd>${rupees(m.inPaise - m.backPaise)}</dd></div>`)}</dl></section>`}
        ${d.cash > 0 && html`<p class="small soft">Cash of the last year: ${rupees(d.cash)}. It is not in the numbers above.</p>`}</div></div></div>`
  },
}

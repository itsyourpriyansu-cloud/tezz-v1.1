// Every payment in one list: what came in, what went back, and a file for the person who does the books. Only for the owner.
import { html, icon, pic } from '../shared/html.js'
import { tell } from '../shared/app.js'
import { get, post } from '../shared/net.js'
import { sign, sure } from '../shared/pieces.js'
import { count, day, dayKey, hour, month, rupees, today } from '../shared/words.js'
import { line, nothing, rowOf, titled, told, way } from '../buyer/rows.js'
import { api } from './shop.js'

const SHOW = [['all', 'All'], ['in', 'Came in'], ['back', 'Went back']]
const WHY = { cancelled: 'Cancelled', paid_twice: 'Paid twice', too_late: 'Paid too late', not_collected: 'Not collected', part: 'A part of it', other_amount: 'Another amount came' }
const ask = (c, page) => get(`${api(c)}/payments?show=${c.query.get('show') ?? 'all'}&page=${page}`)
const how = l => l.kind === 'back' ? WHY[l.why] ?? '' : l.way === 'cash' ? `Cash${l.by ? `, written by ${l.by}` : ''}` : `UPI, ${hour(l.at)}${l.way === 'bank' ? ' · confirmed by the bank' : ''}`
const row = (shop, l) => rowOf(sign('money', l.kind === 'back' ? 'arrow-u-up-left' : 'currency-inr'), l.kind === 'back' ? `${l.buyer}, ${l.status === 'sent' ? 'went back' : 'not back yet'}` : `${l.buyer}, ${l.item}`, how(l),
  { to: `/${shop}/orders/${l.order}`, end: html`<span class="number">${l.kind === 'back' && l.status === 'sent' ? '− ' : ''}${rupees(l.paise)}</span>` })
/** A buyer says "I paid". Only the owner can look. */
const claim = p => html`<section class="card" data-key="${p.id}"><h2>${p.buyer} says: I paid ${rupees(p.paise)}</h2><p>${dayKey(p.at) === today() ? 'Today' : day(p.at)} at ${hour(p.at)}. Number ${p.ref.replace(/(\d{4})(?=\d)/g, '$1 ')}.</p>
  <p class="small soft">Look in your own bank app. We cannot see it.</p><div class="both">
    <button type="button" class="big-answer stop" data-do="notThere" data-id="${p.id}">${icon('x-circle-fill')}It is not there</button>
  <button type="button" class="big-answer money" data-do="there" data-id="${p.id}">${icon('check-circle-fill')}I got ${rupees(p.paise)}</button></div></section>`
const answer = (c, there) => post(`${api(c)}/payments/${c.set.id}/answer`, { there }).then(() => c.reload())

export default {
  title: 'Every payment',
  async load(c) { c.ui.page = 1; const [list, m] = await Promise.all([ask(c, 1), get(`${api(c)}/money`)]); return { ...list, toCheck: m.toCheck, toSendBack: m.toSendBack } },
  view(c) {
    const { lines, more, month: m, toCheck, toSendBack } = c.data, show = c.query.get('show') ?? 'all', shop = c.params.shop
    const days = [...new Set(lines.map(l => dayKey(l.at)))], failed = lines.filter(l => l.status === 'failed')
    return html`<div class="page">${way('Money', `/${shop}/money`, { from: 'Money' })}${titled('Every payment')}<div class="two"><div class="stack">
        ${failed.map(l => told('stop', 'warning-circle-fill', `${rupees(l.paise)} for ${l.buyer} did not go back yet`, 'The bank did not send it. Somebody at TheZeroApp was told and looks at it.'))}
        ${toCheck.map(claim)}
        ${toSendBack.length > 0 && html`<section class="card list"><h2>${count(toSendBack.length, 'payment')} to send back</h2>${toSendBack.map(r => rowOf(sign('needs', 'arrow-u-up-left'), `${rupees(r.paise)} to ${r.buyer}`, 'From your own UPI app', { to: `/${shop}/orders/${r.order}` }))}</section>`}
        <nav class="wrap" aria-label="Which payments">${SHOW.map(([key, words]) => html`<a class="chip" href="/${shop}/payments?show=${key}" ${key === show ? html`aria-current="true"` : ''}>${words}</a>`)}</nav>
        ${lines.length ? days.map(d => html`<section class="card list" data-key="${d}"><h2>${day(d)}</h2>${lines.filter(l => dayKey(l.at) === d).map(l => row(shop, l))}</section>`)
          : nothing(pic('coin'), show === 'back' ? 'Nothing went back.' : 'No payments yet.', show === 'back' ? {} : { soft: 'What buyers pay goes straight to you, and stands here.' })}
        ${more && html`<button type="button" class="quiet" data-do="more">Show more</button>`}</div>
      <div class="stack"><section class="card"><p class="small soft">${month(today()).split(' ')[0]} until today</p><p class="figure number">${rupees(m.inPaise - m.backPaise)}</p>
          <dl class="sum">${line('Came in', rupees(m.inPaise))}${line('Went back', rupees(m.backPaise))}${m.waitingPaise > 0 && line('Still to go back', rupees(m.waitingPaise))}</dl></section>
        ${lines.length > 0 && html`<a class="line" href="${api(c)}/payments/file" download>${sign('tap', 'download-simple')}<b class="grow">Get it as an Excel file</b>${icon('caret-right')}</a>`}</div></div></div>`
  },
  do: {
    async more(c) { const next = await ask(c, ++c.ui.page); c.data.lines.push(...next.lines); c.data.more = next.more },
    async there(c) { await answer(c, true); tell('Counted as paid') },
    notThere: c => sure('The money is not there?',
      'The order page of the buyer says that you could not find it, and they can try again. The day stays kept for 30 minutes.', 'Not there', () => answer(c, false)),
  },
}

// Everything that waited too long. Danger that no shop answered stands on top. The line you open stands over the list.
import { openSheet, tell } from '../shared/app.js'
import { html, icon, pic } from '../shared/html.js'
import { post } from '../shared/net.js'
import { field } from '../shared/pieces.js'
import { day, hour, rupees } from '../shared/words.js'
import { line, nothing, titled, told, way } from '../buyer/rows.js'
import { change, KEPT, look } from './ask.js'
import { age, isDanger, keyOf, STUCK, stuckRow, worstFirst } from './parts.js'

const WHERE = { order: 'On an order', price: 'In a question for a price', chat: 'In a chat', comment: 'In a comment' }
function opened(x, { may, rows }) {
  const [title, , words] = STUCK[x.kind], failed = rows.filter(r => r.kind === 'refund_failed').length, id = x.id
  return html`<section class="card" data-key="open-${keyOf(x)}"><h2>${title}</h2><dl class="sum">${line('Shop', x.shop)}${x.ref && line('Order', x.ref)}${x.paise > 0 && line('Amount', rupees(x.paise))}${isDanger(x) && line('Written', WHERE[x.place])}
      ${line('Since', `${day(x.since)}, ${hour(x.since)}`)}${x.calledAt && line('We called', `${age(x.calledAt)} ago`)}</dl>
    <p>${words}</p>${!may && isDanger(x) && html`<p class="small soft">You may only look. Please tell somebody who may act.</p>`}
    <div class="pair">${may && isDanger(x) && html`<button type="button" class="quiet" data-do="read" data-id="${id}">Read it and call</button>`}
      ${may && x.kind === 'refund_failed' && html`<button type="button" class="quiet" data-do="again" data-id="${id}">Try it again</button>`}${may && x.kind === 'refund_failed' && failed > 1 && html`<button type="button" class="quiet" data-do="again">Try all ${failed}</button>`}
      ${x.ref && html`<a class="quiet" href="/order?ref=${x.ref}">See the order</a>`}${x.kind === 'job' ? html`<a class="quiet" href="/system">See the system</a>` : html`<a class="quiet" href="/shops/${x.shopId}">See the shop</a>`}</div></section>`
}
export default {
  title: 'Stuck', load: async () => { const d = await look('/api/stuck'); return { ...d, rows: worstFirst(d.rows) } },
  view({ data: d, query }) {
    const x = d.rows.find(r => keyOf(r) === query.get('open')), up = [...new Set([x, ...d.rows.filter(isDanger)])].filter(Boolean)
    return html`<div class="page">${way('Your desk', '/', { from: 'Your desk' })}${titled('Stuck')}<div class="two"><div class="stack">${up.map(r => opened(r, d))}
      ${d.rows.length ? html`<section class="card list">${d.rows.map(r => stuckRow(r))}</section>` : nothing(pic('done'), 'Nothing is stuck.', { soft: 'Failed refunds, late orders and silent shops appear here.' })}</div>
      <div class="stack">${told('tap', 'info-fill', '', 'Most lines need a call, not a button. We change as little as we can.')}</div></div></div>`
  },
  do: {
    again: c => change(c, 'Try the refund again?', 'The same amount goes the same way as before. We cannot send it to anybody else.',
      'Try the refund again', reason => post('/api/refunds/again', { id: c.set.id, reason })),
    async read(c) {
      const { id } = c.set, d = await post(`/api/danger/${id}/read`), now = async (over, reason, words) => { await post(`/api/danger/${id}`, { over, reason }); await c.reload(); tell(words) }
      openSheet({
        title: 'Please read it now', view: () => html`<blockquote class="said asked">${d.words ?? 'There are no words with it.'}</blockquote>
          <p class="small soft">That you read this stands in the log.</p>${d.phone && html`<a class="go red" href="tel:${d.phone}"><span>${icon('phone-fill')}<b>Call the shop</b></span></a>`}
          <form class="stack" data-do="done">${field('reason', 'What did you do?', { long: true, most: 300, hint: KEPT })}
            <label class="row"><input type="checkbox" name="over"><span>It is taken care of. Stop ringing</span></label><button class="quiet"><span><b>Write it down</b></span></button></form>`,
        do: { async done(x) { await now(x.values.over, x.values.reason, 'Written down'); x.closeSheet() } },
      })
    },
  },
}

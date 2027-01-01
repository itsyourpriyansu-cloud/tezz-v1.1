// The numbers of the last 30 days, counted from what really happened in this shop. Only for the owner.
import { html, pic } from '../shared/html.js'
import { get } from '../shared/net.js'
import { sign } from '../shared/pieces.js'
import { count, rupees } from '../shared/words.js'
import { line, nothing, rowOf, titled, way } from '../buyer/rows.js'
import { api, shopOf } from './shop.js'

const bar = (words, n, most, shown = n) => html`<div class="bar-row"><div class="row ends"><span>${words}</span><b class="number">${shown}</b></div><progress class="meter road" value="${n}" max="${most || 1}" aria-hidden="true"></progress></div>`
const ENOUGH = 5
const from = f => rowOf(f.post ? sign('buyer', 'instagram-logo-fill') : sign('tap', 'link-simple'), f.post ? f.words ? `Post "${f.words}"` : 'A post on Instagram' : 'Your page, or a chat', count(f.orders, 'order'),
  { end: html`<span class="number">${rupees(f.paise)}</span>` })
export default {
  title: 'Last 30 days',
  async load(c) { const [n, s] = await Promise.all([get(`${api(c)}/numbers`), shopOf(c)]); return { ...n, helper: s.helper.name } },
  view({ data: d, params }) {
    const wrote = d.commented + d.talks.wrote, most = Math.max(wrote, d.paid.buyers), r = d.replies, m = d.messages, any = r.asWritten + r.own + r.alone > 0
    return html`<div class="page">${way('Shop', `/${params.shop}/shop`, { from: 'Shop' })}${titled('Last 30 days')}<div class="two"><div class="stack">
        ${most < ENOUGH ? nothing(pic('chart'), 'Not enough to show yet.', { soft: 'This fills by itself when people comment, write and order.' }) : html`
        <section class="card"><h2>From comment to paid</h2>${bar('Commented', d.commented, most, count(d.commented, 'person', 'people'))}${bar('Wrote a message', d.talks.wrote, most)}
          ${bar('Got an answer', d.talks.answered, most)}${bar('Paid', d.paid.buyers, most)}</section>
        ${d.from.length > 0 && html`<section class="card list"><h2>What brought them</h2>${d.from.map(from)}</section>`}`}</div>
      <div class="stack">${d.paid.orders > 0 && html`<section class="card"><p class="small soft">Paid in 30 days</p><p class="figure number">${rupees(d.paid.paise)}</p>
          <p class="small soft">${count(d.paid.orders, 'order')}, ${rupees(Math.round(d.paid.paise / d.paid.orders / 100) * 100)} each</p></section>`}
        ${any && html`<section class="card"><h2>Replies</h2><dl class="sum">${line(`As ${d.helper} wrote them`, r.asWritten)}${line('Written by you', r.own)}${line('Sent by themselves', r.alone)}</dl></section>`}
        <section class="card"><h2>Messages to phones</h2><dl class="sum">${line('This month', `${m.used} of ${m.most}`)}</dl></section></div></div></div>`
  },
}

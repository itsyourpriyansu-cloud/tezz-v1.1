// How it goes, counted from our own orders, payments and messages. Nothing here is guessed.
import { html, pic } from '../shared/html.js'
import { count, day, rupees } from '../shared/words.js'
import { line, nothing } from '../buyer/rows.js'
import { look } from './ask.js'
import { head } from './parts.js'

/** [title, what is counted: its words, a sentence below]. The first two stand on the left. */
const PARTS = [
  ['Orders', { orders_booked: 'Booked, with money', orders_handed_over: 'Handed over', on_the_day: 'Of these, by the promised day', prices_asked: 'Asked for a price' }],
  ['Replies', { buyers_wrote: 'Messages from buyers', prepared_sent: 'Written by us, sent by a seller', auto_sent: 'Sent by themselves',
    shops_wrote: 'Typed by a seller' }, 'Written by us means: the seller only had to tap "Send".'],
  ['Where it gets stuck', { orders_never_paid: 'Never paid', orders_cancelled: 'Cancelled after paying', complaints: 'Complaints', replies_wrong: 'Replies marked as wrong' }],
  ['Money, straight to the shops', { money_in: 'Paid', money_back: 'Given back' }], ['Shops', { shops_new: 'New', shops_opened: 'Opened' }],
]
const say = (what, n) => what.startsWith('money') ? rupees(n) : n.toLocaleString('en-IN')
const card = counts => ([title, rows, under]) => html`<section class="card"><h2>${title}</h2><dl class="sum">${Object.entries(rows).map(([what, words]) => {
  const [now, before] = counts[what] ?? [0, 0]
  return line(words, html`${say(what, now)}<small class="soft before">${say(what, before)} before</small>`)
})}</dl>${under && html`<p class="small soft">${under}</p>`}</section>`
const each = days => {
  const most = Math.max(1, ...days.map(d => d.orders))
  return html`<section class="card"><h2>Orders each day</h2><dl class="sum days">${days.toReversed().map(d => html`<div><dt>${day(d.day)}</dt><dd><progress class="meter" max="${most}" value="${d.orders}" aria-hidden="true"></progress><span>${count(d.orders, 'order')}</span><small class="soft">${rupees(d.paise)}</small></dd></div>`)}</dl></section>`
}
export default {
  title: 'Numbers', load: () => look('/api/numbers'),
  view({ data: { counts, days } }) {
    const any = PARTS.some(([, rows]) => Object.keys(rows).some(what => counts[what]?.some(n => n > 0)))
    return html`<div class="page">${head('Last 7 days', 'numbers')}<div class="two">${any ? html`<div class="stack">${PARTS.slice(0, 2).map(card(counts))}${each(days)}</div><div class="stack">${PARTS.slice(2).map(card(counts))}</div>`
      : html`<div class="stack">${nothing(pic('gauge'), 'Nothing to count yet.', { soft: 'The first order and the first message show here.' })}</div>`}</div></div>`
  },
}

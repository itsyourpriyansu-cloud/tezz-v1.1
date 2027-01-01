// Help: what the helper can get wrong, and the questions sellers ask us.
import { html, icon } from '../shared/html.js'
import { openSheet } from '../shared/app.js'
import { sign } from '../shared/pieces.js'
import { rowOf, titled, way } from '../buyer/rows.js'
import { shopOf } from './shop.js'

/** Each: the question, the answer, and where to do it. */
const ASKED = [
  ['When do I get my money?', 'At once. Buyers pay straight to your UPI name, and the money never passes through us. You look into your bank app and tap "It is there".', ['/money', 'Open Money']],
  ['A buyer says it is broken',
    'Open the order. The photo and the words of the buyer stand there, and you choose: make it again, give money back, or write to them.', ['/orders', 'Open Orders']],
  ['I cannot work this week',
    'Close the days in your calendar. Then nobody can choose them. The orders that are already on these days you can move, and we ask each buyer.', ['/days', 'Open the calendar']],
  ['Close my shop for good',
    'First finish or cancel the open orders. Then take a break, so nobody can order any more. '
      + 'What is written about old orders stays, because you may need it for your tax.', ['/settings', 'Open Settings']],
]
export default {
  title: 'Help',
  load: shopOf,
  view: ({ data: s, params }) => html`<div class="page">${way('Settings', `/${params.shop}/settings`, { from: 'Settings' })}${titled('Help')}<div class="two"><div class="stack">
      <section class="card"><h2>What ${s.helper.name} can get wrong</h2><p>A day, a price or the tone. That is why nothing ${s.helper.name} writes goes out before you tap Send.</p></section>
      <section class="card list">${ASKED.map(([q], i) => html`<button type="button" class="line" data-do="answer" data-n="${i}">${sign('needs', 'question-fill')}<b class="grow">${q}</b>${icon('caret-right')}</button>`)}</section></div>
    <section class="card list">${rowOf(sign('tap', 'sparkle-fill'), `Ask ${s.helper.name}`, 'It knows your orders, your days and your money', { to: `/${params.shop}/ask` })}</section></div></div>`,
  do: {
    answer(c) {
      const [title, words, [to, button]] = ASKED[c.set.n]
      openSheet({ title, view: () => html`<div class="stack"><p>${words}</p><a class="go" href="/${c.params.shop}${to}"><span><b>${button}</b></span></a></div>` })
    },
  },
}

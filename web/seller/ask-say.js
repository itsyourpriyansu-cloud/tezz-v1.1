// What you can say to the helper. A tap puts the sentence into the field, where it can still be changed.
import { html, icon } from '../shared/html.js'
import { sign } from '../shared/pieces.js'
import { titled, way } from '../buyer/rows.js'
import { carry, shopOf } from './shop.js'

/** title, who sees it, and the sentences: colour, sign, words, and what it does when the words do not say it. */
const ALL = [
  ['Ask', 'see', [['tap', 'calendar-blank-fill', 'What is on Saturday?'], ['money', 'currency-inr', 'Kiska paisa baaki hai?', 'Who still has to pay?', 'owner'],
    ['tap', 'chat-text-fill', 'Who waits for a reply?'], ['buyer', 'package-fill', 'What did Priya order?'], ['money', 'currency-inr', 'How much came in this month?', '', 'owner']]],
  ['Change', 'owner', [['needs', 'tag-fill', 'Brownie ka daam 350 kar do'], ['buyer', 'package-fill', 'We ran out of cupcakes'], ['', 'calendar-blank-fill', 'Close on Sunday'],
    ['tap', 'clock-fill', 'Only 5 orders on Friday'], ['needs', 'tag-fill', 'Make a 10% offer for Diwali']]],
  ['Buyers', 'see', [['needs', 'bell-fill', 'Tell Kiran the box is ready', 'You see the words, then tap Send'], ['tap', 'check-circle-fill', 'I started the order of Kiran'],
    ['tap', 'calendar-blank-fill', 'Move Kiran to Sunday']]],
  ['Your own list', 'see', [['tap', 'check-circle-fill', 'Remind me to buy ribbon tomorrow at 11']]],
  ['Several at once', 'owner', [['buyer', 'list-checks', 'Set the brownie to 350, close on Sunday and tell Kiran the box is ready']]],
]
export default {
  title: 'What you can say', load: c => shopOf(c),
  view: ({ data: s, params }) => { const owner = s.role === 'owner'; return html`<div class="page has-foot">${way(s.helper.name, `/${params.shop}/ask`, { from: s.helper.name })}${titled('What you can say')}<div class="two"><div class="stack">
      ${ALL.filter(([, who]) => who === 'see' || owner).map(([title, , lines]) => html`<section class="card list"><h2>${title}</h2>${lines.filter(l => l[4] !== 'owner' || owner).map(([kind, mark, words, under]) => html`<button type="button" class="line" data-do="use" data-say="${words}">
        ${sign(kind, mark)}<span class="grow"><b>"${words}"</b>${under && html`<small>${under}</small>`}</span>${icon('caret-right')}</button>`)}</section>`)}</div>
    <div class="stack"><section class="card"><h2>What ${s.helper.name} never does</h2><p>Give money back, cancel an order, turn on an offer or an automatic reply,
      change your UPI name, or show phone numbers. You do that yourself, on its page.</p></section>
      <div class="foot"><a class="go" href="/${params.shop}/ask?speak=1"><span><b>Speak to ${s.helper.name}</b></span></a></div></div></div></div>` },
  do: { use: c => { carry('ask', c.set.say); return c.go(`/${c.params.shop}/ask`) } },
}

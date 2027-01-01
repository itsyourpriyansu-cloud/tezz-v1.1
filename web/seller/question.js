// One question buyers ask, and the answer of the shop. The same sheet for "Saved answers" and for what the helper knows.
import { html, icon } from '../shared/html.js'
import { openSheet, tell } from '../shared/app.js'
import { put } from '../shared/net.js'
import { field, send, sure } from '../shared/pieces.js'
import { api, keep } from './shop.js'

const own = a => a?.topic.startsWith('own_')
/** Saves it, and the page behind knows the new answers at once. */
export async function saveShop(c, shop, body, words) {
  Object.assign(shop, await put(`${api(c)}/settings`, body))
  keep(c.params.shop, shop)
  tell(words)
  c.draw()
}
/** `a`: the question as it stands, or nothing for a new one. */
export function askSheet(c, shop, a) {
  const put_ = (v, words) => saveShop(c, shop, { answers: [{ ...a && { topic: a.topic }, question: a?.question ?? v.question, answer: v.answer, ways: [v.way0, v.way1].filter(Boolean) }] }, words)
  openSheet({
    title: 'A question buyers ask', ui: { more: a?.ways?.length > 0 },
    view: ({ ui }) => html`<form class="stack" data-do="save">${a ? html`<div class="field"><span>The question</span><p class="box fixed">${a.question}</p></div>` : field('question', 'The question', { most: 200 })}
      ${field('answer', 'Your answer', { value: a?.answer, long: true, most: 1000, hint: `${shop.helper.name} uses exactly these words.${a && !own(a) ? ' Buyers can read it on your page too.' : ''}` })}
      ${ui.more ? [0, 1].map(i => field(`way${i}`, i ? 'And another way' : 'Another way they ask it', { value: a?.ways?.[i], most: 200, must: false }))
        : html`<button type="button" class="plain" data-do="more">${icon('plus')}Other ways they ask it</button>`}
      ${send('Save')}${a?.answer && html`<button type="button" class="quiet" data-do="away">${own(a) ? 'Delete it' : 'I always answer this myself'}</button>`}</form>`,
    do: {
      more: x => { x.ui.more = true },
      async save(x) { await put_(x.values, 'Saved'); x.closeSheet() },
      away: () => sure('Take this answer away?', `${shop.helper.name} then asks you each time.`, 'Take it away', () => put_({ answer: null }, 'The answer is gone')),
    },
  })
}

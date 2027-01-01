// "Do not send this": what should happen with one reply, what was wrong with it, and all of them at once. Nothing here goes to the buyer.
import { openSheet, tell } from '../shared/app.js'
import { html, icon } from '../shared/html.js'
import { post } from '../shared/net.js'
import { choose, main, send, sign } from '../shared/pieces.js'
import { told } from '../buyer/rows.js'
import { api } from './shop.js'

const reply = words => html`<div class="talk"><p class="said mine">${words}</p></div>`
const step = (act, kind, picture, title, under) => html`<button type="button" class="line" data-do="${act}">${sign(kind, picture)}<span class="grow"><b>${title}</b>${under && html`<small>${under}</small>`}</span>${icon('caret-right')}</button>`

/** `words`: the reply that was ready. Without one there is nothing to call wrong. */
export function awaySheet(page, t, words, chat) {
  const { ui } = page, off = () => { ui.ticked.delete(t.id); delete ui.before[t.id] }
  openSheet({
    title: words ? 'Not this reply?' : t.buyer,
    view: () => html`<div class="stack"><p>${t.buyer} still waits for an answer. What should happen?</p>${words && reply(words)}
      <section class="card list">${step('write', 'tap', 'pencil-simple-fill', 'I write it myself')}${step('later', 'tap', 'clock-fill', 'Later', 'It comes back when you open this page again')}
        ${step('rest', 'money', 'check-circle-fill', 'No answer is needed', `${t.buyer} leaves the list`)}</section>
      ${words && html`<button type="button" class="quiet" data-do="wrong">${page.data.helper} got something wrong</button>`}</div>`,
    do: {
      write: () => page.go(chat),
      later: x => { ui.later.add(t.id); off(); x.closeSheet() },
      rest: async x => { await post(`${api(page)}/chats/${t.id}/rest`, { upTo: t.lastSeq }); off(); x.closeSheet(); await page.reload() },
      wrong: () => wrongSheet(page, t, words, chat),
    },
  })
}
/** It goes to our desk, and then the seller writes their own. */
const wrongSheet = (page, t, words, chat) => openSheet({
  title: 'What was wrong?',
  view: () => html`<form class="stack red-picks" data-do="save">${reply(words)}${choose('why', html`<span class="unseen">What was wrong</span>`, [['facts', 'Something is not true'], ['topic', 'It answers another question'], ['tone', 'It sounds wrong']])}
    ${told('money', 'shield-check-fill', '', `We read the reply and the question, so we can repair it. ${t.buyer} does not hear of it.`)}${send('Save and write it myself')}
    <button type="button" class="quiet" data-do="back">Back</button></form>`,
  do: {
    save: async x => { await post(`${api(page)}/chats/${t.id}/wrong`, { text: words, why: x.values.why }); tell('Thank you. Please write your own answer'); await page.go(chat) },
    back: () => awaySheet(page, t, words, chat),
  },
})
export function putAllAway(page, list) {
  const many = list.length > 1
  openSheet({
    title: many ? `Put all ${list.length} replies away?` : 'Put this reply away?',
    view: () => html`<div class="stack"><p>${many ? `The ${list.length} people stay in your inbox and still wait` : `${list[0].buyer} stays in your inbox and still waits`} for you. Only the written ${many ? 'replies go' : 'reply goes'}.</p>
      ${main(many ? 'Put them away' : 'Put it away', { do: 'yes' })}<button type="button" class="quiet" data-do="close">Keep ${many ? 'them' : 'it'}</button></div>`,
    do: { yes: x => { for (const t of list) { page.ui.later.add(t.id); page.ui.ticked.delete(t.id) } x.closeSheet() } },
  })
}

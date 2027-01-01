// Goes by itself: the approved words that wait for their turn, each with a stop, and what became of the last ones.
import { tell } from '../shared/app.js'
import { html, icon, pic } from '../shared/html.js'
import { get, post } from '../shared/net.js'
import { sign } from '../shared/pieces.js'
import { count, hour } from '../shared/words.js'
import { nothing, rowOf, titled, told, way } from '../buyer/rows.js'
import { CHANNEL } from './channels.js'
import { api, shopOf } from './shop.js'

const FIRST = 3, EVERY = 5                                   // seconds between two first messages: Instagram allows 750 an hour
const asked = w => `${w.name}${w.text ? `: "${w.text.length > 60 ? `${w.text.slice(0, 60)}…` : w.text}"` : ''}`
const soon = n => n < 60 ? `in ${count(n, 'second')}` : `in about ${count(Math.ceil(n / 60), 'minute')}`
/** Why nothing went out, or what came back. */
const NO = { HELD_BACK: ['needs', 'hand-palm-fill', 'You stopped it. They wait for you'], ITEM_GONE: ['needs', 'tag-fill', 'The item was sold out, so nothing was sent'],
  A_PERSON_ANSWERED: ['money', 'check-circle-fill', 'You answered yourself, so nothing went by itself'], THEY_SAID_STOP: ['', 'prohibit-fill', 'They want no messages, so nothing was sent'],
  STOPPED: ['', 'hand-palm-fill', 'The reply was turned off before it went'], NO_ANSWER: ['needs', 'question-fill', 'No answer came back. It may have arrived'],
  SWITCHED_OFF: ['needs', 'hand-palm-fill', 'We had stopped all automatic replies'], TOO_OLD: ['needs', 'clock-fill', 'It had waited too long, so it was not sent'],
  NIGHT: ['', 'moon-fill', 'It was night, so no reminder was sent'], TALK_CLOSED: ['needs', 'clock-fill', 'More than 24 hours had passed'] }
const FOR_YOU = ['HELD_BACK', 'ITEM_GONE', 'SWITCHED_OFF', 'TOO_OLD']

function past(at, w) {
  const to = w.comment ? `${at}/comments` : `${at}/inbox/${w.chat}`
  if (w.wrote) return rowOf(sign('tap', 'chat-text-fill'), `${w.name} wrote back`, `"${w.wrote.length > 60 ? `${w.wrote.slice(0, 60)}…` : w.wrote}" · waits for you`, { to: `${at}/inbox/${w.chat}`, end: html`<span class="does">Answer</span>` })
  if (w.state === 'sent') return rowOf(sign('money', 'check-circle-fill'), asked(w), `Got your approved words · ${hour(w.at)}`, w.chat ? { to: `${at}/inbox/${w.chat}` } : {})
  const [kind, picture, words] = NO[w.why] ?? ['needs', 'warning-circle-fill', `${CHANNEL[w.channel].name} did not take it`], yours = FOR_YOU.includes(w.why) || !NO[w.why]
  return rowOf(sign(kind, picture), asked(w), words, yours ? { to, end: html`<span class="does">Answer</span>` } : {})
}

export default {
  title: 'Goes by itself',
  async load(c) { const [d, shop] = await Promise.all([get(`${api(c)}/by-itself`), shopOf(c)]); return { ...d, closed: shop.status === 'suspended' } },
  view(c) {
    const { waiting, went, sent, words, same, yours } = c.data, at = `/${c.params.shop}`, here = `${at}/by-itself`, out = c.query.get('show') === 'went', list = c.ui.all ? waiting : waiting.slice(0, FIRST), more = waiting.length - list.length
    const rests = waiting.map(w => w.rests).filter(Boolean).sort().at(-1)
    const lanes = waiting.find(w => w.rests), gone = went.filter(w => w.why === 'ITEM_GONE').length, last = went.find(w => w.why === 'A_PERSON_ANSWERED')
    return html`<div class="page">${way('Inbox', `${at}/inbox`, { from: 'Inbox' })}${titled('Goes by itself')}<div class="two"><div class="stack">
        ${c.ui.held > 0 && !waiting.length && told('needs', 'hand-palm-fill', `Stopped. ${count(c.ui.held, 'person waits', 'people wait')} for you`, 'New comments still get an answer, until you turn the reply off')}
        ${c.ui.held > 0 && !waiting.length && html`<a class="go" href="${at}/comments"><span><b>Answer them</b></span></a>`}
        <nav class="switcher" aria-label="What is shown"><a href="${here}" ${out ? '' : html`aria-current="true"`}>Waiting, ${waiting.length}</a><a href="${here}?show=went" ${out ? html`aria-current="true"` : ''}>Went out, ${sent}</a></nav>
        ${rests && told('tap', 'clock-fill', `${CHANNEL[lanes.channel].name} wants us to wait`, `They go on at ${hour(rests)}. None is lost`)}
        ${!out && last && Date.now() - new Date(last.at) < 3_600_000 && told('money', 'check-circle-fill', `You answered ${last.name} yourself`, `So nothing goes to ${last.name} by itself for 24 hours`)}
        ${gone > 0 && html`<a class="fact told needs" href="${at}/flows">${icon('tag-fill')}<p><b>An item is sold out</b><span>${count(gone, 'message was', 'messages were')} held back. Look at the reply</span></p>${icon('caret-right')}</a>`}
        ${out ? went.length || yours ? html`<section class="card list">${went.map(w => past(at, w))}
            ${yours > 0 && rowOf(sign('needs', 'hand-palm-fill'), `${count(yours, 'comment')} for you`, 'We were not sure, so nothing was sent', { to: `${at}/comments`, end: html`<span class="does">Answer</span>` })}</section>
            <p class="small soft">The number counts this month.</p>` : nothing(pic('chat'), 'Nothing went out by itself yet.')
        : waiting.length ? html`<p class="small soft">Only words you approved, one every ${EVERY} seconds.</p><section class="card list">${list.map(w => html`<div class="line" data-key="${w.id}">${sign('tap', 'chat-text-fill')}
              <span class="grow"><b>${asked(w)}</b><small>Gets your words${w.rests ? '' : ` · ${soon(w.turn * EVERY)}`}</small></span><button type="button" class="does" data-do="stop" data-id="${w.id}" aria-label="Stop the message to ${w.name}">Stop</button></div>`)}
            ${more > 0 && html`<button type="button" class="line" data-do="more">${sign('tap', 'list-bullets')}<span class="grow"><b>${more} more</b>${!rests && html`<small>All done ${soon(waiting.length * EVERY)}</small>`}</span>${icon('caret-right')}</button>`}</section>
            <button type="button" class="quiet" data-do="all">Stop ${waiting.length > 1 ? `all ${waiting.length}` : 'it'}</button>`
          : !c.ui.held && nothing(pic('chat'), 'Nothing is waiting.', { soft: 'When somebody asks under a post with an automatic reply, you see it here before it goes.' })}</div>
      <div class="stack">${words && html`<section class="card"><p class="small soft">${same && waiting.length > 1 ? 'They all get these words' : `${waiting[0].name} gets these words`}</p><div class="talk"><p class="said mine">${words}</p></div></section>`}
        <section class="card list">${rowOf(sign('tap', 'paper-plane-tilt-fill'), 'Automatic replies', 'Change the words, or turn it off', { to: `${at}/flows` })}</section></div></div></div>`
  },
  do: {
    more: c => { c.ui.all = true },
    async stop(c) { await post(`${api(c)}/by-itself/${c.set.id}/stop`); tell('Stopped. They wait for you now'); await c.reload() },
    async all(c) { const { stopped } = await post(`${api(c)}/by-itself/stop`); c.ui.held = stopped; await c.reload() },
  },
}

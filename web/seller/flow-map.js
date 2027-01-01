// The steps of one automatic reply as cards: one under another on a phone, from left to right on a laptop. Each card opens its step.
import { html, icon } from '../shared/html.js'
import { pill } from '../shared/pieces.js'
import { count, day, rupees } from '../shared/words.js'
import { told } from '../buyer/rows.js'
import { face } from './pet.js'

export const filled = (text, facts) => text.replace(/\{(\w+)\}/g, (all, name) => facts[name] ?? `(${name})`)
export const WHICH = { every: 'Every comment', meaning: 'Asks for price or link', words: 'Only these words' }
const which = f => f.match === 'words' ? f.words.map(w => `"${w}"`).join(', ') || 'Choose the words' : WHICH[f.match]
const alone = ['tap', 'By itself'], yours = d => d.ready ? `${d.helper.name} writes an answer about this item` : 'It comes to your inbox'
/** kind of colour, sign (none: the face of the helper), name, one line, the small word below. */
const CARD = {
  start: d => ['buyer', d.flow.place === 'facebook' ? 'facebook-logo' : 'instagram-logo', 'Somebody comments', `${which(d.flow)}${d.flow.until ? `, until ${day(d.flow.until)}` : ''}`, d.flow.posts ? ['tap', d.name] : ['needs', 'Which post?']],
  guard: () => ['', 'lock-simple', 'Safety first', 'Illness, allergy, complaint: straight to you', ['', 'Always on']],
  message: d => ['tap', 'paper-plane-tilt', 'Private message', filled(d.flow.message, d.facts), alone],
  lines: d => ['tap', 'chat-text', 'Line under the post', d.flow.lines[0], alone],
  answers: d => ['needs', 'funnel-simple', 'The buyer answers', `${d.helper.name} reads what they want`],
  ask: (d, w) => ['tap', 'paper-plane-tilt', `Asks about ${w.about || '...'}`, filled(w.text, d.facts) || 'Write your answer', alone],
  quiet: (d, w) => ['tap', 'clock', `Quiet for ${count(w.hours, 'hour')}`, filled(w.text, d.facts), alone],
  else: d => ['', '', d.flow.ways.length ? 'Anything else' : 'The buyer answers', yours(d), ['needs', 'You tap Send']],
}
function card(d, id, kind, way) {
  const [colour, sign, name, line, word] = CARD[kind](d, way), bad = d.faults.some(f => f.step === id && f.stop), paused = id === 'start' && d.why === 'item'
  const last = !bad ? word : paused ? ['stop', 'Sold out. Paused'] : kind === 'start' && !d.flow.posts ? word : ['stop', 'Look at this']
  return html`<button type="button" class="step ${kind === 'guard' ? 'still' : ''} ${bad && last[0] === 'stop' ? 'bad' : ''} ${d.open === id ? 'here' : ''}" data-do="step" data-step="${id}">${sign ? html`<i class="${colour}">${icon(sign)}</i>` : face(d.helper)}
    <span class="grow"><b>${name}</b><span class="line-two">${line}</span>${last && pill(...last)}</span></button>`
}
const canAdd = f => !f.lines.length || f.ways.length < 3
/** `names`: only the names, so the whole map fits on a phone. `size`: in percent, on a laptop. */
export const map = (d, names, size) => html`<div class="map ${names ? 'names' : ''}" data-size="${size}" role="group" aria-label="The steps, in order">
  ${['start', 'guard', 'message', d.flow.lines.length && 'lines', d.flow.ways.length && 'answers'].filter(Boolean).map(id => html`<div class="stop-at" data-key="${id}">${card(d, id, id)}</div>`)}
  <div class="end">${d.flow.ways.length ? html`<div class="ways">${d.flow.ways.map((w, i) => html`<div class="road" data-key="way-${i}">${card(d, `way-${i}`, w.when, w)}</div>`)}<div class="road" data-key="else">${card(d, 'else', 'else')}</div></div>`
    : html`<div class="stop-at" data-key="else">${card(d, 'else', 'else')}</div>`}
    ${canAdd(d.flow) && html`<button type="button" class="add" data-do="add">${icon('plus')}Add a step</button>`}</div></div>`

const state = d => d.on ? d.changed ? pill('needs', 'On. Your change waits') : pill('money', 'On') : d.why === 'over' ? pill('', 'Over') : d.why ? pill('needs', 'Paused') : pill('', 'Not on yet')
/** The name of the reply, whether it is on, and what came of it. */
export const named = d => html`<div class="named"><h1>${d.name}</h1><p class="wrap">${state(d)}${d.counts.sent > 0 && html`<small class="soft">${count(d.counts.sent, 'message')}, ${count(d.counts.orders, 'order')}${d.counts.orders > 0 && `, ${rupees(d.counts.paise)}`}</small>`}</p></div>`
/** What the seller has to know before they look at the steps. */
export const notes = d => html`<div class="notes">${d.why === 'item' && told('needs', 'warning-circle-fill', 'Paused by itself', `${d.facts.item ?? 'The item'} is sold out or hidden. Nothing goes out. Choose another item, or turn it on when you have it again.`)}
  ${d.why === 'stops' && told('needs', 'warning-circle-fill', 'Paused by itself', 'Three people wrote "stop" within an hour. Please read your words again.')}
  ${d.why === 'over' && told('tap', 'clock-fill', '', 'Its last day is over. Nothing goes out any more.')}
  ${d.on && d.counts.waits > 4 && told('tap', 'clock-fill', 'A busy post', `${count(d.counts.sent, 'person has', 'people have')} their message. ${d.counts.waits} wait. They go out one after the other.`)}
  ${d.on && d.changed && told('tap', 'pencil-simple-fill', '', 'The old words still go out. The new ones start when you have read them.')}
  ${!d.owner && told('tap', 'user-circle-fill', '', 'You can prepare and stop this. Only the owner turns it on.')}</div>`

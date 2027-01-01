// What stands above the box in a talk: a reply the AI prepared, or calm words when somebody may be in danger. Only a tap sends it.
import { draw, openSheet, tell } from '../shared/app.js'
import { html, icon } from '../shared/html.js'
import { get, keyFor, post } from '../shared/net.js'
import { choose, main, send } from '../shared/pieces.js'
import { atEnd, draftOf, fill, toEnd } from '../shared/talk.js'

/** Why a person has to write this one. */
export const YOURS = {
  feeling: name => `${name} sounds sad. A few words of your own are best here.`,
  photo: () => 'We cannot look at photos, so this one is for you.',
  only_you: () => 'Only you can answer this one.',
  long: () => 'There is a lot to read here, so this one is for you.',
  not_sure: () => 'We are not sure what is asked, so this one is for you.',
}
export const language = code => new Intl.DisplayNames(['en'], { type: 'language' }).of(code)

/** Asked for after the page stands there, so a slow model never makes anybody wait for the messages. */
export async function askReply(c, at) {
  const turn = c.ui.replyTurn = (c.ui.replyTurn ?? 0) + 1
  let found
  try { found = await get(`${at}/reply`) } catch { /* without it the talk works as always */ }
  if (turn !== c.ui.replyTurn) return
  const low = atEnd()
  c.ui.reply = found
  c.ui.held = false
  draw()
  if (low) toEnd()
}

/** One line of news with a sign, and maybe a button. */
export const strip = (kind, mark, title, words, button) => html`<div class="note ${kind} strip" ${kind === 'stop' ? html`role="alert"` : ''}>${icon(mark)}<p class="grow"><b>${title}</b>${words && html`<small>${words}</small>`}</p>${button}</div>`

export function replyCard(c) {
  const r = c.ui.reply, { phone } = c.data.buyer, helper = c.data.shop.helper.name
  if (!r || r.do === 'nothing' || r.do === 'off') return ''
  if (r.do === 'danger') return html`<div class="stack" data-key="reply">${phone ? html`<a class="go" href="tel:${phone}"><span><b>Call ${r.name}</b></span></a>` : ''}<section class="card"><h2>Kind words you can send</h2><p>${r.words}</p><button type="button" class="quiet" data-do="takeCare">Put them in my message</button></section>
    <p class="small soft">Nothing is sent by itself. We do not write anything else here today.</p></div>`
  const spoken = r.spoken && strip('tap', 'translate-fill', `They seem to write in ${language(r.spoken)}`, r.do === 'ready' ? 'This reply is in English. Please check it' : '')
  if (r.do === 'yours') return html`<div class="stack" data-key="reply">${spoken}${strip('needs', 'hand-palm-fill', 'Only you can answer this', r.why === 'no_fact' ? html`We do not know this yet. Once it stands in your <a href="/${c.params.shop}/settings/answers">answers</a>, ${helper} can write it next time.` : r.why === 'only_you' ? `Please write it yourself. ${helper} does not answer this.` : YOURS[r.why](r.name))}</div>`
  if (draftOf().trim()) return ''                            // they are writing their own
  return html`<div class="stack" data-key="reply">${spoken}<section class="card"><p class="small soft row spark">${icon('sparkle')}${r.from ? `${helper} wrote this. You send it` : 'A friendly reply. It says nothing about your shop'}</p><p class="asked">${r.words}</p>
    <div class="both">${main('Send', { do: 'sendReady' })}<a class="quiet" href="?edit=1">Edit</a></div><button type="button" class="plain small" data-do="wrongReady">This is wrong</button></section></div>`
}

export const replyTaps = at => ({
  sendReady: c => sendReply(c, at(c)),
  /** It goes to our desk, not to the buyer. Then the seller writes their own. */
  wrongReady: c => {
    const text = c.ui.reply.words, ui = c.ui
    openSheet({
      title: 'What is wrong?', view: () => html`<form class="stack" data-do="tellUs">${choose('why', 'This reply', [['facts', 'Says something untrue'], ['topic', 'Answers another question'], ['tone', 'Sounds wrong']])}
        <p class="small soft">We read the reply and the question, so we can repair it. The buyer does not hear of it.</p>${send('Tell TheZeroApp')}</form>`,
      do: { async tellUs(x) { await post(`${at(c)}/wrong`, { text, why: x.values.why }); ui.reply = undefined; x.closeSheet(); tell('Thank you. Please write your own answer') } },
    })
  },
  takeCare: c => fill(c.ui.reply.words),
})
async function sendReply(c, at) {
  const text = c.ui.reply.words
  try { await post(at, { text, ready: true, key: keyFor(c.ui, text, 'reply') }) } catch (err) {
    if (err.code === 'REPLY_CHANGED') await c.reload()       // the new one takes its place, and the bar below says why
    throw err
  }
  Object.assign(c.ui, { said: undefined, reply: undefined })
  await c.reload()
  toEnd()
}

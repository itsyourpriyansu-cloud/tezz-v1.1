// A talk, the same for both sides: the messages with their ticks, and the box to write in.
import { html, icon } from './html.js'
import { get, keyFor, post } from './net.js'
import { photoPicker, photoTaps } from './pieces.js'
import { day, dayKey, hour } from './words.js'

/** A half-written message stays on this phone until it is sent. */
const DRAFT = () => `draft:${location.pathname}`
export const draftOf = () => { try { return localStorage.getItem(DRAFT()) ?? '' } catch { return '' } }
const keepDraft = text => { try { if (text.trim()) localStorage.setItem(DRAFT(), text); else localStorage.removeItem(DRAFT()) } catch { /* a private window */ } }
// With a real keyboard Enter sends, and Shift and Enter make a new line. On a phone Enter is a new line.
addEventListener('keydown', e => {
  if (e.target.id !== 'text' || e.key !== 'Enter' || e.shiftKey || e.isComposing || !matchMedia('(pointer: fine)').matches) return
  e.preventDefault()
  e.target.form.requestSubmit()
})

/** Only for a talk in another app, where a message waits in a line. */
const ROAD = { waiting: 'On its way', sending: 'On its way', unknown: 'Maybe not delivered. Please look in the app' }
/** These never left, for good. */
export const NOT_GONE = ['dropped', 'refused']
/** `mine`: 'buyer' or 'shop'. `photo`: where a photo of this talk is found. */
export function messagesOf({ messages, seen }, mine, photo) {
  let last
  return html`<div class="talk" role="log" aria-label="Messages">${messages.length >= 40 && messages[0].seq > 1 ? html`<button type="button" class="quiet" data-do="older">Older messages</button>` : ''}${messages.map(m => {
    const head = dayKey(m.at) === last ? '' : html`<p class="tiny soft" data-key="day-${dayKey(m.at)}">${day(m.at)}</p>`
    last = dayKey(m.at)
    if (m.sent && NOT_GONE.includes(m.sent.state)) return html`${head}<div class="failed" data-key="m${m.seq}"><p class="row">${icon('warning-circle-fill')}<span class="said mine">${m.body}<time datetime="${m.at}">${hour(m.at)}</time></span></p><b class="tiny">Not sent. ${m.sent.says ?? ''}</b></div>`
    return html`${head}<div class="said ${m.who === mine ? 'mine' : ''}" data-key="m${m.seq}">${m.photo && html`<a href="${photo(m.photo)}" target="_blank"><img class="photo" src="${photo(m.photo)}" alt="Photo" loading="lazy"></a>`}${m.body}<time datetime="${m.at}">${hour(m.at)}
      ${m.auto && ' · Sent by itself '}${m.changed === 'edited' && ' · Edited '}${m.sent && m.sent.state !== 'sent' ? html`<b>${ROAD[m.sent.state] ?? 'Not delivered'}</b>` : m.who === mine && html`<span class="ticks ${seen >= m.seq ? 'seen' : ''}" role="img" aria-label="${seen >= m.seq ? 'Seen' : m.sent?.arrived ? 'Arrived' : 'Sent'}">${icon('check')}${(seen >= m.seq || m.sent?.arrived) && icon('check')}</span>`}</time></div>`
  })}</div>`
}
/** `photos`: false where only words arrive, such as on Instagram and WhatsApp. */
export const writer = (ui, words, photos = true) => html`<div class="foot"><form class="stack" data-do="say">${ui.photos?.length ? photoPicker(ui.photos, 1) : ''}<div class="writer glass">
  ${photos && html`<label class="round" aria-label="Add a photo">${icon('camera')}<input class="unseen" type="file" accept="image/*" data-change="addPhoto"></label>`}
  <textarea name="text" id="text" rows="1" maxlength="2000" aria-label="${words}" placeholder="${words}" data-input="draft">${draftOf()}</textarea>
    <button class="round send" aria-label="Send">${icon('paper-plane-tilt-fill')}</button></div></form></div>`
/** `path(c)`: the address of the talk. `photos(c)`: where a photo goes first. */
export const talkTaps = (path, photos) => ({
  ...photoTaps(photos),
  draft: c => keepDraft(c.el.value),
  async say(c) {
    const box = c.form.elements.text, text = box.value.trim(), photo = c.ui.photos?.[0]?.id
    if (!text && !photo) return
    await post(path(c), { text: text || undefined, photo, key: keyFor(c.ui, text, photo) })      // sent twice over a bad line, it arrives once
    Object.assign(c.ui, { said: undefined, photos: [] })
    if (box.value.trim() === text) box.value = ''            // they may have typed on
    keepDraft(box.value)
    await c.reload()
    toEnd()
  },
  async older(c) {
    const more = await get(`${path(c)}?before=${(c.ui.before ?? c.data.messages)[0].seq}`)
    c.ui.before = [...more.messages, ...c.ui.before ?? c.data.messages]
  },
})
/** With the older ones somebody asked for. They grow with what is new, so no message falls out between the two. */
export function withOlder(data, ui) {
  if (!ui.before) return data
  ui.before = [...ui.before, ...data.messages.filter(m => m.seq > ui.before.at(-1).seq)]
  return { ...data, messages: ui.before }
}
/** Puts words into the box, to be changed before they go. */
export function fill(text) {
  const box = document.querySelector('#text')
  box.value = text
  keepDraft(text)
  box.focus()
}
export const atEnd = () => innerHeight + scrollY > document.body.scrollHeight - 160
export const toEnd = () => requestAnimationFrame(() => scrollTo({ top: document.body.scrollHeight }))

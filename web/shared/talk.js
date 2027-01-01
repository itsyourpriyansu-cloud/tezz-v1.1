// A talk, the same for both sides: the messages with their ticks, and the box to write in.
import { html, icon } from './html.js'
import { get, keyFor, post } from './net.js'
import { photoPicker, photoTaps } from './pieces.js'
import { day, dayKey, hour } from './words.js'

/** `mine`: 'buyer' or 'shop'. `photo`: where a photo of this talk is found. */
export function messagesOf({ messages, seen }, mine, photo) {
  let last
  return html`<div class="talk" role="log" aria-label="Messages">${messages.length >= 40 && messages[0].seq > 1 ? html`<button type="button" class="quiet" data-do="older">Older messages</button>` : ''}${messages.map(m => {
    const head = dayKey(m.at) === last ? '' : html`<p class="tiny soft" data-key="day-${dayKey(m.at)}">${day(m.at)}</p>`
    last = dayKey(m.at)
    return html`${head}<div class="said ${m.who === mine ? 'mine' : ''}" data-key="m${m.seq}">${m.photo && html`<a href="${photo(m.photo)}" target="_blank"><img class="photo" src="${photo(m.photo)}" alt="Photo" loading="lazy"></a>`}${m.body}<time datetime="${m.at}">${hour(m.at)}
      ${m.who === mine && html`<span class="ticks ${seen >= m.seq ? 'seen' : ''}" role="img" aria-label="${seen >= m.seq ? 'Seen' : 'Sent'}">${icon('check')}${seen >= m.seq && icon('check')}</span>`}</time></div>`
  })}</div>`
}
export const writer = (ui, words) => html`<div class="foot"><form class="stack" data-do="say">${ui.photos?.length ? photoPicker(ui.photos, 1) : ''}<div class="writer glass">
  <label class="round" aria-label="Add a photo">${icon('camera')}<input class="unseen" type="file" accept="image/*" data-change="addPhoto"></label>
  <textarea name="text" id="text" rows="1" maxlength="2000" aria-label="${words}" placeholder="${words}"></textarea>
    <button class="round send" aria-label="Send">${icon('paper-plane-tilt')}</button></div></form></div>`
/** `path(c)`: the address of the talk. `photos(c)`: where a photo goes first. */
export const talkTaps = (path, photos) => ({
  ...photoTaps(photos),
  async say(c) {
    const box = c.form.elements.text, text = box.value.trim(), photo = c.ui.photos?.[0]?.id
    if (!text && !photo) return
    await post(path(c), { text: text || undefined, photo, key: keyFor(c.ui, text, photo) })      // sent twice over a bad line, it arrives once
    Object.assign(c.ui, { said: undefined, photos: [] })
    if (box.value.trim() === text) box.value = ''            // they may have typed on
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
export const toEnd = () => requestAnimationFrame(() => scrollTo({ top: document.body.scrollHeight }))

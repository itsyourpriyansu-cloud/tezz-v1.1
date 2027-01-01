// Pieces that several pages use.
import { html, icon, pic } from './html.js'
import { openSheet } from './app.js'
import { sendPhoto } from './net.js'
import { addDays, day, dayKey, month, today } from './words.js'

const arrow = from => html`${icon('arrow-left')}${icon('caret-left')}<span>${from}</span>`
/** `from`: the name of the page behind "back". On a phone there is only an arrow, on a wider screen the name stands over the title. */
export const top = (title, { back, right, under, from = 'Back' } = {}) => html`<header class="head ${back === undefined ? '' : 'inner'}">
  ${back === undefined ? '' : back === true ? html`<button type="button" class="round back" data-do="back">${arrow(from)}</button>` : html`<a class="round back" href="${back}">${arrow(from)}</a>`}
  <div><h1>${title}</h1>${under && html`<p class="small soft">${under}</p>`}</div>${right}</header>`
export const main = (words, extra = {}) => html`<button type="button" class="go ${extra.colour ?? ''}" data-do="${extra.do ?? ''}" ${extra.off ? html`disabled` : ''}>
  <span>${extra.icon && icon(extra.icon)}<b>${words}</b></span></button>`
/** The main button of a form. */
export const send = (words, { colour = '', off = false } = {}) => html`<button class="go ${colour}" ${off ? html`disabled` : ''}><span><b>${words}</b></span></button>`
export const note = (kind, words, sign = { needs: 'warning', stop: 'warning', money: 'check-circle' }[kind] ?? 'check-circle') => html`<div class="note ${kind}">${icon(sign)}<p>${words}</p></div>`
export const pill = (kind, words, sign) => html`<span class="pill ${kind}">${sign && icon(sign)}${words}</span>`
/** The round sign at the start of a row. Without a kind it is grey. */
export const sign = (kind, name) => html`<span class="sign ${kind ?? ''}">${icon(name)}</span>`
/** The first letter of a person or a shop. The same name always has the same colour. */
export const letter = (name, kind = ['tap', 'buyer', 'needs', 'money'][[...name ?? ''].reduce((n, c) => n + c.codePointAt(0), 0) % 4]) => html`<span class="sign letter ${kind}" aria-hidden="true">${[...(name ?? '?').trim()][0]?.toUpperCase() ?? '?'}</span>`
const curve = html`<svg viewBox="0 0 38 24" aria-hidden="true"><path d="M0 0C12 0 14 6 18 13C22 21 28 24 38 24H0Z"/></svg>`
/** The one most important card of a page: a folder with its picture in the notch. `tab` is the label on the paper behind. At most one on a page. */
export const folder = ({ kind = 'info', picture, tab }, inside) => html`<section class="folder ${kind}"><div class="notch"><i></i>${curve}${pic(picture)}${curve}<i></i></div>
  <div class="papers"><p class="paper third"></p><p class="paper">${tab}</p><div class="sheet">${inside}</div></div></section>`
/** Grey shapes while a page loads: their heights. */
export const bones = (...high) => html`<div class="bones" role="status"><span class="unseen">Opening</span>${high.map(h => html`<i class="h-${h}"></i>`)}</div>`
export const stars = n => html`<span class="stars" role="img" aria-label="${n} of 5 stars">${[1, 2, 3, 4, 5].map(i => html`<span class="${i <= Math.round(n) ? '' : 'off'}">${icon('star-fill')}</span>`)}</span>`
export const field = (name, words, { value = '', type = 'text', hint, more = '', long, most = 200, must } = {}) => html`<label class="field">
  <span>${words}${must === false ? html` <small>if you want</small>` : ''}</span>
  ${long ? html`<textarea name="${name}" maxlength="${most}" ${more}>${value}</textarea>` : html`<input name="${name}" type="${type}" value="${value}" maxlength="${most}" ${more}>`}${hint && html`<small>${hint}</small>`}<span class="why" role="alert"></span></label>`
/** One of a few. `picks`: [value, words]. Draws again when `redraw` names a tap. */
export const choose = (name, words, picks, now, { redraw } = {}) => html`<fieldset><legend>${words}</legend>
  <div class="wrap">${picks.map(([value, label, off]) => html`<label class="chip" data-key="${name}-${value}">
  <input type="radio" name="${name}" value="${value}" ${String(value) === String(now) ? html`checked` : ''} ${off ? html`disabled` : ''} ${redraw ? html`data-redraw data-change="${redraw}"` : ''}>${label}</label>`)}</div><span class="why" role="alert"></span></fieldset>`

const first = d => `${d.slice(0, 7)}-01`
export const weekday = d => (new Date(`${d}T12:00:00Z`).getUTCDay() + 6) % 7        // Monday first
/** A month of days. `info(day)` gives { off, words, full, label }. The arrows ask for `data-do="${move}"`, and a day for `data-do="${tap}"`. */
export function monthOf(shown, { chosen, info, tap = 'day', move = 'month', from = first(today()) }) {
  const start = first(shown), begin = addDays(start, -weekday(start)), days = Array.from({ length: 42 }, (_, i) => addDays(begin, i)), last = days.findLastIndex(d => first(d) === start)
  return html`<div class="stack close"><div class="row ends">
    <button class="round" type="button" data-do="${move}" data-to="${first(addDays(start, -1))}" aria-label="Month before" ${start <= from ? html`disabled` : ''}>${icon('arrow-left')}</button>
    <h3 aria-live="polite">${month(start)}</h3>
    <button class="round" type="button" data-do="${move}" data-to="${first(addDays(start, 32))}" aria-label="Next month">${icon('caret-right')}</button></div>
    <div class="month">${['Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa', 'Su'].map(d => html`<span aria-hidden="true">${d}</span>`)}${days.slice(0, last + 1).map(d => {
      if (first(d) !== start) return html`<span></span>`
      const i = info(d) ?? {}
      return html`<button type="button" class="day ${d === today() ? 'today' : ''} ${i.full ? 'full' : ''}" data-do="${tap}" data-day="${d}" aria-pressed="${String(d === chosen)}" aria-label="${day(d, { near: false })}${i.label ? `, ${i.label}` : ''}" ${i.off ? html`disabled` : ''}>${Number(d.slice(8))}<i>${i.words}</i></button>`
    })}</div></div>`
}
/** The first and last day that `monthOf` shows, for the question to the server. */
export function monthSpan(shown) {
  const start = first(shown), last = addDays(first(addDays(start, 32)), -1)
  return { from: start < today() ? today() : start, days: Number(last.slice(8)) }
}
export { dayKey }

/** Photos that are added to a message or an item. `list`: [{ id, url }]. */
export const photoPicker = (list, most, words = 'Add a photo') => html`<div class="wrap">${list.map((p, i) => html`<div class="stack close" data-key="${p.id}"><img class="photo small" src="${p.url}" alt="Photo ${i + 1}"><button class="plain small" type="button" data-do="dropPhoto" data-id="${p.id}">Remove</button></div>`)}
  ${list.length < most ? html`<label class="quiet">${icon('camera')}${words}<input class="unseen" type="file" accept="image/*" data-change="addPhoto"></label>` : ''}</div>`
/** The two taps of the picker, for a page whose photos are in `ui.photos`. `card`: where a small version for cards goes. */
export const photoTaps = (path, card) => ({
  addPhoto: async c => {
    const file = c.el.files[0]
    c.el.value = ''                                          // so the same photo can be chosen again after a fault
    if (!file) return
    const id = await sendPhoto(path(c), file, card && (id => card(c, id)))
    c.ui.photos = [...c.ui.photos ?? [], { id, url: URL.createObjectURL(file) }]
  },
  dropPhoto: c => { c.ui.photos = c.ui.photos.filter(p => p.id !== c.set.id) },
})

/** "Are you sure", with what happens then. Only for steps that cannot be taken back. */
export const sure = (title, words, button, work, { colour = 'red', ask } = {}) => openSheet({
  title, view: () => html`<form class="stack" data-do="yes"><p>${words}</p>${ask && field('reason', ask, { long: true, most: 300 })}${send(button, { colour })}
    <button class="quiet" type="button" data-do="close">Go back</button></form>`,
  do: { yes: async c => { await work(c.values); c.closeSheet() } },
})
export const copy = async (words, tell) => { try { await navigator.clipboard.writeText(words); tell('Copied') } catch { tell(words) } }

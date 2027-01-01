// Pieces of a page that need to know nothing: heads, rows, notes, steps. The buyer's and the seller's pages both use them.
import { html, icon, pic } from '../shared/html.js'
import { count, rupees } from '../shared/words.js'

/** The way back, with the shop's name in the middle on a phone. `back` true: one step in the browser. */
/** `only`: on a phone, for a page of the tab bar. `stays`: also over a narrow page on a wide screen. */
export const way = (name, back, { from = 'Back', right, kind = '', tap } = {}) => {
  const inside = html`${icon('arrow-left')}${icon('caret-left')}<span>${from}</span>`
  return html`<header class="way ${kind}">${back === true || tap ? html`<button type="button" class="round back" data-do="${tap ?? 'back'}" aria-label="Back">${inside}</button>` : html`<a class="round back" href="${back}" aria-label="Back">${inside}</a>`}<b class="clip">${name}</b><span class="hold">${right}</span></header>`
}
/** A row of a list: a picture or a round sign, what it is, and what it says now. It leads somewhere, does something, or only tells. */
export function rowOf(mark, title, words, { to, tap, end } = {}) {
  const inside = html`${typeof mark === 'string' ? pic(mark) : mark}<span class="grow"><b>${title}</b>${words && html`<small>${words}</small>`}</span>${end ?? ((to || tap) && icon('caret-right'))}`
  return to ? html`<a class="line" href="${to}">${inside}</a>` : tap ? html`<button type="button" class="line" data-do="${tap}">${inside}</button>` : html`<div class="line">${inside}</div>`
}
export const titled = (title, under) => html`<div class="titled"><h1>${title}</h1>${under && html`<p class="soft">${under}</p>`}</div>`
/** One line of a sum. `kind`: blue, green or strong. */
export const line = (name, value, kind = '') => html`<div class="${kind}"><dt>${name}</dt><dd>${value}</dd></div>`
export const minus = (name, paise) => html`<div class="off"><dt>${icon('tag-fill')}${name}</dt><dd>− ${rupees(paise)}</dd></div>`
/** The main button, with what it costs beside it on a phone. */
export const foot = (button, { paise, now, under } = {}) => html`<div class="foot ${paise === undefined ? '' : 'priced'}">${paise !== undefined && html`<p class="cost-now"><b class="number">${rupees(paise)}</b>${now !== undefined && html`<small class="number">${rupees(now)} now</small>`}</p>`}
  ${button}${under && html`<p class="small soft under">${under}</p>`}</div>`
/** The most important fact of a page, in its colour. */
export const fact = (kind, icon_, title, words) => html`<div class="fact ${kind}">${icon(icon_)}<p>${title && html`<b>${title}</b>`}${words && html`<span>${words}</span>`}</p></div>`
/** A note: one thing to know about this page. */
export const told = (kind, icon_, title, words) => html`<div class="fact told ${kind}">${icon(icon_)}<p>${title && html`<b>${title}</b>`}${words && html`<span>${words}</span>`}</p></div>`
/** An offer, or what became of it. */
export const strip = (kind, title, words, icon_ = 'tag-fill') => html`<div class="note ${kind} strip">${icon(icon_)}<p><b>${title}</b>${words && html`<small>${words}</small>`}</p></div>`
export const nothing = (picture, words, { soft, button } = {}) => html`<section class="card nothing">${picture}<div><p>${words}</p>${soft && html`<p class="small soft">${soft}</p>`}</div>${button}</section>`
/** Steps under each other. Each is [done, now or later, title, when]. */
export const path = steps => html`<ol class="path">${steps.map(([how, title, words]) => html`<li class="is-${how}" ${how === 'now' ? html`aria-current="step"` : ''}>${icon({ done: 'check-circle-fill', now: 'circle-notch', later: 'circle' }[how])}<p>${how === 'now' ? html`<b>${title}</b>` : html`<span>${title}</span>`}${words && html`<small>${words}</small>`}</p></li>`)}</ol>`
/** Yes or no with a switch: the whole row can be tapped. */
export const switched = (name, words, on, more = '') => html`<label class="tick ends"><b>${words}</b><input class="switch" type="checkbox" name="${name}" ${on ? html`checked` : ''} ${more}></label>`
const KINDS = ['needs', 'buyer', 'tap', 'money']
/** The place of a photo that is not there: a soft colour, always the same for the same thing. */
export const noPhoto = (name, more = '') => html`<span class="photo none ${KINDS[[...name].reduce((n, c) => n + c.codePointAt(0), 0) % 4]} ${more}">${icon('image')}</span>`
/** In India food with egg carries the brown mark too. The words say that it is only egg. */
export const mark = m => m && html`<span class="veg ${m === 'veg' ? 'green' : 'brown'}" role="img" aria-label="${{ veg: 'Vegetarian', egg: 'With egg', nonveg: 'Not vegetarian' }[m]}"></span>`
/** The rule for cancelling, in the words that stand before every payment. */
export const cancelWords = hours => hours ? `Cancel free until we start your order, at the latest ${count(hours, 'hour')} before.` : 'Cancel free until we start your order.'

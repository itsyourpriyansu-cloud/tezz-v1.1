// Pieces that only the buyer's pages have.
import { html, icon } from '../shared/html.js'
import { sign } from '../shared/pieces.js'
import { addDays, day, today } from '../shared/words.js'
import { cancelWords } from './rows.js'
import { at, bagOf, lastShop } from './store.js'

const FARTHEST = 365                                         // as far as the server books

export * from './rows.js'
export const cancelLine = s => html`<div class="row small known-line">${sign('money', 'arrow-u-up-left')}<p>${cancelWords(s.cancelHours)}</p></div>`
/** On a phone a page of the tab bar begins with the shop and its bag. Wider, both stand in the bar at the top. */
export const shopHead = () => { const s = lastShop(), n = s ? bagOf(s.handle).lines.length : 0; return html`<div class="row ends shop-head"><b class="grow clip">${s?.name ?? 'TheZeroApp'}</b>${s && html`<a class="round" href="${at(s, '/bag')}" aria-label="Your bag, ${n} in it">${icon('bag')}${n > 0 && html`<b class="how-many">${n}</b>`}</a>`}</div>` }
/** The free days in one row, and the way to later ones. */
export const dayRow = (days, chosen) => { const free = days.filter(d => d.free); return html`<div class="day-row" role="group" aria-label="Free days">${free.map(({ day: d }) => { const long = day(d, { near: false }), [name, number, month] = long.split('\u00a0').flatMap(x => x.split(' ')); return html`<button type="button" class="one-day" data-key="${d}" data-do="day" data-day="${d}" aria-pressed="${String(d === chosen)}" aria-label="${long}"><small>${name}</small><b>${number}</b>${d.slice(0, 7) !== free[0].day.slice(0, 7) && html`<small>${month}</small>`}</button>` })}
    ${days.at(-1).day < addDays(today(), FARTHEST - 1) && html`<button type="button" class="one-day later" data-key="later" data-do="later" aria-label="Later days"><small>Later</small>${icon('caret-right')}</button>`}</div>` }
/** The chosen day may stand far to the right in its row. */
export const showDay = () => { setTimeout(() => document.querySelector('.one-day[aria-pressed=true]')?.scrollIntoView({ block: 'nearest', inline: 'center' })) }

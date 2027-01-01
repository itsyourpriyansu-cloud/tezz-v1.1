// The box of an offer as its shop sees it: how much, its name, and one line about when.
import { html, icon } from '../shared/html.js'
import { whatOf } from '../shared/offer.js'
import { day, rupees } from '../shared/words.js'

/** An offer ends at midnight, so its last day is the one before. */
export const lastDay = o => day(new Date(new Date(o.endsAt) - 60_000), { near: false })
export const nameOf = o => [o.name, whatOf(o)].filter(Boolean).join(', ')
export const ticket = (o, under, kind = 'buyer') => html`<section class="ticket ${kind}"><b class="much">${o.kind === 'percent' ? `${o.value || 0}%` : o.kind === 'rupees' ? rupees(o.value || 0) : icon('package-fill')}</b>
  <p><b>${o.code ? `${whatOf(o)} with ${o.code}` : nameOf(o)}</b><small>${under}</small></p></section>`

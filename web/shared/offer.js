// How an offer is said. The same words for the seller who makes it and the buyer who gets it.
import { day, rupees } from './words.js'

export const whatOf = o => o.kind === 'percent' ? `${o.value}% off` : o.kind === 'rupees' ? `${rupees(o.value)} off` : 'Free courier'
/** "10% off on some things, from ₹1,000, until Sun 10 Jan" */
export const offerWords = o => [`${whatOf(o)}${o.some ? ' on some things' : ''}`, o.leastPaise ? `from ${rupees(o.leastPaise)}` : '', `until ${day(o.until, { near: false })}`].filter(Boolean).join(', ')

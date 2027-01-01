// A wish for a price is one text for the shop. What was chosen with a tap stands under it, one line for each: "How many: 50".
import { html } from '../shared/html.js'
import { day } from '../shared/words.js'
import { line } from './parts.js'

export const ROWS = { many: 'How many', budget: 'Budget', words: 'Names or words', colours: 'Colours', get: 'How I get it' }
const KEY = Object.fromEntries(Object.entries(ROWS).map(([key, name]) => [name, key]))
export const wishOf = (text, more) => [text.trim(), ...Object.entries(ROWS).filter(([key]) => more[key]?.trim()).map(([key, name]) => `${name}: ${more[key].trim()}`)].join('\n')
/** The same text again as its parts. Only lines at the end count, so nothing that somebody typed is taken away. */
export function partsOf(wish) {
  const lines = wish.split('\n'), more = {}
  for (let m; lines.length > 1 && (m = /^([^:]+): (.+)$/.exec(lines.at(-1))) && KEY[m[1]] && !(KEY[m[1]] in more);) { more[KEY[m[1]]] = m[2]; lines.pop() }
  return { text: lines.join('\n'), more }
}
export const rowsOf = more => Object.entries(ROWS).filter(([key]) => more[key]).map(([key, name]) => line(name, more[key]))
export const askedFor = q => { const { text, more } = partsOf(q.wish); return html`<section class="card"><h2>What you asked for</h2><p class="lines">${text}</p>
  <dl class="sum small">${line('Day', day(q.wantedOn, { near: false }))}${rowsOf(more)}${q.photos.length > 0 && line('Photos', q.photos.length)}</dl></section>` }

// The boxes that only the settings have.
import { html } from '../shared/html.js'
import { field } from '../shared/pieces.js'
import { clockHour } from '../shared/words.js'

export const DAYS = [[1, 'Mon'], [2, 'Tue'], [3, 'Wed'], [4, 'Thu'], [5, 'Fri'], [6, 'Sat'], [0, 'Sun']], ALL = Array.from({ length: 24 }, (_, h) => `${String(h).padStart(2, '0')}:00`)
export const hour = (name, words, value) => html`<label class="field"><span>${words}</span>
  <select name="${name}">${[...new Set([...ALL, value])].sort().map(h => html`<option value="${h}" ${h === value ? html`selected` : ''}>${clockHour(h)}</option>`)}</select><span class="why" role="alert"></span></label>`
export const clockField = (name, words, value) => field(name, words, { value, type: 'time' })

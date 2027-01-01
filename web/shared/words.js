// Money, days and hours as people say them. Always in Indian time, also for somebody who travels.
const ZONE = 'Asia/Kolkata'
const say = (options) => { const f = new Intl.DateTimeFormat('en-GB', { timeZone: ZONE, ...options }); return d => f.format(d) }
const amount = new Intl.NumberFormat('en-IN', { maximumFractionDigits: 2 })
export const rupees = paise => `₹${amount.format(paise / 100)}`

const weekday = say({ weekday: 'short' }), dayMonth = say({ day: 'numeric', month: 'short' }), monthYear = say({ month: 'long', year: 'numeric' })
const key = new Intl.DateTimeFormat('en-CA', { timeZone: ZONE })
const clock = new Intl.DateTimeFormat('en-US', { timeZone: ZONE, hour: 'numeric', minute: '2-digit', hour12: true })
/** "2027-01-09" or a moment, as a moment in the middle of that day or as it is. */
const at = d => typeof d === 'string' && d.length === 10 ? new Date(`${d}T12:00:00+05:30`) : new Date(d)
export const dayKey = d => key.format(at(d))
export const today = () => key.format(new Date())
export const addDays = (d, n) => key.format(new Date(at(d).getTime() + n * 86_400_000))
const NB = '\u00a0'                                          // a space that does not break
/** "Sat 9 Jan", or "Today". */
export function day(d, { near = true } = {}) {
  const k = dayKey(d)
  if (near && k === today()) return 'Today'
  if (near && k === addDays(today(), 1)) return 'Tomorrow'
  return `${weekday(at(d))}${NB}${dayMonth(at(d)).replace(' ', NB)}`
}
/** The same in the middle of a sentence: "it stays today, 5 PM". */
export const within = words => words.replace(/^To(?=day|morrow)/, 'to')
/** "on Sat 9 Jan", "today" */
export const onDay = d => { const words = within(day(d)); return words.startsWith('to') ? words : `on ${words}` }
export const month = d => monthYear(at(d))
export const hour = d => clock.format(new Date(d)).replace(':00', '').replace(/\s/g, NB)
/** "4 to 5 PM" */
export function hours(from, to) {
  const a = hour(from), b = hour(to)
  return a === b ? a : `${a.slice(-2) === b.slice(-2) ? a.slice(0, -3) : a}${NB}to${NB}${b}`
}
/** A question in front of its answer. "Allergic to something?" needs no second mark. */
export const asked = name => name.endsWith('?') ? name : `${name}:`
/** 17:00, as the server writes an hour. */
export const hourKey = d => new Date(new Date(d).getTime() + 19_800_000).toISOString().slice(11, 16)
export const clockHour = h => hour(`2030-01-01T${h}:00+05:30`)
/** When something has to be there. By courier there is only a day. */
export const when = o => o.handover === 'courier' ? `${day(o.due)}, by courier` : `${day(o.due)}, ${hours(o.due, o.until ?? o.due)}`
export function ago(d) {
  const minutes = Math.max(0, Math.round((Date.now() - new Date(d)) / 60_000))
  return minutes < 1 ? 'now' : minutes < 60 ? `${minutes} min ago` : dayKey(d) === today() ? hour(d) : day(d)
}
export const count = (n, one, more = `${one}s`) => `${n} ${n === 1 ? one : more}`
/** The same from the shop's side. */
export const COMES = { pickup: 'The buyer picks it up', buyer_cab: 'The buyer sends a driver', courier: 'By courier' }
export const HANDOVER = { pickup: 'Pick up at the shop', buyer_cab: 'Send your own driver', courier: 'By courier' }
export const stateColour = state => ({ pending_payment: 'needs', confirmed: 'tap', in_progress: 'tap', ready: 'buyer', handed_over: 'money', cancelled: 'stop' })[state] ?? ''

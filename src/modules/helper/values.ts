// Numbers, days and hours in a sentence. It reads English: tongues.ts has put it in the place of the other languages before.
import { addDays, clock, today, weekday } from '../../core/time.ts'

const MONTHS = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'], MONTH = MONTHS.join('|')
export const REF = /\bTZ-[A-Z0-9]+\b/i, PERCENT = /(\d+(?:\.\d+)?)\s*(?:%|percent\b)/i
export const DATE = new RegExp(String.raw`\b(\d{1,2})(?:st|nd|rd|th)?\s*(?:of\s*)?(${MONTH})[a-z]*\b`, 'i')
const SIZE = /\d+(?:\.\d+)?\s*(?:kg|kilo|kgs|g|gm|grams?|ml|l|inch|cm|tier|photos?|posts?|slides?|minutes?|mins?|hours?|days?|people|rounds?)\b/gi
const NUMBER = String.raw`(\d[\d,]*(?:\.\d{1,2})?)\s*(k|thousand|hazaa?r|vela|veyyi|lakhs?)?\b`
const value = (n: string, unit = '') => Number(n.replace(/,/g, '')) * (/^l/i.test(unit) ? 100_000 : unit ? 1000 : 1)
const every = (r: RegExp) => new RegExp(r, 'gi')

/** Every plain number, without sizes, dates, percentages and order numbers. */
export function numbers(text: string): number[] {
  const clean = text.replace(every(REF), ' ').replace(every(DATE), ' ').replace(SIZE, ' ').replace(every(PERCENT), ' ')
  return [...clean.matchAll(new RegExp(NUMBER, 'gi'))].map(m => value(m[1]!, m[2]))
}
const UP = /\b(?:increase|raise|more|add|plus|hike|up|badha\w*|pench\w*|aur|inka)\b/i, DOWN = /\b(?:reduce|decrease|lower|less|cut|minus|drop|down|off|knock|kam|ghata\w*|taggin\w*)\b/i
/** The new number, from "to 1800", "1,800", "by 10%" or "by 200". Nothing when it is not clear. `counts`: "add 5" is five more, as with boxes on a shelf. */
export function change(text: string, now: number | null, counts = false): number | undefined {
  const way = DOWN.test(text) ? -1 : UP.test(text) ? 1 : 0, percent = PERCENT.exec(text), all = numbers(text)
  if (percent) return way && now !== null ? Math.round(now * (1 + way * Number(percent[1]) / 100)) : undefined
  const to = new RegExp(String.raw`\b(?:to|as|=)\s*(?:₹|rs\.?|inr)?\s*` + NUMBER, 'i').exec(text.replace(SIZE, ' '))
  if (to) return value(to[1]!, to[2])
  if (!all.length) return undefined
  if (/\bby\s*(?:₹|rs\.?|inr)?\s*\d/i.test(text) || (way < 0 && /\d\s*(?:rs|rupees)?\s*(?:off|less|kam)\b/i.test(text)) || (counts && way !== 0)) return way && now !== null
    ? now + way * all.at(-1)! : undefined
  return all.at(-1)
}

// ── days ──
export const WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday']
const SHORT = ['sun', 'mon', 'tues?', 'wed(?:nes)?', 'thu(?:rs)?', 'fri', 'sat(?:ur)?']
export const weekdaysIn = (text: string) => WEEKDAYS.flatMap((_, n) => new RegExp(String.raw`\b${SHORT[n]}(?:days?)?\b`, 'i').test(text) ? [n] : [])
export type Span = { from: string; to: string; label: string }
const first = (day: string, months: number) => { const d = new Date(Date.UTC(Number(day.slice(0, 4)), Number(day.slice(5, 7)) - 1 + months, 1)); return d.toISOString().slice(0, 10) }
/** The days a sentence means, in India. "kal" is tomorrow for work and yesterday for money. `to` is the last day. */
export function span(text: string, past = false, now = today()): Span | undefined {
  const t = text.toLowerCase(), one = (day: string, label: string): Span => ({ from: day, to: day, label }), monday = addDays(now, -((weekday(now) + 6) % 7))
  const date = DATE.exec(t)
  if (date) {
    const m = MONTHS.indexOf(date[2]!), year = Number(now.slice(0, 4)), at = (y: number) => new Date(Date.UTC(y, m, Number(date[1]))).toISOString().slice(0, 10), said = at(year)
    if (Number(said.slice(8)) !== Number(date[1])) return undefined         // 31 February
    // "5 January" said in December means the next one. For money it means the last one.
    return one(past ? (said > now ? at(year - 1) : said) : said < addDays(now, -60) ? at(year + 1) : said, `${Number(date[1])} ${date[2]![0]!.toUpperCase()}${date[2]!.slice(1)}`)
  }
  if (/\byesterday\b|\bninna\b/.test(t) || (past && /\bkal\b/.test(t))) return one(addDays(now, -1), 'yesterday')
  if (/\bday after tomorrow\b|\bparson?\b|\bellundi\b/.test(t)) return one(addDays(now, 2), 'the day after tomorrow')
  if (/\btomorrow\b|\brepu\b|\bkal\b/.test(t)) return one(addDays(now, 1), 'tomorrow')
  const last = /\b(?:last|previous|pichhl[ea]|pichl[ea]|gata)\s/.test(t), next = /\b(?:next|agle|agla|vache)\s/.test(t), skip = last ? -1 : next ? 1 : 0, word = last ? 'last' : next ? 'next' : 'this'
  if (/\bweek\b|\bhafte\b|\bhafta\b|\bvaaram\b/.test(t)) return { from: addDays(monday, 7 * skip), to: addDays(monday, 7 * skip + 6), label: `${word} week` }
  if (/\bmonth\b|\bmahin[ea]\b|\bnela\b/.test(t)) return { from: first(now, skip), to: addDays(first(now, skip + 1), -1), label: `${word} month` }
  if (/\btoday\b|\btonight\b|\baaj\b|\bee ?roju\b|\bivala\b/.test(t)) return one(now, 'today')
  const named = WEEKDAYS.findIndex(w => new RegExp(`\\b${w}\\b`, 'i').test(t))
  if (named >= 0) { const gap = (named - weekday(now) + 7) % 7; return one(addDays(now, past ? (gap ? gap - 7 : 0) : gap), WEEKDAYS[named]!) }
  const plain = /\b(?:the|on)\s+(\d{1,2})(?:st|nd|rd|th)\b|\b(\d{1,2})(?:st|nd|rd|th)\b/.exec(t), number = Number(plain?.[1] ?? plain?.[2] ?? 0)
  if (number >= 1 && number <= 31) {                          // "close the 14th": the next one there is
    for (const m of [0, 1, 2]) { const day = addDays(first(now, m), number - 1); if (day >= now && Number(day.slice(8)) === number) return one(day, `the ${number}${['th', 'st', 'nd', 'rd'][number % 10 > 3 || (number > 10 && number < 14) ? 0 : number % 10]}`) }
  }
  return undefined
}
/** The days from today on, one by one, as 2027-01-05. "5 to 8 January" is four days. Never more than 31. */
export function daysIn(text: string, now = today()): string[] {
  const two = [...text.matchAll(every(DATE))].map(m => span(m[0], false, now)?.from).filter(d => d !== undefined)
  const between = new RegExp(String.raw`\b(\d{1,2})(?:st|nd|rd|th)?\s*(?:to|till|until|-|\u2013|se|nundi)\s*(\d{1,2}(?:st|nd|rd|th)?\s*(?:of\s*)?(?:${MONTH})[a-z]*)`, 'i').exec(text)
  const end = span(between ? between[2]! : text, false, now)
  let from = end?.from, to = end?.to
  if (two.length === 2 && two[0]! < two[1]!) [from, to] = two as [string, string]
  else if (between && to && Number(between[1]) < Number(to.slice(8))) from = `${to.slice(0, 8)}${between[1]!.padStart(2, '0')}`
  if (!from || !to) return []
  const out: string[] = []
  for (let d = from < now ? now : from; d <= to && out.length < 31; d = addDays(d, 1)) out.push(d)
  // A day that is over is not in the future, and "close 5 January" on the 20th needs a question, not a guess.
  return out
}

// ── hours ──
const TIME = String.raw`(\d{1,2})(?:[:.](\d{2}))?\s*(am|pm|baje|gantala\w*)?`
function at(h: string, m = '0', half = '', evening = false): string | undefined {
  const n = Number(h) % 24, up = (/^pm$/i.test(half) && n < 12) || (!/^[ap]m$/i.test(half) && evening && n < 12)
  return Number(h) > 23 || Number(m) > 59 ? undefined : clock((/^am$/i.test(half) && n === 12 ? 0 : up ? n + 12 : n) * 60 + Number(m))
}
/** "at 5 pm", "17:30" or "5 baje". Without am or pm, an hour before the shop opens means the evening. */
export function hourIn(text: string, opens = '00:00'): string | undefined {
  const clean = text.replace(every(REF), ' ').replace(every(DATE), ' ')
  const t = /\b(?:at\s+)?(\d{1,2})[:.](\d{2})\s*(am|pm)?\b|\b(?:at\s+)?(\d{1,2})\s*(am|pm|baje|gantala\w*)|\bat\s+(\d{1,2})\b(?!\s*(?:kg|%))/i.exec(clean)
  if (!t) return undefined
  const h = t[1] ?? t[4] ?? t[6]!, half = t[3] ?? t[5] ?? '', plain = at(h, t[2], half)
  return plain && !/^[ap]m$/i.test(half) && plain < opens ? at(h, t[2], '', true) : plain
}
/** "10 AM to 7 PM", "11 se 8" or "close at 9". A closing hour without am or pm is the evening. */
export function hoursIn(text: string): { opens?: string; closes?: string } | undefined {
  const clean = text.replace(new RegExp(String.raw`\b\d{1,2}\s*(?:to|-|\u2013|se)\s*(?=\d{1,2}\s*(?:${MONTH}))`, 'gi'), ' ').replace(every(DATE), ' ')
  const both = new RegExp(String.raw`\b${TIME}\s*(?:to|till|until|-|\u2013|se|nundi)\s*(?:raat|shaam|night)?\s*${TIME}\b(?!\s*(?:days?|orders?|%|kg))`, 'i').exec(clean)
  if (both) {
    const opens = at(both[1]!, both[2], both[3]), early = at(both[4]!, both[5], both[6]), closes = early && opens && early <= opens ? at(both[4]!, both[5], both[6], true) : early
    return opens && closes && closes > opens ? { opens, closes } : undefined
  }
  const one = new RegExp(String.raw`\b(open|clos|khul|band)\w*\b[^\d]{0,20}\b${TIME}(?!\d|\s*(?:days?|orders?|%|st\b|nd\b|rd\b|th\b))`, 'i').exec(clean)
  if (!one || (!one[3] && !one[4] && !/\bat\b/i.test(one[0]))) return undefined
  const shut = /clos|band/i.test(one[1]!), hour = at(one[2]!, one[3], one[4], shut)
  return hour ? shut ? { closes: hour } : { opens: hour } : undefined
}

// What a sentence says about the rules of the shop, a new item, a saved answer, or the words for a buyer. No database here.
import { afterTell } from './tongues.ts'
import { change, DATE, daysIn, hoursIn, numbers, PERCENT, weekdaysIn } from './values.ts'

export type Setting = { what: 'advance'; value?: number } | { what: 'notice'; value?: number } | { what: 'holds'; value?: number; days: string[] } 
  | { what: 'hours'; opens?: string; closes?: string; days?: string[]; weekly?: true }
  | { what: 'weekly'; days: number[]; closed: boolean } | { what: 'dates'; days: string[]; closed: boolean; which?: number }
export const CLOSED = new RegExp(String.raw`\b(?:clos\w*|shut|holiday|leave|day off|days off|band|chhutti|chutti|selavu|not (?:open|working)`
  + String.raw`|won'?t (?:be )?(?:open|work\w*)|block|(?:stop|pause|no|don'?t) (?:tak(?:e|ing) )?(?:new )?(?:orders?|bookings?))\b`, 'i')
export const OPEN = /\b(?:open|reopen|working|khul\w*|teri\w*|unblock)\b/i
export const EVERY = /\b(?:every|each|all|har|prati|weekly|always|from now)\b|\b(?:sun|mon|tues|wednes|thurs|fri|satur)days\b/i
/** Which rule of the shop a sentence is about, and the new value when it is said. */
export function setting(text: string, now?: string): Setting | undefined {
  const all = numbers(text), percent = PERCENT.exec(text), number = percent ? Number(percent[1]) : all.at(-1)
  const long = /(\d+)\s*(hours?|hrs?|ghante|gantalu|days?|din|rojulu)/i.exec(text)
  if (/\bnotice\b|\blead time\b|\b(?:days?|hours?) in advance\b|\bpehle batana\b/i.test(text)) return { what: 'notice',
    value: long ? Number(long[1]) * (/^(?:d|r)/i.test(long[2]!) ? 24 : 1) : undefined }
  if (/\badvance\b/i.test(text)) return { what: 'advance', value: number }
  const orders = /(\d+)\s*(?:new\s+)?(?:orders?|bookings?|places?|cakes?)\b/i.exec(text)
  if (/\b(?:limit|max\w*|only|at most|sirf|places?)\b|\b(?:a|per|each|every|one|ek|in a) (?:day|din)\b|\bdaily\b/i.test(text) && /\blimit\b|order|booking|\bmax|\bplaces?\b/i.test(text)) {
    return { what: 'holds', value: orders ? Number(orders[1]) : number, days: EVERY.test(text) || /\b(?:a|per) day\b|\bdaily\b/i.test(text) ? [] : daysIn(text, now) }
  }
  const hours = hoursIn(text)
  if (hours) {
    const named = weekdaysIn(text).length > 0, days = EVERY.test(text) ? [] : daysIn(text, now)
    return { what: 'hours', ...hours, ...(named && EVERY.test(text) ? { weekly: true as const } : {}), ...(days.length ? { days } : {}) }
  }
  const closed = CLOSED.test(text)
  if (closed || OPEN.test(text)) {
    const week = weekdaysIn(text)
    if (week.length && EVERY.test(text)) return { what: 'weekly', days: week, closed }
    const days = daysIn(text, now), loose = week.length === 1 && days.length === 1 && !/\b(?:this|next|coming|is|ee|agle|vache)\b/i.test(text) && !DATE.test(text)
    if (week.length > 1 && !DATE.test(text)) return { what: 'dates',
      days: week.flatMap(w => daysIn(['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'][w]!, now)).sort(), closed }
    return { what: 'dates', days, closed, ...(loose ? { which: week[0]! } : {}) }
  }
  return /\btiming|\bhours\b|\bshop time\b/i.test(text) ? { what: 'hours' } : undefined
}

const AMOUNT = String.raw`\d[\d,]*(?:\.\d{1,2})?\s*(?:k|thousand|hazaa?r)?`
const capital = (s: string) => s && s[0]!.toUpperCase() + s.slice(1)
/** "Add red velvet cake, 1 kg for 900" gives the name and the price. */
export function newItem(text: string): { title?: string; price?: number } {
  const words = /\b(?:add|create|list|new|naya|nayi|kotta|put up|introduce)\b(?:\s+(?:a|an|the|new|item|product|listing|called|named|one|more|daalo|daalna hai))*\s+(.+)$/i.exec(text)?.[1] ?? ''
  const title = words.replace(/\b(?:to|in|on)\s+(?:my|the|our)\s+(?:shop|store|menu|page|list|catalogue?)\b/i, '').replace(/\s+(?:add|jodo|daalo|daal do|cheyandi|kar do)\W*$/i, '')
    .replace(new RegExp(String.raw`[\s,]*(?:for|at|price(?: is)?|priced at|costs?|@|=|-)?\s*(?:₹|rs\.?|inr)?\s*${AMOUNT}\s*(?:rs|rupees|/-|only)?\s*$`, 'i'), '').replace(/[\s,.]+$/, '').trim()
  return { title: title && title.length <= 80 && !/[{}<>\n]/.test(title) && /\p{L}{2}/u.test(title) ? capital(title) : undefined, price: change(words, null) }
}

/** The seller's own words for a buyer: after a colon, in quotes, or after "tell Priya that". Nothing when it is not clear where they begin. */
export function wordsFor(raw: string, name: string): string | undefined {
  const n = RegExp.escape(name), ask = String.raw`\b(?:tell|ask|inform|message|write to|write|reply to|reply|answer|text|remind)\s+(?:to\s+)?${n}`
  const please = new RegExp(String.raw`\b(?:remind|ask)\s+${n}\s+to\s+(.+)$`, 'is').exec(raw)?.[1]
  if (please) return `Please ${please.trim()}`
  const said = /["\u201c](.+)["\u201d]\s*$/s.exec(raw)?.[1] ?? /(?<!\d):\s*(.+)$/s.exec(raw)?.[1]
    ?? new RegExp(String.raw`${ask}\s+(?:that\s+|saying\s+|with\s+)?(.+)$`, 'is').exec(raw)?.[1]
    ?? new RegExp(String.raw`\b${n}\s+ko\s+(?:bolo|batao|bata do|bol do|likho)\s+(?:ki\s+)?(.+)$`, 'is').exec(raw)?.[1] ?? afterTell(raw, name)
  const body = said?.trim()
  return body && body.length > 1 ? capital(body) : undefined
}

/** "Change the answer about parking to: behind the temple" gives what it is about, and the words to save. */
export function answerParts(raw: string): { about?: string; answer?: string } {
  const at = /:\s*|\s(?:to|is|are|as)\s+/i.exec(raw), head = at ? raw.slice(0, at.index) : raw
  const about = /\b(?:answer|reply|question|say)\b(?:\s+(?:to|about|for|on|when\s+\w+\s+asks?(?:\s+about)?))*\s+(.+)$/i.exec(head)?.[1]
    ?? /^(?:change|update|set)\s+(?:the|our|my)?\s*(.+?)\s+(?:answer|reply)$/i.exec(head)?.[1]
  const answer = at ? raw.slice(at.index + at[0].length).trim() : ''
  return { about: about?.trim(), answer: answer ? capital(answer) : undefined }
}

// What an automatic reply under a post is, and what it may never do.
// Its shape is the safety: one first message, then the ways. A loop or a second message before the buyer answers cannot be written down.
import { addDays, clockOf, DAY, dayOf, HOUR, moment } from '../core/time.ts'

export type Way = { when: 'ask'; about: string; text: string } | { when: 'quiet'; hours: number; text: string }
export type Flow = {
  place: 'instagram' | 'facebook'
  posts: 'chosen' | 'next' | 'all' | null; post: string | null
  match: 'meaning' | 'words' | 'every'; words: string[]; until: string | null; item: string | null
  message: string; lines: string[]; ways: Way[]
}
export const LIMITS = { ways: 3, words: 20, word: 40, about: 60, text: 900, bytes: 1000, lines: 5, line: 200, hours: 20 } as const
const MESSAGE = 'Hi {name}! {item} is {price}. Choose your day here: {link}', NUDGE = 'Hi {name}, do you still want {item}? You can choose your day here: {link}'
const LINES = ['I sent you the details in a message.', 'Please look in your messages.', 'The price and the link are in your messages.']
/** Stands under every first message. The seller cannot take it away: people have a right to know. */
export const AUTO_LINE = 'This is an automatic message. I read your answer myself.'
export const newFlow = (): Flow => ({ place: 'instagram', posts: null, post: null, match: 'meaning', words: [], until: null, item: null, message: MESSAGE, lines: [...LINES], ways: [] })
export const reminder = (hours = 4): Way => ({ when: 'quiet', hours, text: NUDGE })

// ── what may never go out alone ──
const FOLLOW = new RegExp(String.raw`\b(?:follow|like|share|tag|subscribe)\b[^.!?\n]{0,40}\b(?:to get|first|then|for the|before|and (?:i|we)(?:'ll| will)?|unlock)`
  + String.raw`|\b(?:first|after you|once you|must|if you)\b[^.!?\n]{0,20}\b(?:follow|like|share|tag|subscribe)\b`, 'i')
const OUTSIDE = /https?:\/\/|www\.|\b[a-z0-9-]+\.(?:com|in|net|store|me|link|io|co|org|shop)\b/i, PRICE = /(?:₹|\brs\.?|\binr)\s*\d/i
const PROMISE = /\b(?:allerg\w*|nut[- ]?free|nuts?|gluten|safe (?:for|to)|guarantee\w*|100 ?% safe)\b|एलर्जी|అలర్జీ/i
export const isPromise = (text: string) => PROMISE.test(text)
const size = (text: string) => new TextEncoder().encode(text).length
/** Words for the seller. `stop`: with this fault it cannot be turned on. */
export type Fault = { step: string; say: string; stop: boolean }

/** One text that goes out by itself. `blanks`: which may stand in it. `hasItem`: nothing when there is no item at all here. */
export function checkText(text: string, { blanks = ['name', 'item', 'price', 'link'], hasItem = false, most = LIMITS.text as number, first = false } = {}): { say: string; stop: boolean }[] {
  const out: { say: string; stop: boolean }[] = [], no = (say: string) => out.push({ say, stop: true })
  if (!text.trim()) no('The words are missing.')
  // The blanks grow: a name, a link. So there is some room to spare.
  if (text.length > most || size(text) + (first ? size(AUTO_LINE) + 1 : 0) + (text.includes('{link}') ? 150 : 0) > LIMITS.bytes) no('This is too long.')
  if (FOLLOW.test(text)) no('"Follow, like or share first" is forbidden by Instagram and Facebook. It can cost you the account.')
  if (OUTSIDE.test(text)) no('Only links to your own page. Use {link}.')
  if (PROMISE.test(text)) no('Allergies and "it is safe" are never answered by themselves. You answer these.')
  const odd = [...text.matchAll(/\{([^{}]*)\}/g)].map(m => m[1]!).find(b => !blanks.includes(b))
  if (odd !== undefined || /[{}]/.test(text.replace(/\{[^{}]*\}/g, ''))) no(odd === undefined ? 'One of the signs { and } is missing.' : `{${odd}} cannot stand here.`)
  else if (!hasItem && /\{(?:item|price|link)\}/.test(text) && blanks.includes('item')) no('Choose the item, or the price cannot be filled in.')
  if (PRICE.test(text)) out.push({ say: 'A typed price gets old. With {price} it is always right.', stop: false })
  return out
}

/** `item`: the chosen item as it is now. `taken`: another flow that answers under the same post already. */
export function check(f: Flow, { item, taken, today }: { item?: { live: boolean; priced: boolean; soldOut: boolean }; taken?: string; today: string }): Fault[] {
  const out: Fault[] = [], no = (step: string, say: string) => out.push({ step, say, stop: true })
  const text = (step: string, words: string, more: Parameters<typeof checkText>[1] = {}) => out.push(...checkText(words, { hasItem: Boolean(f.item), ...more }).map(x => ({ step, ...x })))
  if (!f.posts || (f.posts === 'chosen' && !f.post)) no('start', 'Choose the post.')
  if (f.match === 'words' && !f.words.length) no('start', 'Write at least one word.')
  if (f.until && f.until < today) no('start', 'The last day is already over.')
  if (taken) no('start', `"${taken}" has an automatic reply already. One post has one.`)
  if (f.item && !item) no('start', 'This item is gone. Please choose another.')
  else if (item && !item.live) no('start', 'Buyers do not see this item. Put it on your page first.')
  else if (item?.soldOut) no('start', 'This item is sold out.')
  else if (item && !item.priced && /\{price\}/.test([f.message, ...f.ways.map(w => w.text)].join())) no('start', 'This item has no price yet.')
  text('message', f.message, { first: true })
  for (const l of f.lines) text('lines', l, { blanks: [], most: LIMITS.line })
  for (const [i, w] of f.ways.entries()) {
    if (w.when === 'ask' && !w.about.trim()) no(`way-${i}`, 'What do they ask about?')
    if (w.when === 'ask' && isPromise(w.about)) no(`way-${i}`, 'Questions about allergies always come to you. A wrong answer can make somebody ill.')
    if (w.when === 'quiet' && !(w.hours >= 1 && w.hours <= LIMITS.hours)) no(`way-${i}`, `1 to ${LIMITS.hours} hours. After 24 hours the talk closes.`)
    text(`way-${i}`, w.text)
  }
  return out
}

/** Puts today's facts into the blanks. */
export const fill = (text: string, facts: Record<string, string>) => text.replace(/\{(\w+)\}/g, (all, name: string) => facts[name] ?? all)

/** When a reminder may go: never from 9 PM to 8 AM, and never after the talk has closed. Then there is none. */
export function remindAt(wrote: Date, hours: number): Date | undefined {
  const at = new Date(wrote.getTime() + hours * HOUR), clock = clockOf(at), day = dayOf(at)
  const then = clock >= '21:00' ? moment(addDays(day, 1), '08:00') : clock < '08:00' ? moment(day, '08:00') : at
  return then.getTime() <= wrote.getTime() + DAY - HOUR / 2 ? then : undefined
}

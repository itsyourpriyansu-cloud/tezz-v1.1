// The seller's own list, in one sentence: "remind me to buy pink silk Friday at 3", "silk wala task hata do".
// Plain rules, no AI: a sentence counts only when it says task, my list, remind me or yaad dilana, or names a task that is there.
import { today } from '../../core/time.ts'
import { fold } from '../ai/index.ts'
import { plainWords, spell } from './tongues.ts'
import { daysIn, hourIn, numbers, span } from './values.ts'

export type Todo = { tool: 'task_list' | 'task_add' | 'task_change' | 'task_done' | 'task_delete'; title?: string; day?: string; hour?: string; open?: true }

// Every word becomes one letter, so a sentence can be read like "A D N T o o o": add, a, task, to, and the rest.
const CLASS = new Map<string, string>()
for (const [letter, words] of Object.entries({
  P: 'please pls hey ok okay can you could kindly zara jara i want need', A: 'add create make write put new insert note set naya nayi naye',
  j: 'jodo jod jodna jodiye daalo daal dal dalo daalna likho likh likhna banao bana laga lagao lagana',
    L: 'show see view which what dikhao dikha dikhana batao check how kya kaun kaunse kitne pending',
  X: 'delete remove erase hatao hata hatana hataiye mitao mita mitana nikalo nikal cancel clear',
    C: 'change update edit rename move shift postpone reschedule badlo badal badalna badalo push badha badhao aage',
  F: 'done tick finish finished complete completed khatam khatm poora pura', U: 'reopen untick undone incomplete wapas',
  N: 'task tasks taask todo todos reminder reminders', W: 'kaam', l: 'list', M: 'my mera meri mere apna apni apne own', D: 'a an it one ek the this that wala wali wale vala vali vaale',
  T: 'to', K: 'ko ka ki ke', I: 'in on into mein me men', H: 'karo kar kardo karna kariye do dena dijiye de lo lena hai cheyi cheyandi', G: 'gaya gayi gaye gya chuka chuki diya diye liya', h: 'ho',
  r: 'remind', y: 'yaad', d: 'dila dilana dilao dilaana dilaao dilaiye rakhna rakho', m: 'mujhe mujhko', f: 'for that called named saying as', k: 'mark', n: 'not nahi',
})) for (const w of words.split(' ')) if (!CLASS.has(fold(w))) CLASS.set(fold(w), letter)

type Said = { words: string[]; s: string }
/** Other ways to say the same: "don't forget to buy sugar", "task add buy sugar". "What are you able to do" is no list. */
const same = (text: string) => text.replace(/^\s*(?:please\s+)?(?:don['\u2019]?t|do not)\s+(?:let me\s+)?forget\s+(?=to\b|that\b)/i, 'remind me ')
  .replace(/^\s*(task|reminder)\s+add\s+(?!kar|kijiye)/i, 'add $1 ').replace(/\bto[- ]do\b(?=\s*(?:lists?\b|tasks?\b|:))|(?<=\b(?:my|new|another|ek|naya|mera|meri)\s)to[- ]do\b/gi, 'todo')
function read(text: string): Said {
  const words = same(text).replace(/([:,])(?=\S)(?!\d)/g, '$1 ').trim().split(/\s+/).filter(w => /[\p{L}\p{N}]/u.test(w))
  return { words, s: words.map(w => CLASS.get(fold(spell(w))) ?? 'o').join('') }
}
const WEEK = '(?:sun|mon|tues|wednes|thurs|fri|satur)day', MONTH = '(?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*'
const AFTER = '(?:ko|tak|ke liye|ke din|se pehle)'
const DAY = new RegExp(String.raw`^(?:(?:by|on|for|before|till|until|this|next|coming|due|is|agle)\s+)*(?:today|tomorrow|day after tomorrow|aaj|kal|parso|parson|${WEEK}|\d{1,2}(?:st|nd|rd|th)?\s+(?:of\s+)?${MONTH}|week)(?:\s+(?:${AFTER}|morning|evening|night))*[.,!:]*$`, 'i')
const MARKED = new RegExp(String.raw`^(?:by|on|for|before|till|until|due)\s|\s${AFTER}[.,!:]*$`, 'i')
/** The day in some words, and the words without it. In the middle it needs a sign such as "by" or "ko", so "Prepare Sunday menu" keeps its Sunday. */
function dayIn(words: string[]): { day?: string; rest: string[] } {
  for (let size = Math.min(6, words.length); size > 0; size--) for (let at = 0; at + size <= words.length; at++) {
    const said = plainWords(words.slice(at, at + size).join(' ')).trim(), edge = at === 0 || at + size === words.length
    if (!DAY.test(said) || !(edge || MARKED.test(said))) continue
    const s = span(said), day = s && s.to >= today() ? s.to : daysIn(said).at(-1)
    if (day) return { day, rest: [...words.slice(0, at), ...words.slice(at + size)] }
  }
  return { rest: words }
}
const HOUR = /(?:^|\s)(?:at\s+)?\d{1,2}(?:[:.]\d\d)?\s*(?:am|pm|baje)(?:\s+(?:ko|par|pe))?(?=\s|[.,!]|$)|(?:^|\s)at\s+(?:0?\d|1[0-2])(?:[:.]\d\d)?(?=\s*[.,!]?(?:$|\s+(?:to|on|by|today|tomorrow)\b))/i
/** What is left when the command, the day and the hour are gone. "At 5 pm to call Priya" becomes "Call Priya" and 17:00. */
function titleOf(words: string[]): Pick<Todo, 'title' | 'day' | 'hour'> {
  const all = words.join(' '), plain = plainWords(all), at = HOUR.exec(all) ?? HOUR.exec(plain), hour = at ? hourIn(at[0], '08:00') : undefined
  const left = hour && at ? (HOUR.test(all) ? all : plain).replace(HOUR, ' ').trim().split(/\s+/) : words, { day, rest } = dayIn(left)
  const bare = rest.join(' ').replace(/^(?:(?:to|that|ki|for|and|saying|about(?:\s+the)?)\s+|[:,.\-\u2013"\u201c]\s*)+/i, '').replace(/[\s:,.\-\u2013"\u201d]+$/, '')
    .replace(/^bye?\s+(?=\S)/i, 'buy ')                          // the microphone writes "buy" as "by", and the day is taken out already
  return { day, hour, title: /[\p{L}\p{N}]/u.test(bare) ? (bare[0]!.toUpperCase() + bare.slice(1)).slice(0, 120) : undefined }
}
const START = /^P*(?:A[TI][MD]*N?l|r[Im]|m?yd[HK]*|[ADM]*[NW]l?I?(?:jH*|AH+)?)/, END = /(?:K?[ADM]*[NW]I?[Aj]H*|M?l?I?[Aj]H*|A?D*[TI][MD]*(?:N?l|N)|K*yd[HK]*)$/
function toAdd({ words, s }: Said): Todo {
  const start = START.exec(s)?.[0].length ?? /^P*A(?=.*(?:[TI][MD]*N?l?|N)$)|^P+(?=T.*l$)|^m(?=.*yd)|^M?N?lI/.exec(s)?.[0].length ?? 0, left = s.slice(start), end = END.exec(left)?.[0].length ?? 0
  return { tool: 'task_add', ...titleOf(words.slice(start, words.length - end)) }
}

const plain = (w: string) => fold(spell(w)).replace(/s$/, ''), SMALL = new Set(['te', 'and', 'for', 'to', 'of', 'ka', 'ki', 'ke', 'ko', 'a', 'in', 'on'])
const parts = (text: string) => (text.match(/[\p{L}\p{M}\p{N}]+/gu) ?? []).map(w => plain(w) || w)
/** The tasks a sentence names, best first: how much of each title was said. */
export function named<T extends { title: string }>(text: string, tasks: T[]): { found: T[]; share: number } {
  const said = new Set(parts(text)), best = (t: T) => { const own = [...new Set(parts(t.title).filter(w => !SMALL.has(w)))]; return own.length ? own.filter(w => said.has(w)).length / own.length : 0 }
  const shares = tasks.map(best), share = Math.max(0, ...shares)
  return { found: share ? tasks.filter((_, i) => shares[i] === share) : [], share }
}

/** What the seller wants with the list, or nothing when the sentence is about something else. `titles` are the tasks that are there. `it`: we just spoke about one of them. */
export function todo(text: string, titles: string[] = [], it = false): Todo | undefined {
  const said = read(text), { s, words } = said, english = plainWords(text)
  const reminds = /r[Im]/.test(s) || /yd/.test(s), list = /[MN]l/.test(s) && !numbers(english).some(n => n >= 10), kaam = /W/.test(s) && /[AjX]/.test(s) && !/L/.test(s)
  const sure = /N/.test(s) || reminds || list || kaam, best = named(text, titles.map(title => ({ title })))
  // "I bought the boxes, mark it done" and "ribbon wala kaam ho gaya" name the task without the word.
  if (/k[Df]*F$/.test(s) && best.share >= 0.5 || /DW/.test(s) && /G/.test(s) && best.share > 0) return { tool: 'task_done' }
  if (!sure && !it && !(best.share === 1 && best.found[0]!.title.trim().includes(' '))) return undefined
  // "Send Priya a payment reminder" and "Priya ko yaad dilao" are for a buyer, not for this list.
  if (/N|yd/.test(s) && !/m|r[Im]/.test(s) && !/\btasks?\b|टास्क/i.test(text)
    && (/\b(?:send|bhej\w*|pampandi|pampu|payment|balance|baaki paise)\b|\btz-\w+/i.test(english) || /Ky/.test(s))) return undefined
  if (sure && best.share && /^P*(?:make|set|put)\b/i.test(text.trim()) && /N/.test(s)) {
    const { day, rest } = dayIn(words.slice(s.lastIndexOf('N') + 1))
    if (day && !rest.length) return { tool: 'task_change', day }
  }
  if (sure && (/^P*A[TI][MD]*N?l./.test(s) || /AD+[TI][MD]*N?l$/.test(s) || /^P*A.*[TI][MD]*N$/.test(s) || /^\s*(?:please\s+)?(?:add|create)\b/i.test(text) && /N$/.test(s))) return toAdd(said)
  const starts = /^P*(?:D*A[ADM]*[NW]|[DM]*N[Il]*(?:jH*|AH+))/.test(s) || /^P*(?:new\s+)?(?:task|to-?do|reminder)\s*:/i.test(text.trim())
  if (sure && (starts || (reminds && !/^P*X/.test(s)) || (/^P*A/.test(s) && /[TI][MD]*N?l$/.test(s)))) return toAdd(said)
  if (/U|nF/.test(s)) return { tool: 'task_done', open: true }
  if (/^P*(?:[DM]*N)?X|XH*$/.test(s)) return { tool: 'task_delete' }
  if (/C/.test(s) && !/[Aj]H*$/.test(s)) return changed(said)
  if (sure && /[Aj]H*$/.test(s)) return toAdd(said)
  if (/^P*[kFA]|F[HhG]*$|(?:h|H)G+H?$/.test(s) && /F|G/.test(s)) return { tool: 'task_done' }
  if (sure && /H+$/.test(s) && !/L/.test(s) && dayIn(words.slice(0, s.search(/H+$/))).day) return changed(said)
  // "What are my tasks today" is about the whole day: orders, buyers and this list together.
  if (sure && !reminds && (!/\b(?:today|aaj|tonight|ivala|ee ?roju|nedu)\b/i.test(english) || list)) return { tool: 'task_list' }
  return undefined
}
/** "... to Friday" is a new day, "... to buy pink silk" new words. In Hindi the day stands before "kar do", and new words after "badal kar". */
function changed({ words, s }: Said): Todo {
  const end = s.search(/[CH]+$/), body = words.slice(0, end > 0 ? end : undefined), then = /CH(?=.)/.exec(s.slice(0, body.length)),
    to = Math.max(s.slice(0, body.length).lastIndexOf('T'), then ? then.index + 1 : -1)
  if (to > 0 && to < body.length - 1) return { tool: 'task_change', ...titleOf(body.slice(to + 1)) }
  for (let from = 0; from < body.length; from++) { const { day, rest } = dayIn(body.slice(from)); if (day && !rest.length) return { tool: 'task_change', day } }
  return { tool: 'task_change' }
}

// The seller writes in any Indian language, in its own letters or in English ones. The rules for days, hours and amounts read English,
// so this puts the English word in the place of every word they need. All else, and the sentence that is kept, stays as it was written.
import { fold } from '../ai/index.ts'
import { DAY_PARTS, JOINS, WORDS } from './words.ts'

// Nine Indian scripts sit in the same order in Unicode, so one table spells them all. Urdu writes few vowels, so its letters have their own list.
const LETTERS = 'k kh g gh n ch ch j jh n t th d dh n t th d dh n n p ph b bh m y r r l l l v sh sh s h'.split(' ')
const VOWELS: Record<number, string> = {
  5: 'a', 6: 'a', 7: 'i', 8: 'i', 9: 'u', 10: 'u', 11: 'ru', 13: 'e', 14: 'e', 15: 'e', 16: 'ai', 17: 'o', 18: 'o', 19: 'o', 20: 'au',
  114: 'a', 78: 't', 122: 'n', 123: 'n', 124: 'r', 125: 'l', 126: 'l', 127: 'k', 1: 'n', 2: 'n', 3: 'n', 112: 'n', 95: 'y', 92: 'r', 93: 'r',
}
const SIGNS: Record<number, string> = { 62: 'a', 63: 'i', 64: 'i', 65: 'u', 66: 'u', 67: 'ru', 69: 'e', 70: 'e', 71: 'e', 72: 'ai', 73: 'o', 74: 'o', 75: 'o', 76: 'au', 77: '', 87: '' }
const URDU = Object.fromEntries(`ا a,آ a,ب b,پ p,ت t,ٹ t,ث s,ج j,چ ch,ح h,خ kh,د d,ڈ d,ذ z,ر r,ڑ r,ز z,ژ z,س s,ش sh,ص s,ض z,ط t,ظ z,ع a,غ g,ف f,ق k,ک k,ك k,گ g,ل l,م m,ن n,ں n,و o,ہ h,ھ h,ة h,ی i,ي i,ے e,ئ y`
  .split(',').map(p => p.split(' ') as [string, string]))

/** Any Indian script in English letters: பிரியா gives piriya. English stays as it is. */
export function spell(text: string): string {
  let out = '', open = false, north = false                 // open: a consonant whose built-in "a" is still possible. In the north a last one is silent.
  const say = (ended: boolean) => { if (open && !(north && ended)) out += 'a'; open = false }
  for (const c of text.normalize('NFC').replace(/[\u200c\u200d]/g, '')) {
    const code = c.codePointAt(0)!, indian = code >= 0x900 && code < 0xd80, at = code & 127
    if (!indian) { say(true); out += URDU[c] ?? c; continue }
    if (at === 60 || at === 113) continue                    // the dot under a letter, and the Punjabi doubling mark
    if (at >= 102 && at <= 111) { say(true); out += at - 102; continue }
    if (at in SIGNS) { open = false; out += SIGNS[at]; continue }
    say(false)
    north = code < 0xb80
    if (at >= 21 && at <= 57) { out += LETTERS[at - 21]; open = true } else out += VOWELS[at] ?? ' '
  }
  say(true)
  return out
}

// Words typed in English letters and words in their own letters never share a key, or the Hindi for May would be found in "tell me". Urdu has too few vowels to spell.
const LATIN = /^[\p{Script=Latin}\p{M}*]+$/u
const key = (word: string) => /\p{Script=Arabic}/u.test(word) ? word : LATIN.test(word) ? fold(word) : `~${fold(spell(word))}`
const keys = (words: string) => new Set(words.split(' ').map(key))
const JOIN = keys(JOINS), PART = keys(DAY_PARTS), EXACT = new Map<string, string>(), STEMS: [string, string][] = []
for (const [english, words] of Object.entries(WORDS)) for (const w of words.split(/\s+/)) {
  const bare = w.replace('*', ''), south = /[\u0b80-\u0d7f]\*$/u.test(w) && /\p{L}$/u.test(bare), k = south ? key(bare).replace(/a$/, '') : key(bare)
  if (k.length < 2) continue
  EXACT.set(k, english)
  if (w.endsWith('*')) STEMS.push([k, english])
}
STEMS.sort((a, b) => b[0].length - a[0].length)
const PIECE = /[\p{L}\p{M}\u200c\u200d]+|\d+|[^\p{L}\p{M}\u200c\u200d\d]+/gu, WORD = /\p{L}/u

// ── a name inside a word of another script, or with an ending: பிரியாவிடம் and Priyayude both hold Priya ──
const ENDING = /^(?:s|y?ude|y?odu|yod|kitta|ku|kku|kke|ge|ke|ki|la|chi|cha|che|na|ne|no|ni|nu|da|di|de|r|er|y?e|av?in|vin)$/
/** Tamil writes b and p, d and t, g and k with one letter each. Every other script tells them apart, so there they stay apart. */
function even(word: string, tamil = false): string {
  const w = fold(word.toLowerCase().replace(/ؤ/g, 'u').replace(/c(?=[eiy])/g, 's').replace(/ch|sh|j|z/g, 's').replace(/x/g, 'ks').replace(/ph/g, 'f').replace(/w(?=[^aeiou]|$)/g, 'u'))
    .replace(/[cq]/g, 'k').replace(/[jz]/g, 's').replace(/w/g, 'v').replace(/vu/g, 'u').replace(/y/g, 'i').replace(/h/g, '')
  return (tamil ? w.replace(/g/g, 'k').replace(/[bf]/g, 'p').replace(/d/g, 't') : w).replace(/(.)\1+/g, '$1')
}
const bones = (word: string) => word.replace(/[aeiou]/g, '')
/** How many letters differ. */
function distance(a: string, b: string): number {
  let row = Array.from({ length: b.length + 1 }, (_, i) => i)
  for (let i = 1; i <= a.length; i++) {
    const next = [i]
    for (let j = 1; j <= b.length; j++) next[j] = Math.min(row[j]! + 1, next[j - 1]! + 1, row[j - 1]! + Number(a[i - 1] !== b[j - 1]))
    row = next
  }
  return row[b.length]!
}
/** The name that this word stands for. `most`: how many letters may differ. */
function nameIn(word: string, names: string[], most = 2): string | undefined {
  if (LATIN.test(word)) {
    const w = word.toLowerCase(), same = names.find(n => n.toLowerCase() === w)
    return same || !most ? same && word : names.find(n => n.length > 3 && w.length > n.length && w.startsWith(n.toLowerCase()) && ENDING.test(w.slice(n.length)))
  }
  const tamil = /\p{Script=Tamil}/u.test(word), said = even(spell(word), tamil)
  if (said.length < 3) return undefined
  // The same consonants, and hardly another vowel. Meera is never taken for Meena.
  const near = names.map(name => {
    const n = even(name, tamil)
    let far = 9
    for (let end = Math.max(2, n.length - 2); end <= Math.min(said.length, n.length + 2); end++) {
      if ((end === said.length || (n.length > 3 && end >= n.length && said[end - 1] === n.at(-1))) && bones(said.slice(0, end)) === bones(n)) far = Math.min(far,
        distance(said.slice(0, end), n) + (end === said.length ? 0 : 0.5))
    }
    return { name, far }
  }).filter(x => x.far <= Math.min(most, x.name.length > 3 ? 2 : 1)).sort((a, b) => a.far - b.far)
  return near[0] && near[0].far < (near[1]?.far ?? 9) ? near[0].name : undefined
}
/** A word of an item: the same consonants, and close enough that करते is never a kurti. */
function itemIn(word: string, items: string[]): string | undefined {
  if (LATIN.test(word)) return undefined
  const tamil = /\p{Script=Tamil}/u.test(word), said = even(spell(word), tamil)
  return said.length < 3 ? undefined : items.find(i => {
    const n = even(i.replace(/ies$/i, 'i').replace(/s$/i, ''), tamil), b = bones(n)
    if (b.length < 3) return false
    for (let end = n.length - 2; end <= Math.min(said.length, n.length + 2); end++) {
      if (bones(said.slice(0, end)) === b && said.length - end <= 6 && distance(said.slice(0, end), n) <= (b.length > 3 ? 3 : n.length > 5 ? 2 : 1)) return true
    }
    return false
  })
}

const digit = (d: string) => String(/[۰-۹]/.test(d) ? d.codePointAt(0)! - 0x6f0 : spell(d))
const MONTHS = 'January|February|March|April|May|June|July|August|September|October|November|December|Jan|Feb|Mar|Apr|Jun|Jul|Aug|Sep|Oct|Nov|Dec'
/** The sentence with English in the places the rules look at. `names` are first names of buyers, `items` the words in item titles. */
export function plainWords(text: string, names: string[] = [], items: string[] = []): string {
  // दर is "rate", and before a weekday it is "every". ਅਜੇ is "still" in Punjabi, and "today" in Gujarati.
  const parts = text.normalize('NFC').replace(/(?<!\p{L})[दદ][रર](?=\s+\S*[वવ][ाા][रર])/gu, 'हर').replace(/(?<!\p{L})ਅਜੇ(?!\p{L})/gu, 'ਹਾਲੇ')
    .replace(/[०-९০-৯੦-੯૦-૯௦-௯౦-౯೦-೯൦-൯۰-۹]/g, digit).replace(/؟/g, '?').replace(/[।۔]/g, '.').match(PIECE) ?? [], out: string[] = []
  /** The word `far` places away, without the spaces between. */
  const solid = (from: number, step: number, far = 1) => {
    for (let i = from, n = 0; i >= 0 && i < parts.length && n < far; i += step) if (parts[i]!.trim() && ++n === far) return parts[i]!
    return ''
  }
  const short = parts.filter(p => WORD.test(p)).length <= 3       // "yes" is only an answer by itself: ਹਨ is "are"
  for (const [i, part] of parts.entries()) {
    if (!WORD.test(part)) { out.push(part); continue }
    const k = key(part), latin = LATIN.test(part), before = solid(i - 1, -1)
    const joins = JOIN.has(k) && (/\d$/.test(before) || EXACT.get(key(before)) === 'baje' || /\d/.test(solid(i - 1, -1, 2))) && [1, 2, 3].some(n => /^\d/.test(solid(i + 1, 1, n)))
    const silent = PART.has(k) || (/^(?:~?ta|~?tar)$/.test(k) && /\d$/.test(before))
    const found = joins ? 'to' : silent ? '' : nameIn(part, names, 0) ?? EXACT.get(k) ?? nameIn(part, names)
      ?? STEMS.find(([s]) => s.length >= 4 && k.startsWith(s) && (!latin || s.length >= 5))?.[1] ?? itemIn(part, items)
    // 12க்கு and 10টা: an ending that sticks to a number.
    out.push((/\d$/.test(out.at(-1) ?? '') && !latin ? ' ' : '') + (found === 'yes' && !short ? part : found ?? part))
  }
  // "January 5" is said more often than "5 January" in the south.
  return out.join('').replace(/\bcup cakes?\b/gi, 'cupcakes').replace(/\bell?a(?= (?:Sun|Mon|Tues|Wednes|Thurs|Fri|Satur)day)/gi, 'every')
    .replace(new RegExp(String.raw`(?<!\d\s*)\b(${MONTHS})\s+(\d{1,2})(?!\s*(?::|baje|am\b|pm\b|%|\d))`, 'g'), '$2 $1')
}
/** The seller's own words after "Priya ko bolo" or "பிரியாவிடம் சொல்லு", untouched. */
export function afterTell(text: string, name: string): string | undefined {
  const parts = text.match(PIECE) ?? [], words = parts.flatMap((p, i) => WORD.test(p) ? [i] : []), at = words.findIndex(i => nameIn(parts[i]!, [name]) !== undefined)
  const tell = at < 0 ? undefined : words.slice(at + 1, at + 4).find(i => EXACT.get(key(parts[i]!)) === 'tell')
  return tell === undefined ? undefined
    : parts.slice(tell + 1).join('').replace(/^[\s:]*(?:(?:do|dena|dijiye|ki|ke|that|ani|enu|endru|के|कि|की|दो|ਕਿ|કે|যে)\s+)*/u, '').trim() || undefined
}

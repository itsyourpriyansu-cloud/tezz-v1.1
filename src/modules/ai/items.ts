// What the shop sells: which item a buyer means, and what may be said about it. Nothing is guessed. What is not filled in goes to the seller.
import type { Language } from './model.ts'
import { type Facts, ITEM_LINES, put, WORDS } from './sentences.ts'
import { close, fold, folded, measures, tokens } from './text.ts'

export type ForSale = {
  title: string; about: string; fromPaise: number | null; sizes: { label: string; paise: number; stock: number | null }[]; extras: { name: string; paise: number }[]
  egg: 'eggless' | 'with_egg' | 'if_asked' | null; notice: string | null; details: Record<string, string>
  /** Agreed with this one buyer, and not on the shop's page. Only the seller knows more about it. */
  own?: boolean
}
type Words = Record<Language, string>
const LANGUAGES: Language[] = ['en', 'hi', 'te']
const all = (make: (l: Language) => string): Words => Object.fromEntries(LANGUAGES.map(l => [l, make(l)])) as Words
const same = (v: string | undefined) => v?.trim() ? all(() => v.trim()) : undefined
export const rupees = (paise: number) => '₹' + (paise / 100).toLocaleString('en-IN')

const soldOut = (i: ForSale) => i.sizes.length > 0 && i.sizes.every(s => s.stock === 0)
function price(i: ForSale): Words | undefined {
  // An item "from" a price needs the seller, so the price is never given as the last one.
  if (i.fromPaise) return all(l => put(WORDS.from![l], { from: rupees(i.fromPaise!) }))
  if (!i.sizes.length) return undefined
  const list = i.sizes.length === 1 ? rupees(i.sizes[0]!.paise) : i.sizes.map(s => `${rupees(s.paise)} for ${s.label}${s.stock === 0 && !soldOut(i) ? ' (sold out)' : ''}`).join(', ')
  return all(l => list + i.extras.map(x => put(WORDS.more![l], { more: rupees(x.paise), pick: x.name })).join('') + (soldOut(i) ? WORDS.sold_out_price![l] : ''))
}
function stock(i: ForSale): Words | undefined {
  if (!i.sizes.length || i.sizes.some(s => s.stock === null)) return undefined      // made to order, so only the seller knows
  const left = i.sizes.filter(s => s.stock! > 0), sizes = left.length < i.sizes.length ? ` (${left.map(s => s.label).join(', ')})` : ''
  return left.length ? all(l => put(WORDS.in_stock![l], { sizes })) : WORDS.sold_out!
}
/** What each topic reads from an item. */
const ABOUT: Record<string, (i: ForSale) => Words | undefined> = {
  newprice: price, services: price, stock,
  details: i => same([i.about.replace(/\.$/, ''), i.details.includes].filter(Boolean).join('. Includes ')),
  lead_time: i => same(i.notice ?? undefined), eggless: i => i.egg ? WORDS[i.egg] : undefined,
  servings: i => same(i.details.serves?.replace(/ ?(?:people|persons?|logon?|mandi)\.?$/i, '')), lasts: i => same(i.details.keeps), material: i => same(i.details.material),
  sizes: i => i.sizes.length > 1 ? same(i.sizes.map(s => s.label).join(', ')) : undefined,
}
/** Details with a topic of their own. Every other one is found by its name. */
const KNOWN = new Set(['serves', 'keeps', 'material', 'includes'])
export const ofItem = (topic: string) => topic in ABOUT || topic.startsWith('own ')
export const detailTopic: Record<string, string> = { serves: 'servings', keeps: 'lasts', material: 'material' }
/** "Can it travel by car?" finds the seller's own detail "Travels by car". */
export function ownDetail(message: string, earlier: string[], items: ForSale[]): string | undefined {
  const said = tokens(message), it = named(message, items) ?? earlier.map(line => named(line, items)).find(i => i)
  const found = Object.keys(it?.details ?? {}).filter(k => !KNOWN.has(k)).map(k => ({ k, n: tokens(k).filter(w => w.length > 2 && said.some(s => close(s, w))).length }))
    .filter(f => f.n).sort((a, b) => b.n - a.n)
  return found[0] && found[0].n !== found[1]?.n ? `own ${found[0].k}` : undefined
}

// ───────── which item? ─────────
const TALK = /\b(?:materials?|colou?rs?|sizes?|weight|includ\w*)\b/gi, MINE = /\b(?:my|mera|meri|mere|naa)\b/i
/** "Cake" fits every cake, so a word counts less the more items share it. */
function matches(message: string, items: ForSale[]): { found: ForSale[]; best: number } {
  const said = tokens(message), titles = items.map(i => [...new Set(tokens(i.title))]), counts = new Map<string, number>()
  for (const word of titles.flat()) counts.set(word, (counts.get(word) ?? 0) + 1)
  const scores = titles.map(words => words.filter(w => said.some(s => close(s, w))).reduce((sum, w) => sum + 1 / counts.get(w)!, 0)), best = Math.max(0, ...scores)
  return { found: best ? items.filter((_, i) => scores[i]! > best - 0.01) : [], best }
}
function candidates(message: string, items: ForSale[]) {
  const own = items.filter(i => i.own), mine = MINE.test(message) && matches(message, own).best
  const { found, best } = matches(own.length ? message.replace(TALK, ' ') : message, mine ? own : items)
  const theirs = found.filter(i => i.own), group = theirs.length ? theirs : found, asked = measures(message)
  // "250 g" and "500 g" in two titles make two items.
  if (!asked.length || !group.some(i => measures(i.title).length)) return { group, best, conflict: false }
  const fit = group.filter(i => { const listed = measures(i.title); return asked.every(n => listed.includes(n)) })
  return { group: fit, best, conflict: !fit.length }
}
export function named(message: string, items: ForSale[]): ForSale | undefined {
  const { group, best } = candidates(message, items)
  return group.length === 1 && (group[0]!.own || best >= 0.5) ? group[0] : undefined
}
/** Something is asked for that the item does not have: another weight, or more work. Then only the seller can name a price. */
function special(message: string, i: ForSale): boolean {
  const text = [i.title, i.about, ...i.sizes.map(s => s.label), ...i.extras.map(x => x.name), ...Object.values(i.details)].join(' '), known = tokens(text), offered = measures(text)
  return tokens(message).some(w => w.length > 2 && !known.some(k => close(k, w))) || measures(message).some(a => !offered.includes(a))
}

// ───────── what is said ─────────
export type Found = { lines: string[]; facts: Facts; asksBack?: boolean }
const only = (line: string, facts: Facts): Found => ({ lines: [line], facts })
function say(topic: string, language: Language, i: ForSale): Found | undefined {
  if (topic.startsWith('own ')) return { lines: ITEM_LINES.own![language], facts: { listing: i.title, label: topic.slice(4).replaceAll('_', ' '), detail: i.details[topic.slice(4)]! } }
  const value = ABOUT[topic]!(i)
  return value && { lines: ITEM_LINES[topic]![language], facts: { listing: i.title, detail: value[language] } }
}
const short = (i: ForSale) => i.fromPaise ? `${i.title} from ${rupees(i.fromPaise)}` : i.sizes.length === 1 ? `${i.title} ${rupees(i.sizes[0]!.paise)}` : `${i.title} ${price(i)?.en ?? ''}`.trim()
const MOST = 6

const WANT = folded('want wanna need order buy looking chahiye chaiye kavali')
const BESIDE = folded('i am im m bro yaar mujhe mujhko hame humko naaku naku maaku some something birthday anniversary party gift')
const NOT_PLAIN = folded('not don dont no never nahi vaddu cancel my mera meri naa another more like this that these those same such aisa aisi waisa ilanti alanti photo picture design instead')
/** "I want a cake": the items that fit. Nothing when more is said, such as a day or a number of pieces. Only the seller can answer that. */
export function wanted(message: string, items: ForSale[]): ForSale[] | undefined {
  const words = fold(message).split(' ')
  if (/\p{Nd}/u.test(message) || !words.some(w => WANT.has(w)) || words.some(w => NOT_PLAIN.has(w))) return undefined
  const kind = tokens(message).filter(w => !WANT.has(w) && !BESIDE.has(w))
  if (!kind.length && !/\b(?:order|buy)\b/i.test(message)) return undefined
  const fit = items.filter(i => !i.own && price(i) && !soldOut(i) && kind.every(w => tokens(i.title).some(t => close(t, w))))
  return fit.length && fit.length <= MOST ? fit : undefined
}
export const offer = (items: ForSale[], language: Language): Found => items.length === 1
  ? only(WORDS.offer_one![language], say('newprice', language, items[0]!)!.facts) : only(WORDS.offer_many![language], { listing_all: items.map(short).join('; ') })

/** `message`: this sentence. `earlier`: what "it" may mean, newest first. `unresolved`: it is about an item, but we cannot tell which or how much. */
export function fromItems(topic: string, language: Language, message: string, earlier: string[], items: ForSale[], shopSaysIt: boolean): Found | 'unresolved' | undefined {
  if (!ofItem(topic) || !items.length) return undefined
  const { group, best, conflict } = candidates(message, items)
  if (conflict) return 'unresolved'
  if (group.length > 1 && group.every(i => measures(i.title).length) && new Set(group.map(i => tokens(i.title).join(' '))).size === 1) {
    if (group.length > 4 || group.some(i => i.own) || new Set(group.map(i => i.title)).size !== group.length) return 'unresolved'
    return { ...only(WORDS.which![language], { options: group.map(i => i.title).join(' / ') }), asksBack: true }
  }
  const it = group.length === 1 && (group[0]!.own || best >= 0.5) ? group[0] : undefined
  if (!it && ['services', 'stock'].includes(topic) && /^(?:do you (?:sell|stock|carry|make|offer)|can i buy)\s+/i.test(message)) return 'unresolved'
  if (it) return topic === 'newprice' && special(message, it) ? shopSaysIt ? 'unresolved' : undefined : say(topic, language, it)
  if (shopSaysIt) return undefined
  const before = earlier.map(line => named(line, items)).find(i => i)
  if (topic !== 'newprice' && topic !== 'services') return before && say(topic, language, before)
  // "Send your price list" and "what cakes do you have?" get a list. A price for something that is not there goes to the seller.
  const kind = tokens(message)
  if (!kind.length && topic === 'newprice' && before) return say(topic, language, before)
  const list = items.filter(i => !i.own && price(i) && kind.every(w => tokens(i.title).some(t => close(t, w))))
  return list.length && list.length <= MOST ? only(WORDS.all![language], { listing_all: list.map(short).join('; ') }) : undefined
}

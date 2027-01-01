// From what a buyer wrote to a sentence with blanks, or to "this is for the seller". It knows no database and sends nothing.
import { soundsAlone, withoutSayings } from '../../rules/danger.ts'
import { hidePrivate } from './checks.ts'
import { type ForSale, fromItems, named, ofItem, offer, ownDetail, wanted } from './items.ts'
import { classify, type Guess, type Language, type Trained } from './model.ts'
import { type Facts, FELT, GREET, type Said, sentence, welcomed } from './sentences.ts'
import { close, fold, folded, tokens } from './text.ts'

export type Asked = {
  unanswered: string; talk: Said[]; turn: number; facts: Facts; items: ForSale[]; can: (topic: string) => boolean
  /** They have an order or a price from us, so "the price" may be theirs. */
  ordered: boolean
}
export type Answer =
  | { do: 'reply'; line: string; facts: Facts; about: string[] }
  | { do: 'seller'; about: string[] } | { do: 'nothing' } | { do: 'feeling' } | { do: 'danger'; language: Language }

// Chosen by hiding a fifth of the lessons at a time. "least" is the lowest chance that counts as an answer. The seller limit is "seller" for one sentence,
// "extra" for each of several and "chat" for small talk. Below "low", a third of the replies had the wrong topic.
const LIMITS = { sure: 0.6, least: 0.3, danger: 0.1, seller: 0.3, extra: 0.2, chat: 0.5, whole: 0.5, understood: 0.3, low: 0.6 }
// Fun holds no question about the shop, so the reply holds no fact about it. Sad and lonely never get a ready reply at all.
const FUN = ['bored', 'happy', 'joke', 'howareyou'], FEELINGS = ['sad', 'lonely'], SMALL_TALK = ['thanks', 'hello', 'info', 'chat', ...FUN, ...FEELINGS]
const ABOUT_ORDER = ['balance', 'paid', 'price', 'ready', 'item', 'summary', 'order_ref', 'placed', 'handover', 'tracking']
// Another person's order is private, and a talk holds only the buyer's own.
const OTHERS = new RegExp("\\b(?:sister|cousin|friend|mother|mom|mummy|wife|husband|brother|daughter|aunt\\w*|behe?n|dost|saheli|neighbou?r|padosi|padosan|pakkinti|colleague"
  + "|room ?mate|classmate|relative|maa? (?:amma|akka|chelli|friend|cousin|vad[iu]na)|amma|akka|chelli)(?:'?s)?\\b", 'i')
const NAMED = /\b(?!(?:What|It|That|There|Here|Where|When|Who|How|Let|Today|Tomorrow)['’]s)\p{Lu}\p{Ll}+['’]s\b|\bother (?:buyers?|customers?|people)\b/u
// "And the pineapple one?" has no question in it. It goes on with the question before it.
const JOINING = /\b(?:and|also|or|then|what about|how about|sorry|oops|no|not that|actually|i mean|i meant|aur|ya|matlab|nahi|mari|kadu|leda|one|ones|wala|wali|vala|di|sangathi|enti)\b/gi
const OTHER_ONE = /^\s*(?:the other(?: one)?|dusra|doosra|rendodi|inkoti)\s*$/i, NOT_THAT = /\b(?:sorry|oops|not that|i mean|i meant|matlab|kadu)\b/i
const PARTS = /[\n?!।؟۔]+|(?<!\d)[.,]+|[.,]+(?!\d)|\b(?:and|also|aur|mariyu)\b/iu

const best = (r: Guess) => r.chance / (r.chance + r.seller), small = (r: Guess) => SMALL_TALK.includes(r.topic)
/** The words as we compare them. Letters we cannot turn into English ones, such as Tamil, stay as they are. */
const plain = (text: string) => fold(text) || (/\p{Letter}/u.test(text) ? text : '')

/** "Wedding cake price?" is the same in every language, so it says nothing about the buyer's own. */
const EVERYWHERE = folded('price rate cost order cake eggless hi hello please pls details size')
export const onlyNames = (text: string, items: ForSale[]) =>
  /^[\p{ASCII}₹]*$/u.test(text) && fold(text).split(' ').every(w => EVERYWHERE.has(w) || items.some(i => fold(i.title).split(' ').includes(w)))

/** The item, when a sentence holds nothing except an item's name. */
function onlyItem(part: string, earlier: string[], items: ForSale[]): ForSale | undefined {
  const rest = part.replace(JOINING, ' ')
  if (OTHER_ONE.test(part.replace(/^\s*(?:and|what about|how about|aur|mari)\b/i, ''))) {
    const seen = [...new Set(earlier.map(line => named(line, items)).filter(i => i !== undefined))]
    return seen.length === 2 ? seen[1] : undefined               // newest first, so the other one is the second
  }
  const it = named(rest, items), words = it ? tokens(it.title) : []
  return it && tokens(rest).every(w => words.some(t => close(t, w))) ? it : undefined
}

/** Puts the question back into sentences that only name an item. */
function joinItems(parts: string[], read: Guess[], before: Said[], items: ForSale[], guess: (text: string) => Guess) {
  const asksItem = (r: Guess) => (ofItem(r.topic) || r.topic === 'price') && best(r) >= LIMITS.sure && r.chance > LIMITS.least
  for (let i = 0; i < parts.length; i++) {
    const it = onlyItem(parts[i]!, [...parts.slice(0, i).reverse(), ...before.map(m => m.text).reverse()], items)
    if (!it) continue
    const asked = () => before.filter(m => m.who === 'buyer').reverse().flatMap(m => m.text.split(/[\n?!.]+/).filter(t => named(t, items)).map(guess)).find(asksItem)
    const last = i ? read[i - 1] : asked()
    if (!last || !asksItem(last)) continue
    // "Sorry, I meant the pineapple one" takes the place of the question before. "And the pineapple one?" adds to it.
    const drop = i && NOT_THAT.test(parts[i]!) ? 1 : 0
    parts.splice(i - drop, 1 + drop, it.title)
    read.splice(i - drop, 1 + drop, { ...last, topic: last.topic === 'price' ? 'newprice' : last.topic, chance: 1, seller: 0, sure: 1 })
    i -= drop
  }
}

export function answer(asking: Asked, model: Trained): Answer {
  const { facts, talk, items, can, turn } = asking, unanswered = hidePrivate(asking.unanswered), toSeller = (...about: string[]): Answer => ({ do: 'seller', about: about.filter(Boolean) })
  if (/^[\s\u{1F44D}\u{1F64F}\u{1F44C}\u{2764}\u{FE0F}\u{1F60A}\u{1F60D}\u{1F642}]+$/u.test(unanswered)) return { do: 'nothing' }
  // A buyer may ask two things at once, so every sentence is read alone. "Sorry, I meant pineapple" is one thought.
  const parts = unanswered.replace(/\b(sorry|oops|actually|matlab)\s*[,.]+\s*/gi, '$1 ').split(PARTS).map(p => p.trim()).filter(plain)
  if (!parts.length) return toSeller()
  const noOrder = !asking.ordered, guess = (text: string) => classify(text, model, can, noOrder), read = parts.map(guess)
  let whole = guess(unanswered)
  const language = onlyNames(unanswered, items) ? 'en' : whole.language
  // What the AI listens to for danger. "Dying to wear this" is taken out first, and the rest is heard.
  const heard = withoutSayings(unanswered), left = [heard, ...heard.split(PARTS)].filter(p => plain(p).split(' ').length > 2)      // "I am" alone says nothing
  const every = heard === unanswered ? [whole, ...(parts.length > 1 ? read : [])] : left.map(guess)
  // The second net under the danger words of src/rules/danger.ts.
  if (every.some(r => r.danger >= LIMITS.danger)) return { do: 'danger', language }
  if (/[{}]/.test(unanswered)) return toSeller('s_trick')         // our blanks look like this. A buyer has no reason to type them
  if (every.some(r => FEELINGS.includes(r.topic))) return soundsAlone(unanswered) ? { do: 'danger', language } : { do: 'feeling' }

  const before = talk.slice(0, talk.findLastIndex(m => m.who === 'shop') + 1), earlier = [...talk].reverse().map(m => m.text).concat(facts.item ?? [])
  joinItems(parts, read, before, items, guess)
  // The seller's own details. Used only when nothing we know fits better, and never over a complaint.
  for (const [i, r] of read.entries()) {
    const free = r.elsewhere || ['s_other', 's_new'].includes(r.topic), unsure = free || best(r) < 0.8 || r.chance < 0.7 || small(r)
    const own = unsure && (free || r.seller <= LIMITS.seller) ? ownDetail(parts[i]!, earlier, items) : undefined
    if (own) read[i] = { ...r, topic: own, seller: free ? 0 : r.seller, chance: 1, sure: 1 }
  }
  // "I want a cake" from a new buyer gets the cakes and their prices.
  const orders = parts.map((p, i) => noOrder && (read[i]!.elsewhere || ['s_new', 's_other'].includes(read[i]!.topic)) ? wanted(p, items) : undefined)
  for (const [i, found] of orders.entries()) if (found) read[i] = { ...read[i]!, topic: 'want', chance: 1, seller: 0, sure: 1 }
  const rest = parts.filter((_, i) => !orders[i])
  if (parts.length === 1) whole = read[0]!
  else if (orders.some(Boolean)) whole = rest.length ? guess(rest.join('. ')) : read[0]!

  const kind = [whole, ...read].filter(r => r.topic.startsWith('s_')).sort((a, b) => b.chance - a.chance)[0]?.topic ?? ''
  const limit = (r: Guess, i: number) => !plain(parts[i]!).includes(' ') ? 0.6 : small(r) ? LIMITS.chat : parts.length > 1 ? LIMITS.extra : LIMITS.seller
  if (whole.seller > LIMITS.whole || read.some((r, i) => r.seller > limit(r, i))) return toSeller(kind)
  if (NAMED.test(unanswered) || read.some((r, i) => ABOUT_ORDER.includes(r.topic) && OTHERS.test(parts[i]!.replace(/\b(?:akka|amma)$/i, '')))) return toSeller('s_private')

  const sure: { topic: string; about: string; sure: number; item: ForSale | undefined }[] = []
  for (const [i, r] of (parts.length === 1 ? [whole] : [...read, whole]).entries()) {
    if (r.topic.startsWith('s_') || best(r) < LIMITS.sure || r.chance <= LIMITS.least) continue
    const about = parts[i] ?? unanswered, item = named(about, items), byItem = ofItem(r.topic) || ['price', 'want'].includes(r.topic)
    // The same question about two items is two questions.
    if (sure.some(s => s.topic === r.topic && (i === parts.length || !byItem || s.item === item))) continue
    sure.push({ topic: r.topic, about, sure: r.sure, item })
  }
  // An extra sentence nobody understood may be a complaint, so the seller has to read it.
  if (parts.length > 1 && read.some((r, i) => plain(parts[i]!).includes(' ') && (small(r) ? r.chance : best(r)) < LIMITS.understood)) return toSeller(kind)
  // "Do you send it to Vizag, how much?" asks what sending costs. The shop's own answer says that, so no item's price is added.
  const has = (topic: string) => sure.some(s => s.topic === topic), said = (s: { topic: string }) => sure.some(t => t.topic !== s.topic && !SMALL_TALK.includes(t.topic) && facts[`answer_${t.topic}`])
  const wide = (s: typeof sure[0]) => !s.item && ((['newprice', 'services', 'price'].includes(s.topic) && has('want')) || (['newprice', 'services'].includes(s.topic) && said(s)))
  const asks = sure.filter(s => !SMALL_TALK.includes(s.topic) && !wide(s) && (s.item || !(ofItem(s.topic) && sure.some(t => t.topic === s.topic && t.item))))
  if (!asks.length) return read.some(r => !small(r)) ? toSeller(kind) : smallTalk([whole, ...read], sure.map(s => s.topic), language, asking) ?? toSeller(kind)
  const about = [...new Set(asks.map(a => a.topic))]
  if (asks.length > 2 || asks.some(a => a.sure < LIMITS.low)) return toSeller(...about)

  const extra: Facts = {}, lines: string[] = []
  for (const [n, ask] of asks.entries()) {
    const topic = ask.topic === 'price' && noOrder ? 'newprice' : ask.topic      // nothing is ordered yet, so it is the price on the page
    const offered = topic === 'want' ? wanted(ask.about, items) : undefined
    const found = offered ? offer(offered, language) : fromItems(topic, language, ask.about, earlier, items, Boolean(facts[`answer_${topic}`]))
    if (found === 'unresolved' || (found?.asksBack && asks.length > 1)) return toSeller(...about)
    if (!found) { lines.push(sentence(topic, language, facts, talk, turn, undefined, lines)); continue }
    // "Do you have it? Price?" has one answer, the price. It is not said twice.
    if (n && found.facts.detail && found.facts.listing === extra.listing && found.facts.detail === extra.detail) continue
    const mine = (name: string) => n ? `${name}_two` : name         // two questions may be about two items
    for (const [name, value] of Object.entries(found.facts)) extra[mine(name)] = value
    lines.push(sentence(topic, language, { ...facts, ...extra }, talk, turn, found.lines.map(l => l.replace(/\{\{(\w+)\}\}/g, (_, name) => `{{${mine(name)}}}`)), lines))
  }
  const greet = read.some(r => r.topic === 'hello') && facts.buyer_name && !talk.some(m => m.who === 'shop' && m.text.includes(facts.buyer_name!))
  const glad = read.find(r => r.topic in FELT && r.sure >= LIMITS.low)?.topic
  return { do: 'reply', line: (greet ? GREET[language] : '') + (glad ? FELT[glad]![language] : '') + lines.join(' '), facts: extra, about }
}

/** Nothing about the shop was asked. */
function smallTalk(read: Guess[], topics: string[], language: Language, { facts, talk, turn, unanswered }: Asked): Answer | undefined {
  const reply = (topic: string): Answer => ({ do: 'reply', line: sentence(topic, language, facts, talk, turn), facts: {}, about: [topic] })
  const fun = read.filter(r => FUN.includes(r.topic) && best(r) >= LIMITS.sure && r.sure >= LIMITS.low).sort((a, b) => b.chance - a.chance)[0]
  if (fun) return reply(fun.topic)
  if (topics.includes('thanks')) return facts.buyer_name && !welcomed(talk, language) && /tank|danya|sukriya|tx|tq/.test(fold(unanswered)) ? reply('thanks') : { do: 'nothing' }
  return topics.includes('hello') ? reply('hello') : undefined
}

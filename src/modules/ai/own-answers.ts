// The questions this shop has answered itself. A message that clearly asks one of them gets that answer, word for word.
// This compares words, not meaning. A question that fits none of them goes on to the model, and then to the seller.
import { type ForSale, named } from './items.ts'
import { alike, folded, fold, measures, tokens } from './text.ts'

/** `ways`: the same question in other words. */
export type OwnAnswer = { question: string; answer: string; ways?: string[] }
// Words that stand in almost every question, so sharing them means nothing.
const FILLER = folded(`be been being am im i he she he they them their us if so too as from by then has had may might should shall let lets very some really still ok okay thing something mam maam kindly also
  mujhe aap aapka aapki aapke apna hum humein koi bhi sakta sakte sakti milega milegi ho raha rahe naaku meeru mee maaku memu cheppagalara dorukutunda avuna vunda`)
const POLITE = /^(?:hi|hello|hey|hii+|namaste|namaskar\w*|good (?:morning|afternoon|evening)|sir|madam|mam|maam|ma'am|akka|anna|didi|bhaiya|ji|andi|garu|please|pls|plz|thanks|thank you|\s)+$/i
const PRICE = /\b(?:price|cost|rate|charges?|how much|kitn[aei]|entha|enta|daam)\b|कितन|कीमत|ఎంత|ధర/i, TWO = /\b(?:and|aur|mariyu)\b/i
const CLOSE = 0.66, APART = 0.12
const words = (s: string) => [...new Set(tokens(s).filter(w => !FILLER.has(w)))]

/** 0 to 1: how much the two share. A number or a price that only one of them has makes them different questions. */
function likeness(message: string, question: string, items: ForSale[]): number {
  const it = named(message, items), listed = measures(question)
  if (measures(message).some(n => !listed.includes(n)) || PRICE.test(message) !== PRICE.test(question) || (TWO.test(message) && !TWO.test(question))) return 0
  // "Can the pista cake be made without egg?" may use a row about every cake. The name of the item is not a new question.
  const q = words(question), title = it ? tokens(it.title) : [], m = words(message).filter(w => q.some(x => alike(x, w)) || !title.includes(w))
  const hit = q.filter(w => m.some(x => alike(x, w))).length, back = m.filter(w => q.some(x => alike(x, w))).length
  return !hit || (hit < 2 && (q.length > 1 || m.length > 1)) ? 0 : (hit + back) / (q.length + m.length)
}
/** The one answer that fits. Nothing when two fit equally well, or when the message asks two things. */
export function ownAnswer(message: string, answers: OwnAnswer[], items: ForSale[]): OwnAnswer | undefined {
  const parts = message.split(/[\n?!।]+|\.(?=\s|$)/).map(p => p.trim()).filter(p => fold(p) && !POLITE.test(p))
  if (parts.length !== 1) return undefined
  const found = answers.map(a => ({ a, n: Math.max(...[a.question, ...a.ways ?? []].map(q => likeness(parts[0]!, q, items))) })).filter(f => f.n >= CLOSE).sort((x, y) => y.n - x.n)
  return found[0] && !(found[1] && found[1].n > found[0].n - APART) ? found[0].a : undefined
}

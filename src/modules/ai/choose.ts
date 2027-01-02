// What the AI decides for replies that go out by themselves. It only chooses between words that the seller approved, and when it is not sure, nothing goes out.
import { numbersOf } from '../../connections/small-models.ts'
import { inDanger } from '../../rules/danger.ts'
import { sellerOnly } from './checks.ts'
import { type Guess, classify, mark3 } from './model.ts'
import { folded, fold, tokens } from './text.ts'
import { hearsDanger } from './think.ts'

async function guess(text: string): Promise<Guess> {
  const numbers = await numbersOf('meaning', [text])
  return classify(text, { ...mark3(), look: () => numbers?.[0] }, undefined, true)
}
const FEELINGS = ['sad', 'lonely']
/** They write about something that was before: "Price? My last cake came late". That needs a person, not a price.
 *  A wrong guess costs the seller one tap. English, Hindi, Telugu. */
const BEFORE = new RegExp([
  String.raw`\b(?:was|were|had|wasn'?t|weren'?t|previous(?:ly)?|already|forgot|missing|sour|rotten|ignor(?:ed|ing))\b`,
  String.raw`\b(?:nothing happened|last (?:time|order|cake|week|month|year|purchase)|no (?:reply|response|update|answer))\b`,
  String.raw`\b(?:i|we|you|u)(?:'ve| have)? (?:\w+ )?(?:got|bought|paid|ordered|messaged|asked|wrote|called|sent|received|gave|cancell?ed|promised)\b|\bstill (?:waiting|not|no)\b`,
  String.raw`\b(?:never|not|did ?n'?t|has ?n'?t) (?:\w+ )?(?:came|come|arrived?|recei?ved?|got|get|repl(?:y|ied)|respond(?:ed)?|answer(?:ed)?|deliver(?:ed)?)\b`,
  String.raw`\b(?:came|arrived|reached|delivered) (?:\w+ )?(?:late|cold|open)\b`,
  String.raw`\bwhere(?: is|'?s) my\b|\b(?:mera|meri|naa) (?:\w+ )?(?:order|parcel|cake|paisa)\b|\bpi[ck]h?c?hh?l[iea]\b`,
  String.raw`\b(?:late|der se) (?:aa?y[aie]|mil[aie]|ga vach\w*)|\b(?:got|fell|felt|feeling) ill\b`,
  String.raw`\b(?:nah?i|nahin) (?:aa?y[aie]|mil[aie]|diya|bheja|pahu?nch\w*)\b|\bra+ ?le+du\b|\bpo(?:y|i)na ?sa+ri\b|पिछल|नहीं (?:आया|आई|मिला|मिली|भेजा)|రాలేదు|పోయినసారి`,
].join('|'), 'iu')
/** Danger, sadness, a complaint, an allergy, money back, "are you a robot": a person has to read this, and nothing goes out by itself. */
export async function forPerson(text: string): Promise<'danger' | 'yours' | undefined> {
  if (inDanger(text) || (await hearsDanger(text)).hurt) return 'danger'
  const g = await guess(text)
  return sellerOnly(text) || BEFORE.test(text) || (g.chance > 0.5 && (FEELINGS.includes(g.topic) || (g.topic.startsWith('s_') && !['s_new', 's_other'].includes(g.topic)))) ? 'yours' : undefined
}

const ASKS = new RegExp(String.raw`(?<![\p{L}\p{M}\p{N}])(?:prices?|cost|rate|link|details?|info|interested|kitn[aei]|kimat|daam|entha|enta|dhara|how much|how to order|(?:can i|want to) (?:order|buy)|pp)`
  + String.raw`(?![\p{L}\p{M}\p{N}])|कीमत|कितन|दाम|लिंक|ధర|ఎంత|లింక్|^[^\p{L}\p{N}]*\?+[^\p{L}\p{N}]*$`, 'iu')
/** More words than a price question needs. Nobody can list every complaint, so a comment that says more goes to the seller. */
const MORE = 4, wordy = (text: string) => tokens(text).filter(w => !SMALL.has(w) && !/\d/.test(w) && !ASKS.test(w)).length >= MORE
const WANTS = ['newprice', 'price', 'booking', 'info', 'services', 'details'], NOTHING = ['thanks', 'hello', 'chat', 'happy', 'joke', 'howareyou', 'bored']
/** "Thank you", "ok", a smile. Nobody waits for an answer. */
export async function smallTalk(text: string): Promise<boolean> { const g = await guess(text); return NOTHING.includes(g.topic) && g.chance > 0.6 }
/** Does this comment ask for the price or the link? Words and meaning together: the words know "𝗣𝗿𝗶𝗰𝗲", the meaning knows "not asking the price, just love it". */
export async function wantsPrice(text: string): Promise<'yes' | 'no' | 'unsure'> {
  const g = await guess(text), word = ASKS.test(text.normalize('NFKC')), sure = g.chance > 0.6
  if (NOTHING.includes(g.topic) && sure) return word ? 'unsure' : 'no'
  return word ? wordy(text) || /\b(?:not|no|never|without|nahi|nahin) (?:\w+ )?(?:asking|need|price|link|cost|interested)\b|\btoo (?:expensive|costly|much)\b|mehe?nga/i.test(text) ? 'unsure' : 'yes'
    : WANTS.includes(g.topic) && sure && g.seller < 0.2 ? 'yes' : 'unsure'
}

/** Whole words, in any language and any letters. Large or small does not matter. */
export const hasWord = (text: string, words: string[]) => words.some(w =>
  new RegExp(`(?<![\\p{L}\\p{M}\\p{N}])${w.normalize('NFKC').replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(?![\\p{L}\\p{M}\\p{N}])`, 'iu').test(text.normalize('NFKC')))

const SMALL = folded(`do does you your have is it are the a an of for to in on can could will would i we me my get give make any please pls plz sir madam hi hello hey ok also and this that there what how much
  hai hain ho kya ka ki ke ko me mein mujhe chahiye milega milegi milta karte kar aap possible available avail option kavala kavali unda undi unnaya untunda cheyagalara istara andi ji akka anna bhaiya`)
/** Which of the seller's own questions this answer asks. -1: none surely, or more than one thing at once. */
export async function whichQuestion(text: string, abouts: string[], itemTitle = ''): Promise<number> {
  if (text.split(/[\n?!.।]+/).filter(p => fold(p)).length > 1 || /\p{N}/u.test(text)) return -1
  const own = tokens(itemTitle), words = tokens(text).filter(w => !SMALL.has(w) && !own.includes(w))
  const fits = (about: string) => { const a = tokens(about).filter(w => !SMALL.has(w)); return a.length > 0 && a.every(w => words.includes(w)) && words.every(w => a.includes(w)) }
  const hit = abouts.flatMap((a, i) => fits(a) ? [i] : [])
  if (hit.length) return hit.length === 1 ? hit[0]! : -1
  // Other words, the same question: "ghar tak bhejte ho?" and "delivery". Both must surely mean the same topic.
  const g = await guess(text), topics = await Promise.all(abouts.map(guess)), ok = (x: Guess) => x.sure > 0.6 && !x.topic.startsWith('s_') && !NOTHING.includes(x.topic)
  const same = topics.flatMap((x, i) => ok(x) && ok(g) && x.topic === g.topic ? [i] : [])
  return same.length === 1 ? same[0]! : -1
}

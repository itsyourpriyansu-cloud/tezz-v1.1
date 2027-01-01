// One reply for one talk, in this order: danger, what only a person may answer, the shop's own answer, and then our model with a check.
import { numbersOf } from '../../connections/small-models.ts'
import { CARE, inDanger } from '../../rules/danger.ts'
import { type Answer, answer, type Asked, onlyNames } from './answer.ts'
import { checkAndFill, sellerOnly } from './checks.ts'
import type { Talk } from './facts.ts'
import { type Language, mark3, otherLanguage, type Trained } from './model.ts'
import { ownAnswer } from './own-answers.ts'
import { fold } from './text.ts'

/** Why a person has to write this one. The screen says it in one sentence. */
export type Why = 'feeling' | 'photo' | 'long' | 'only_you' | 'not_sure' | 'no_fact'
/** Where the words come from: an answer the shop wrote, this buyer's order, or the items on the page. Small talk comes from nowhere. */
export type From = 'answer' | 'order' | 'page'
export type Reply = { do: 'ready'; words: string; spoken?: string; from?: From } | { do: 'danger'; words: string } | { do: 'yours'; why: Why; spoken?: string } | { do: 'nothing' }

const ROUNDS = 6
/** Reading a message shows which sentences matter. Their meanings are fetched together, and it is read again with them. */
async function read(asked: Asked, model: Trained): Promise<Answer> {
  const known = new Map<string, Float32Array>()
  for (let i = 0; i < ROUNDS; i++) {
    const missing = new Set<string>()
    const found = answer(asked, { ...model, look: text => { const n = known.get(text); if (!n) missing.add(text); return n } })
    if (!missing.size) return found
    const texts = [...missing], numbers = await numbersOf('meaning', texts)
    if (!numbers) break
    for (const [k, t] of texts.entries()) known.set(t, numbers[k]!)
  }
  // Without the meanings the words alone still answer, a little less often.
  return model.meaningOnly ? { do: 'seller', about: [] } : answer(asked, model)
}
async function understand(asked: Asked): Promise<{ found: Answer; spoken?: string }> {
  const model = mark3(), found = await read(asked, model)
  if (found.do === 'danger' || found.do === 'feeling' || onlyNames(asked.unanswered, asked.items)) return { found }
  const numbers = await numbersOf('language', [asked.unanswered]), spoken = numbers && otherLanguage(numbers[0]!, model.tongue)
  // One or two words are easily taken for a neighbour language. If we understood them, we keep that.
  if (!spoken || (found.do !== 'seller' && fold(asked.unanswered) && asked.unanswered.trim().split(/\s+/).length < 3)) return { found }
  return { found: await read(asked, { ...model, meaningOnly: true }), spoken }
}

/** Letters we cannot read by themselves, such as Tamil. Only when the language model names the language may we go on. */
const STRANGE = /[\p{Letter}--[\p{Script=Latin}\p{Script=Devanagari}\p{Script=Telugu}]]/v

const ORDER = /^(?:order_|quote_|ready_date|balance|settled|amount_paid|last_payment|tracking_)/
function fromOf(line: string, items: object): From | undefined {
  const blanks = [...line.matchAll(/\{\{\s*(\w+)\s*\}\}/g)].map(m => m[1]!)
  return blanks.some(b => ORDER.test(b)) ? 'order' : blanks.some(b => b in items) ? 'page' : blanks.some(b => b.startsWith('answer_')) ? 'answer' : undefined
}

export async function think(talk: Talk): Promise<Reply> {
  const { unanswered, facts } = talk, yours = (why: Why, spoken?: string): Reply => ({ do: 'yours', why, spoken }), hurt = inDanger(unanswered)
  if (hurt) return { do: 'danger', words: CARE[hurt] }
  if (talk.photo) return yours('photo')
  if (!unanswered.trim()) return { do: 'nothing' }
  if (talk.more) return yours('long')
  const { found, spoken } = await understand(talk), mine = (why: Why) => yours(why, spoken)
  if (found.do === 'danger') return { do: 'danger', words: CARE[found.language] }
  if (found.do === 'feeling') return yours('feeling')
  if (sellerOnly(unanswered)) return mine('only_you')
  const own = ownAnswer(unanswered, talk.own, talk.items)
  if (own) return { do: 'ready', words: own.answer, spoken, from: 'answer' }
  if (STRANGE.test(unanswered) && !spoken) return mine('not_sure')
  if (found.do === 'nothing') return found
  if (found.do === 'seller') return mine(found.about.some(a => a.startsWith('s_') && a !== 's_other') ? 'only_you' : 'not_sure')
  const checked = checkAndFill(found.line, { ...facts, ...found.facts })
  return 'words' in checked ? { do: 'ready', words: checked.words, spoken, from: fromOf(found.line, found.facts) } : mine(checked.no === 'UNKNOWN_FACT' ? 'no_fact' : 'not_sure')
}

/** Does the AI hear danger in one message, where the plain words heard none? `sure`: false when the small model did not answer. */
export async function hearsDanger(text: string): Promise<{ hurt: boolean; sure: boolean }> {
  const asked: Asked = { unanswered: text, talk: [], turn: 0, facts: {}, items: [], ordered: false, can: () => true }
  const found = await read(asked, mark3())
  return { hurt: found.do === 'danger', sure: Boolean(await numbersOf('meaning', [text])) }
}
export const careWords = (language: Language = 'en') => CARE[language]

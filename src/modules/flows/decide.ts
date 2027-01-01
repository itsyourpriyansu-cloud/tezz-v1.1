// What happens with a comment or an answer. Danger first, then a person, then the flow. When nobody is sure, it goes to the seller.
import type { Db } from '../../core/db.ts'
import type { Flow } from '../../rules/flow.ts'
import { firstName } from '../../rules/news.ts'
import { forPerson, hasWord, rupees, wantsPrice, whichQuestion } from '../ai/index.ts'
import { itemRows } from '../items/index.ts'
import { shopLink } from '../shops/index.ts'

/** danger: it rings. yours: a person answers. send: the approved first message. none: nothing to do, such as "so pretty". */
export type Verdict = 'danger' | 'yours' | 'send' | 'none'
export async function onComment(f: Flow | undefined, text: string): Promise<Verdict> {
  const person = await forPerson(text)
  if (person) return person
  if (f?.match === 'every' || (f?.match === 'words' && hasWord(text, f.words))) return 'send'
  const wants = await wantsPrice(text)
  return wants === 'no' ? 'none' : wants === 'yes' && f?.match === 'meaning' ? 'send' : 'yours'
}
/** An answer in the talk: which of the approved answers fits. Undefined: none surely. */
export async function onAnswer(f: Flow, text: string, itemTitle = ''): Promise<'danger' | 'yours' | { text: string } | undefined> {
  const person = await forPerson(text)
  if (person) return person
  const asks = f.ways.filter(w => w.when === 'ask'), n = asks.length ? await whichQuestion(text, asks.map(w => w.about), itemTitle) : -1
  return asks[n] && { text: asks[n].text }
}

/** The item as it is now, in the words that go into a message. */
export async function itemNow(db: Db, id: string | null) {
  const i = id ? (await itemRows(db, { hidden: true, ids: [id] }))[0] : undefined
  if (!i) return undefined
  const prices = i.sizes.filter(s => s.stock !== 0).map(s => s.pricePaise), low = prices.length ? Math.min(...prices) : i.fromPaise
  return { id: i.id, title: i.title, live: i.live, priced: low !== null, soldOut: i.sizes.length > 0 && !prices.length,
    price: low === null ? '' : `${prices.length && Math.max(...prices) === low ? '' : 'from '}${rupees(low)}` }
}
export type ItemNow = NonNullable<Awaited<ReturnType<typeof itemNow>>>
/** `run`: so the seller sees later which orders came from here. */
export async function factsFor(db: Db, handle: string, item: ItemNow | undefined, name?: string, run?: string): Promise<Record<string, string>> {
  const page = await shopLink(db, handle)
  return { name: firstName(name) ?? 'there', ...(item ? { item: item.title, price: item.price, link: `${page}/item/${item.id}${run ? `?from=${run}` : ''}` } : {}) }
}

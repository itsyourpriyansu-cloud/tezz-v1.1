// The sentences a reply is made of. They stand in sentences.json, in three languages, so a person can read all of them in one place.
import { readFileSync } from 'node:fs'
import { hidePrivate } from './checks.ts'
import type { Language } from './model.ts'

type Lines = Record<Language, string[]>
type Line = Record<Language, string>
export type Facts = Record<string, string>
export type Said = { who: 'buyer' | 'shop'; text: string }

const file = JSON.parse(readFileSync(new URL('./sentences.json', import.meta.url), 'utf8')) as {
  replies: Record<string, Lines[]>; items: Record<string, Lines>; felt: Record<string, Line>; greet: Line
  words: Record<string, Line>; states: Record<string, Line>; shop: Record<string, Line>; handover: Record<string, string>
}
export const { items: ITEM_LINES, felt: FELT, greet: GREET, words: WORDS, states: STATES, shop: SHOP_LINES, handover: HANDOVER } = file
export const put = (line: string, facts: Facts) => line.replace(/\{\{(\w+)\}\}/g, (_, name: string) => facts[name] ?? '')
/** The same fact in three languages: answer_timings, answer_timings_hi, answer_timings_te. */
export const inThree = (name: string, line: Line, facts: (language: Language) => Facts = () => ({})): Facts =>
  ({ [name]: put(line.en, facts('en')), [`${name}_hi`]: put(line.hi, facts('hi')), [`${name}_te`]: put(line.te, facts('te')) })

/** The shop's own answer about this, word for word. */
const own = (topic: string): Lines[] => [{ en: [`{{answer_${topic}}}`], hi: [`{{answer_${topic}}}`], te: [`{{answer_${topic}}}`] }]
/** One way of saying it that this talk has not seen yet. `turn`: so two talks do not always begin the same way. `given`: sentences about one item. */
export function sentence(topic: string, language: Language, facts: Facts, talk: Said[], turn: number, given?: string[], said: string[] = []): string {
  const named = (l: string) => l.replace(/\{\{(\w+)\}\}/g, (blank, name) => facts[`${name}_${language}`] ? `{{${name}_${language}}}` : blank)
  const sets = given ? [given.map(named)] : (file.replies[topic] ?? own(topic)).map(set => set[language].map(named))
  const lines = sets.find(set => [...set[0]!.matchAll(/\{\{(\w+)\}\}/g)].every(m => facts[m[1]!])) ?? sets.at(-1)!
  const turned = lines.map((_, i) => lines[(turn + i) % lines.length]!), start = (l: string) => l.split(' ', 2).join(' ')
  const fresh = turned.filter(l => !talk.some(m => m.who === 'shop' && m.text.includes(hidePrivate(put(l, facts)))))
  return fresh.find(l => !said.some(s => start(s) === start(l))) ?? fresh[0] ?? turned[0]!
}
/** Did the shop say "you're welcome" in this talk already? Answering every "ok thanks" sounds like a machine. */
export const welcomed = (talk: Said[], language: Language) =>
  talk.some(m => m.who === 'shop' && file.replies.thanks![0]![language].some(l => m.text.includes(l.split(/,? ?\{\{/)[0]!)))

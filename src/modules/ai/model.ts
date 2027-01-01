// Our own small model, "mark-3". It works out WHAT a buyer asks and in which language. It writes nothing: our code then chooses a sentence.
import { readFileSync } from 'node:fs'
import { WIDTH } from '../../connections/small-models.ts'
import { fold } from './text.ts'

export type Language = 'en' | 'hi' | 'te'
const LANGUAGES: Language[] = ['en', 'hi', 'te'], SIZE = 1 << 15

/** Words, word pairs and pieces of words, as numbered slots. */
function features(text: string): Map<number, number> {
  const slots = new Map<number, number>(), words = fold(text).split(' ').filter(Boolean)
  const add = (piece: string, weight: number) => {
    let h = 2166136261
    for (let i = 0; i < piece.length; i++) h = Math.imul(h ^ piece.charCodeAt(i), 16777619)
    const slot = (h ^ (h >>> 15)) & (SIZE - 1)
    slots.set(slot, (slots.get(slot) ?? 0) + weight)
  }
  words.forEach((w, i) => {
    add(`w ${w}`, 1.5)
    add(`p ${words[i - 1] ?? '^'} ${w}`, 1)
    const padded = `<${w}>`
    for (let n = 2; n <= 5; n++) for (let j = 0; j + n <= padded.length; j++) add(padded.slice(j, j + n), 0.5)
  })
  const length = Math.hypot(...slots.values()) || 1
  for (const [slot, value] of slots) slots.set(slot, value / length)
  return slots
}

type Part<W> = { scale: number; bias: number[]; weights: W }
type Tongue = { labels: string[]; dense: Float32Array; norm: Float32Array; weight: Float32Array; bias: Float32Array }
export type Trained = Part<Int8Array> & {
  topics: string[]
  /** What the meaning of a sentence says about each topic. "sharp" keeps the limits true for words and meaning together. */
  meaning: Part<Int8Array> & { sharp: number }
  /** The last step of the small model that tells which language a message is in. */
  tongue: Tongue
  /** The meaning of a sentence. Without it only the words count. */
  look?: (text: string) => Float32Array | undefined
  /** For a language we have no lessons in. Its words mean nothing to us, so only the meaning counts. */
  meaningOnly?: boolean
}
let loaded: Trained | undefined
/** Read once, when the first message needs it. */
export function mark3(): Trained {
  if (loaded) return loaded
  const file = JSON.parse(readFileSync(new URL('./mark-3.json', import.meta.url), 'utf8')) as Part<string> & {
    topics: string[]; meaning: Part<string> & { sharp: number }; tongue: { labels: string[] } & Record<Exclude<keyof Tongue, 'labels'>, string>
  }
  const small = (text: string) => { const b = Buffer.from(text, 'base64'); return new Int8Array(b.buffer, b.byteOffset, b.length) }
  const exact = (text: string) => new Float32Array(new Uint8Array(Buffer.from(text, 'base64')).buffer), { meaning, tongue } = file
  return loaded = {
    topics: file.topics, scale: file.scale, bias: file.bias, weights: small(file.weights), meaning: { ...meaning, weights: small(meaning.weights) },
    tongue: { labels: tongue.labels, dense: exact(tongue.dense), norm: exact(tongue.norm), weight: exact(tongue.weight), bias: exact(tongue.bias) },
  }
}

const softmax = (scores: number[]) => { const top = Math.max(...scores), e = scores.map(s => Math.exp(s - top)), sum = e.reduce((a, b) => a + b); return e.map(x => x / sum) }
export type Guess = { topic: string; chance: number; language: Language; seller: number; danger: number; elsewhere: boolean; sure: number }
/**
 * Chances for every topic this shop can be asked about. `onePrice`: nothing is ordered yet, so "my price" and "the price of something new" are the same.
 */
export function classify(text: string, model: Trained, can: (topic: string) => boolean = () => true, onePrice = false): Guess {
  const { topics, meaning } = model, outputs = topics.length + LANGUAGES.length, scores = model.meaningOnly ? model.bias.map(() => 0) : [...model.bias]
  if (!model.meaningOnly) for (const [slot, value] of features(text)) for (let k = 0; k < outputs; k++) scores[k]! += model.weights[slot * outputs + k]! * model.scale * value
  const means = model.look?.(text)
  if (means) for (let k = 0; k < topics.length; k++) {
    let more = 0
    for (let i = 0; i < WIDTH; i++) more += meaning.weights[k * WIDTH + i]! * means[i]!
    scores[k] = (scores[k]! + meaning.bias[k]! + more * meaning.scale) * (model.meaningOnly ? 1 : meaning.sharp)
  }
  let chances = softmax(scores.slice(0, topics.length))
  // Read before the topics of other kinds of shop are taken out, because that makes every other chance larger.
  const danger = chances[topics.indexOf('s_danger')] ?? 0, spoken = scores.slice(topics.length)
  const off = topics.map(t => !can(t)), lost = chances.reduce((sum, c, k) => sum + (off[k] ? c : 0), 0)
  // Clearly a question for another kind of shop. Only the seller can answer that.
  const elsewhere = chances.some((c, k) => off[k] && c > 0.5)
  chances = chances.map((c, k) => off[k] ? 0 : c / (1 - lost || 1))
  if (onePrice) {
    const [a, b] = ['price', 'newprice'].map(t => topics.indexOf(t)).sort((x, y) => chances[y]! - chances[x]!) as [number, number]
    chances[a]! += chances[b]!
    chances[b] = 0
  }
  const best = chances.indexOf(Math.max(...chances)), chance = chances[best]!, topic = topics[best]!
  // The price of something new is not the price of this buyer's order, so mixing them up counts as unsure.
  const forSeller = (t: string, k: number) => t.startsWith('s_') || (t === 'newprice' && k !== best && topic === 'price')
  const seller = elsewhere ? 1 : chances.reduce((sum, c, k) => sum + (forSeller(topics[k]!, k) ? c : 0), 0)
  // How sure, as one number: sure of the topic, and sure that it is not something only the seller can answer.
  return { elsewhere, danger, topic, chance, language: LANGUAGES[spoken.indexOf(Math.max(...spoken))]!, seller, sure: chance * chance / (chance + seller) }
}

const erf = (x: number) => {
  const t = 1 / (1 + 0.3275911 * Math.abs(x)), sum = t * (0.254829592 + t * (-0.284496736 + t * (1.421413741 + t * (-1.453152027 + t * 1.061405429))))
  return Math.sign(x) * (1 - sum * Math.exp(-x * x))
}
// Below this chance for our three languages together, it is another one. Set on our own lessons, so a short Telugu message is rarely taken for Kannada.
const OURS = 0.1
/** Which language, such as "ta" for Tamil, from the numbers of the small language model. Nothing when it may be English, Hindi or Telugu. */
export function otherLanguage(x: Float32Array, { labels, dense, norm, weight, bias }: Tongue): string | undefined {
  const row = (m: Float32Array, k: number, v: Float32Array) => v.reduce((sum, n, i) => sum + m[k * WIDTH + i]! * n, 0)
  const bent = Float32Array.from(norm, (_, k) => { const n = row(dense, k, x); return 0.5 * n * (1 + erf(n / Math.SQRT2)) })
  const mean = bent.reduce((a, n) => a + n, 0) / WIDTH, spread = Math.sqrt(bent.reduce((a, n) => a + (n - mean) ** 2, 0) / WIDTH + 1e-5)
  const last = bent.map((n, k) => (n - mean) / spread * norm[k]!), share: Record<string, number> = {}
  for (const [k, p] of softmax(labels.map((_, k) => row(weight, k, last) + bias[k]!)).entries()) {
    const name = labels[k] === 'ur-Latn' ? 'hi' : labels[k]!.split('-')[0]!      // Urdu in English letters is often the very same text as Hindi
    share[name] = (share[name] ?? 0) + p
  }
  return LANGUAGES.reduce((sum, l) => sum + share[l]!, 0) < OURS ? Object.keys(share).reduce((a, b) => share[b]! > share[a]! ? b : a) : undefined
}

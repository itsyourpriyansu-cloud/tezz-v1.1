// Which job is a sentence? First plain rules, because they never guess, and only then the small trained model. No database here.
import { readFileSync } from 'node:fs'
import { numbersOf } from '../../connections/small-models.ts'
import { nextEvents } from '../../rules/events.ts'
import { alike, classify, tokens, type Trained } from '../ai/index.ts'
import { CLOSED, OPEN, setting } from './setting.ts'
import { plainWords } from './tongues.ts'
import { todo } from './todo.ts'
import { hoursIn, numbers, PERCENT, REF, span, weekdaysIn } from './values.ts'

/** What the shop has, as words: enough to know whether a sentence names an item, a buyer or a task. */
export type Known = { names: string[]; items: string[]; tasks: string[] }
/** Pages for what the helper never does by itself. */
export type Never = 'back' | 'cancel' | 'close_shop' | 'upi' | 'phone' | 'offer_on' | 'flow_on' | 'delete' | 'cash'
export type Chosen = { tool: string; chance: number; never?: Never }

type Small = { topics: string[]; scale: number; bias: number[]; weights: string; meaning: { scale: number; bias: number[]; weights: string; sharp: number } }
let loaded: Trained | undefined
function model(): Trained {
  if (loaded) return loaded
  const f = JSON.parse(readFileSync(new URL('./commands.json', import.meta.url), 'utf8')) as Small,
    small = (text: string) => { const b = Buffer.from(text, 'base64'); return new Int8Array(b.buffer, b.byteOffset, b.length) }
  const none = new Float32Array()
  return loaded = { ...f, weights: small(f.weights), meaning: { ...f.meaning, weights: small(f.meaning.weights) }, tongue: { labels: [], dense: none, norm: none, weight: none, bias: none } }
}
/** The model reads letters only, so order numbers, percentages and amounts become words, as in its lessons. */
const readable = (text: string) => text.replace(/\bTZ-[A-Z0-9]+\b/gi, ' orderref ').replace(/\d[\d,.]*\s*(?:%|percent\b)/gi, ' percentage ').replace(/\d[\d,.]*/g, ' somenumber ')
/** As it was written, and with English words put in: the surer of the two counts. Without the small model of meanings the words alone do it. */
export async function guess(text: string, plain: string): Promise<Chosen> {
  const said = [...new Set([text, plain])], means = await numbersOf('meaning', said)
  return said.map((t, i) => { const { topic, chance } = classify(readable(t), means ? { ...model(), look: () => means[i] } : model()); return { tool: topic, chance } }).reduce((a,
    b) => b.chance > a.chance ? b : a)
}

// ── rules ──
export const namesItem = (plain: string, known: Known) => { const own = known.items.flatMap(tokens); return tokens(plain).some(w => w.length > 2 && own.some(i => alike(i, w))) }
export const buyerIn = (plain: string, known: Known) => { const said = (plain.toLowerCase().match(/[\p{L}\p{M}]{3,}/gu)
  ?? []).flatMap(w => [w, w.replace(/s$/, '')]); return known.names.find(n => said.includes(n.toLowerCase())) }
export const PRICE = /\b(?:price|prices|rate|cost|costs|sell|rupees|rs|mrp|bechn\w*)\b|₹/i, STOCK = /\b(?:stock|left|remaining|pieces?|boxes|sold out|baked|ran out|out of)\b/i
const ASKS = /\?\s*$|^\s*(?:what|whats|what's|who|whose|which|when|how|is|are|do|does|did|has|have|can|show|list)\b|\b(?:how much|who|kya|kab|enti|enni)\b/i
const OFFER = /\b(?:offers?|discounts?|coupons?|sale)\b/i,
  SET = /\b(?:set|make|change|update|put|raise|increase|reduce|lower|decrease|cut|bump|kar(?:o| do| dijiye)|karo|cheyi|cheyandi|cheyyi|maadu|aakku|kara|koro)\b|\bto\s*(?:₹|rs\.?)?\s*\d/i
const TELL = String.raw`(?:tell|ask|message|text|inform|answer|reply to|write to|let|remind)`

/** What the helper never does, or hands to another page. */
function kept(plain: string): Chosen | undefined {
  const no = (never: Never): Chosen => ({ tool: 'never', chance: 1, never })
  if (/\brefund|\b(?:money|paisa|paise|payment|dabbu\w*)\b.{0,12}\b(?:back|wapas|vapas|return)\b|\b(?:return|give back|send back)\b.{0,25}\b(?:money|payment|advance)\b/i.test(plain)) return no('back')
  if (/\bcancel\b.{0,30}\b(?:order|booking|TZ-)|\b(?:order|booking)\b.{0,20}\bcancel\b/i.test(plain)) return no('cancel')
  if (/\b(?:delete|close|shut|remove)\b.{0,20}\b(?:shop|store|account|business)\b.{0,20}\b(?:for good|forever|permanently|for ever|completely)\b/i.test(plain)
    || /\b(?:delete|remove)\b.{0,12}\b(?:my|the|this) (?:shop|store|account)\b/i.test(plain)) return no('close_shop')
  if (/\bupi\b|\bbank (?:account|details?)\b/i.test(plain)) return no('upi')
  if (/\b(?:phone|mobile|contact|whatsapp) (?:number|no)\b|\bnumber of\b.{0,20}\b(?:buyer|customer)\b|\w+(?:'s| ka) number\b/i.test(plain)) return no('phone')
  if (/\b(?:turn|switch)\s+on\b|\bactivate\b|\bchalu\b/i.test(plain) && OFFER.test(plain)) return no('offer_on')
  if (/\b(?:turn|switch)\s+(?:on|off)\b|\bactivate\b|\bchalu\b/i.test(plain) && /\bautomat\w*|\bflow\b|\bauto\b|\brepl(?:y|ies)\b/i.test(plain)) return no('flow_on')
  if (/\b(?:delete|permanently remove)\b/i.test(plain) && !/\b(?:task|list|reminder)\b/i.test(plain)) return no('delete')
  if (/\bcash\b|\bnakad\b/i.test(plain) && numbers(plain).length) return no('cash')
  if (/\bcomments?\b/i.test(plain) && /\b(?:when|if|anyone|whoever|everyone who|someone|somebody|jo bhi)\b/i.test(plain)) return { tool: 'flow', chance: 1 }
  if (/\bautomatic(?:ally)?\b|\bauto[- ]?repl/i.test(plain)) return { tool: 'flow', chance: 1 }
  const off = /\b(?:\d+\s*(?:%|percent|rupees|rs)?\s*off|off on)\b/i.test(plain) && !PRICE.test(plain.replace(/\d+\s*(?:rupees|rs)\b|₹/gi, ''))
  if (!/\b(?:stop|end|which|what|how|show)\b/i.test(plain) && (OFFER.test(plain) || off)
    && (numbers(plain).length || PERCENT.test(plain) || /\b(?:make|create|start|new|give|free)\b/i.test(plain))) return { tool: 'offer', chance: 1 }
  return undefined
}
/** "Tell Priya: ..." and "Priya ko bolo ...". A word such as "Priya" counts only when a buyer has that name, or a colon shows where the message begins. */
export function told(plain: string, known: Known): boolean {
  if (new RegExp(String.raw`^\s*(?:please\s+)?${TELL}\s+(?!(?:me|us)\b)[^:]{2,40}:\s*\S|^[^:]{2,40}\btell\s*:\s*\S`, 'i').test(plain)) return true
  const m = new RegExp(String.raw`^\s*(?:please\s+)?${TELL}\s+([\p{L}\p{M}]+)|^\s*([\p{L}\p{M}]+)\s+(?:\S{1,4}\s+)?tell\b`, 'iu').exec(plain), name = (m?.[1] ?? m?.[2])?.toLowerCase()
  return name !== undefined && known.names.some(n => n.toLowerCase() === name)
}
/** The job when the words alone make it clear. `it`: what we just spoke about. */
export function rule(text: string, known: Known, it: { item?: unknown; task?: unknown } = {}): Chosen | undefined {
  const plain = plainWords(text, known.names, known.items.flatMap(i => i.match(/[A-Za-z]{3,}/g) ?? [])), is = (tool: string): Chosen => ({ tool, chance: 1 })
  if (told(plain, known)) return is('reply')
  const list = todo(text, known.tasks, Boolean(it.task))
  if (list) return is(list.tool)
  const other = kept(plain)
  if (other) return other
  const asks = ASKS.test(plain) && !SET.test(plain), item = namesItem(plain, known) || Boolean(it.item), n = numbers(plain), order = buyerIn(plain, known) || REF.test(plain)
  if (item && /^\s*(?:show|unhide)\b.+\b(?:again|page|buyers)\b|\bunhide\b|\b(?:back|again)\b.{0,15}\bpage\b|\bwapas laga/i.test(plain)) return is('show_item')
  if (asks) return undefined
  if (/^\s*(?:please\s+)?(?:add|new|create|introduce)\b/i.test(plain) && !STOCK.test(plain) && n.length && !/\bmore\b/i.test(plain)) return is('add_item')
  if (item && STOCK.test(plain) && !PRICE.test(plain) && (n.length || /\b(?:sold out|ran out|out of)\b/i.test(plain))) return is('set_stock')
  if (item && (PRICE.test(plain) || SET.test(plain)) && (n.length || PERCENT.test(plain)) && !CLOSED.test(plain)) return is('set_price')
  if (item && /\b(?:hide|remove|take off|hata\w*|teese\w*)\b/i.test(plain)) return is('hide_item')
  if (order && /\bmark\b.*\bready\b|\border\b.*\b(?:is |ho gaya|now )?ready\b(?!\s+by)|\bready\b.*\bmark\b/i.test(plain)) return is('order_ready')
  if (order && /\b(?:started|begin|began|start(?:ing)?|shuru)\b/i.test(plain)) return is('order_start')
  if (order && /\b(?:move|shift|postpone|reschedule|push|make|change|badlo)\b/i.test(plain) && span(plain)) return is('move_order')
  const s = setting(plain), day = Boolean(span(plain)) || weekdaysIn(plain).length > 0
  if (s && ((s.what === 'hours' && (s.opens || s.closes) && (hoursIn(plain)?.opens && hoursIn(plain)?.closes || /\b(?:shop|open|clos\w*|timings?)\b/i.test(plain))) || s.what === 'weekly'
    || (s.what === 'dates' && day && !order)
    || ((s.what === 'advance' || s.what === 'notice' || s.what === 'holds') && s.value !== undefined))) return is('set_shop')
  return undefined
}

/** May this piece of a longer sentence stand as a job of its own? After "tell Kiran ..." and "remind me to ..." it must also begin or end like an order, or it is part of those words. */
const ORDERS = new RegExp(String.raw`^\s*(?:please\s+)?(?:set|change|update|make|put|raise|increase|reduce|lower|hide|remove|show|unhide|add|create|close|open|mark|move|shift|remind|tell|ask|message|inform|take)\b`
  + String.raw`|\b(?:kar(?:o| do| dijiye| dena)|karo|rakho|rakh do|hatao|hata do|daalo|jodo|dikhao|bolo|bol do|cheyi|cheyyi|cheyandi|pettu|pettandi|cheppu|maadu|maadi|aakku|maathu|change|closed|tell)\b[^\p{L}]*$`, 'iu')
const SHOP_DAY = /^\s*(?:please\s+)?(?:close|open)\s+(?:on\b|the shop|shop|today|tomorrow|every|from|at\b|this|next|(?:sun|mon|tues|wednes|thurs|fri|satur)day|\d)/i
export function standsAlone(piece: string, known: Known, after: 'words' | 'job'): boolean {
  const found = rule(piece, known)
  if (!found || found.tool === 'never' && after === 'words') return false
  if (after === 'job') return found.tool !== 'reply' || told(plainWords(piece, known.names), known)
  const plain = plainWords(piece, known.names), days = CLOSED.test(plain) || OPEN.test(plain)
  if (!days) return ORDERS.test(plain)
  // "We are closed on Sunday" may be for the buyer. "Close on Sunday" and "band rakho" are for us.
  return SHOP_DAY.test(plain) || (ORDERS.test(plain) && /[^\x00-\x7f]|\b(?:rakho|rakh do|kar do|karo|dijiye)\W*$/i.test(piece))
}

const COMMON = new Set(['year', 'happy', 'bhai', 'raksha', 'mothers'])
/** The festival in a sentence about an offer, such as "Valentine's Day". */
export function eventIn(plain: string, now: string) {
  const words = (t: string) => t.toLowerCase().replace(/'s\b/g, 's').match(/[a-z]+/g) ?? [], said = new Set(words(plain).flatMap(w => [w, `${w}s`]))
  return nextEvents(now, 40).find(e => words(e.name).some(w => w.length > 2 && w !== 'day' && w !== 'and' && w !== 'new' && !COMMON.has(w) && said.has(w)))
    ?? (/\bnew year/i.test(plain) ? nextEvents(now, 40).find(e => e.name === 'New Year') : undefined)
}

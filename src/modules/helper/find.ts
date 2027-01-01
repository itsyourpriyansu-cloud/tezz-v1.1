// Which item, size, order, buyer or answer does the seller mean? Only rows of this shop are found, also for a row that was tapped.
import { type Db, many } from '../../core/db.ts'
import { type Body, isUuid } from '../../core/input.ts'
import { dayOf } from '../../core/time.ts'
import type { Member } from '../../http/route.ts'
import type { Right } from '../../rules/rights.ts'
import { alike, measures, rupees, tokens } from '../ai/index.ts'
import { type Item, itemRows, type Size } from '../items/index.ts'
import { LIVE } from '../orders/index.ts'
import { named } from './todo.ts'
import { REF, WEEKDAYS } from './values.ts'
import { weekday } from '../../core/time.ts'

const KEYS = ['item', 'size', 'order', 'chat', 'task', 'work', 'topic', 'mean'] as const
/** Rows the seller tapped, or what "it" means. */
export type Pick = Partial<Record<typeof KEYS[number], string>>
export type Choice = { label: string; pick?: Pick; say?: string }
export type Reply = { text: string; lists?: { title: string; lines: string[] }[]; choices?: Choice[]; link?: { to: string; words: string }; pick?: Pick
  /** We asked something. `join` stands between the sentence and its answer. */
  need?: string }
/** `plain` has English where the rules read. `raw` is what the seller wrote, for words that somebody will see. */
export type Ask = { me: Member; plain: string; raw: string; pick: Pick }
/** What happens after a tap. `now` is read at the proposal, at the tap and before the undo, and the three have to agree. */
export type Plan = { summary: string; show: [string, string]; note?: string; warning?: string; look?: true; input: any; pick?: Pick; message?: true }
export type Job = {
  right: Right; plan(db: Db, ask: Ask): Promise<Plan | Reply>; now(db: Db, input: any, made?: any): Promise<unknown>
  put(db: Db, me: Member, input: any, job: string): Promise<unknown>; back?(db: Db, me: Member, input: any, was: any, made: any): Promise<unknown>
}
export type Question = { right: Right; answer(ask: Ask): Promise<Reply> }

export const isReply = (x: object): x is Reply => 'text' in x
export const need = (text: string, choices?: Choice[], pick?: Pick, join = ' '): Reply => ({ text, choices, pick, need: join })
export function readPick(v: unknown): Pick {
  const b = (v && typeof v === 'object' ? v : {}) as Body
  const fits = (k: string, v: unknown) => k === 'topic' ? typeof v === 'string' && /^[a-z_]{2,40}$/.test(v) : k === 'mean' ? v === 'price' || v === 'stock' : isUuid(v)
  return Object.fromEntries(KEYS.filter(k => fits(k, b[k])).map(k => [k, b[k] as string]))
}
export const dayWords = (day: string) => `${WEEKDAYS[weekday(day)]!.slice(0, 3)} ${Number(day.slice(8))} ${'Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec'.split(' ')[Number(day.slice(5, 7)) - 1]}`
export const hourWords = (at: string) => { const h = Number(at.slice(0, 2)), m = at.slice(3, 5); return `${h % 12 || 12}${m === '00' ? '' : `:${m}`} ${h < 12 ? 'am' : 'pm'}` }
export const count = (n: number, one: string, more = `${one}s`) => `${n} ${n === 1 ? one : more}`

// ── items ──
/** The items whose words are in the sentence, best first. A word that many items share counts less. */
export function itemsIn(plain: string, all: Item[]): Item[] {
  const said = tokens(plain), titles = all.map(i => [...new Set(tokens(i.title))]), shared = new Map<string, number>()
  for (const w of titles.flat()) shared.set(w, (shared.get(w) ?? 0) + 1)
  const scores = titles.map(words => words.filter(w => said.some(s => alike(s, w))).reduce((n, w) => n + 1 / shared.get(w)!, 0)), best = Math.max(0, ...scores)
  return best ? all.filter((_, i) => scores[i]! > best - 0.01) : []
}
export async function findItem(db: Db, ask: Ask): Promise<Item | Reply> {
  const all = await itemRows(db, { hidden: true }), tapped = all.find(i => i.id === ask.pick.item)
  if (tapped) return tapped
  if (!all.length) return { text: 'You have no items yet. Say, for example: add chocolate cake for 900' }
  const found = itemsIn(ask.plain, all)
  if (found.length === 1) return found[0]!
  return need(found.length ? 'Which one do you mean?' : 'Which item? I could not find that name in your shop.',
    (found.length ? found : all).slice(0, 8).map(i => ({ label: i.title, pick: { item: i.id } })))
}
export function findSize(ask: Ask, item: Item): Size | Reply {
  const same = (s: string) => s.normalize('NFKC').toLowerCase().replace(/(\d)\s+(?=\p{L})/gu, '$1').replace(/\s+/g, ' ').trim(), said = same(ask.plain)
  const asked = measures(ask.plain).filter(m => /\p{L}/u.test(m)), fits = item.sizes.filter(s => asked.length && measures(s.label).some(m => asked.includes(m)))
  const words = item.sizes.filter(s => new RegExp(`(?<![\\p{L}\\p{N}])${RegExp.escape(same(s.label))}(?![\\p{L}\\p{N}])`, 'u').test(said)), found = words.length ? words : fits
  return item.sizes.find(s => s.id === ask.pick.size)
    ?? (item.sizes.length === 1 && !asked.length ? item.sizes[0]! : found.length === 1 ? found[0]! : item.sizes.length === 1 && found.length === 1 ? found[0]! : undefined)
    ?? need(`Which size of ${item.title}?`, item.sizes.map(s => ({ label: `${s.label}, ${rupees(s.pricePaise)}`, pick: { item: item.id, size: s.id } })), { item: item.id })
}

// ── buyers and orders ──
export type Order = { id: string; ref: string; state: string; due: Date; handover: string; buyer: string; customer: string; item: string; leftPaise: number }
const ORDER = `select o.id, o.ref, o.state, o.due_at "due", o.handover, c.name "buyer", c.id "customer", o.total_paise - o.paid_paise - o.cash_paise "leftPaise", (select string_agg(title, ', ' order by title) from order_items where order_id = o.id) "item" from orders o join customers c on c.id = o.customer_id where o.store_id = current_shop() and`
export const WORDS: Record<string, string> = { pending_payment: 'waiting for payment', confirmed: 'booked', in_progress: 'in work', ready: 'ready', handed_over: 'handed over',
  cancelled: 'cancelled', expired: 'not paid in time' }
export const orderWords = (o: Order) => `${o.buyer}, ${o.item}, ${dayWords(dayOf(o.due))}`
/** Buyers whose first name, or whole name, is in the sentence. */
export async function buyersIn(db: Db, plain: string): Promise<{ id: string; name: string }[]> {
  const said = plain.toLowerCase(), words = (said.match(/[\p{L}\p{M}]{2,}/gu) ?? []).flatMap(w => [w, w.replace(/s$/, '')])
  const found = await many<{ id: string; name: string }>(db, `select id, btrim(name) "name" from customers where store_id = current_shop() and lower(split_part(btrim(name), ' ', 1)) = any($1) order by created_at desc limit 50`, [words])
  const whole = found.filter(p => p.name.includes(' ') && said.includes(p.name.toLowerCase()))
  return whole.length ? whole : found
}
export async function findOrder(db: Db, ask: Ask, states: readonly string[] = LIVE): Promise<Order | Reply> {
  const ref = REF.exec(ask.plain)?.[0].toUpperCase()
  if (ask.pick.order && !ref || ref) {
    const o = (await many<Order>(db, `${ORDER} ${ref ? 'o.ref = $1' : 'o.id::text = $1'}`, [ref ?? ask.pick.order]))[0]
    return o ?? { text: ref ? `I could not find order ${ref} in your shop.` : 'That order is not here any more.' }
  }
  const who = await buyersIn(db, ask.plain)
  if (!who.length) {
    const open = await many<Order>(db, `${ORDER} o.state = any($1) order by o.due_at limit 200`, [states]), said = tokens(ask.plain), fits = open.filter(o => tokens(o.item).some(w => said.some(s => alike(s, w))))
    return open.length ? need('Which order do you mean?', (fits.length ? fits : open).slice(0, 8).map(o => ({ label: orderWords(o), pick: { order: o.id } })))
      : { text: 'No order fits that right now.' }
  }
  const theirs = await many<Order>(db, `${ORDER} o.state = any($1) and c.id = any($2) order by o.due_at limit 50`, [states, who.map(p => p.id)])
  const said = tokens(ask.plain), fits = theirs.filter(o => tokens(o.item).some(w => said.some(s => alike(s, w)))), found = fits.length ? fits : theirs
  if (found.length === 1) return found[0]!
  return found.length ? need('Which order do you mean?', found.slice(0, 8).map(o => ({ label: orderWords(o), pick: { order: o.id } }))) : { text: `${who[0]!.name} has no order that fits.` }
}

// ── the own list ──
export type Task = { id: string; title: string; day: string | null; time: string | null; minutes: number | null; note: string | null; repeats: string | null; weekdays: number[];
  remindBefore: number | null; order: string | null; done: boolean }
export const taskRows = (db: Db, id: string | null = null) => many<Task>(db, `select id, title, day, to_char(at_time, 'HH24:MI') "time", minutes, note, repeats, weekdays, remind_before "remindBefore", order_id "order", done_at is not null "done" from tasks
  where store_id = current_shop() and ($1::uuid is null and (done_at is null or done_at > now() - interval '12 hours') or id = $1) order by done_at is not null, day nulls last, at_time nulls last, created_at limit 200`, [id])
export async function findTask(db: Db, ask: Ask, done: boolean): Promise<Task | Reply> {
  const all = (await taskRows(db)).filter(t => t.done === done), tapped = all.find(t => t.id === ask.pick.task)
  if (tapped) return tapped
  if (!all.length) return { text: done ? 'Nothing was ticked today.' : 'Your list is empty.' }
  const { found, share } = named(ask.raw, all), sure = share > 0 && found.length === 1
  return sure ? found[0]! : need(found.length ? 'Which task do you mean?' : 'Which task? I could not find it on your list.',
    (found.length ? found : all).slice(0, 8).map(t => ({ label: t.title, pick: { task: t.id } })))
}

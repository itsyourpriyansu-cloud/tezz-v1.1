// Orders and buyers: start, ready, another work day, asking for another date, and a message. A buyer's date never changes without their yes.
import { type Db, many, one } from '../../core/db.ts'
import { clockOf, dayOf, today } from '../../core/time.ts'
import { askDate, LIVE, step } from '../orders/index.ts'
import { move, planNumber, tryMove, undoMove } from '../plan/index.ts'
import { shopWrites, startFromOrder } from '../talks/index.ts'
import { type Ask, buyersIn, type Choice, dayWords, findOrder, hourWords, isReply, type Job, need, type Order, type Plan, type Reply, WORDS } from './find.ts'
import { wordsFor } from './setting.ts'
import { hourIn, REF, span } from './values.ts'

const state = async (db: Db, order: string) => (await one<{ state: string }>(db, 'select state from orders where id = $1 for update', [order]))?.state ?? null
const link = (o: { id: string }) => ({ to: `/orders/${o.id}`, words: 'Open the order' })

const going = (to: 'in_progress' | 'ready'): Job => ({
  right: 'move_orders',
  async plan(db, ask) {
    const from = to === 'ready' ? ['confirmed', 'in_progress'] : ['confirmed'], o = await findOrder(db, ask, from)
    if (isReply(o)) return o
    const pick = { order: o.id }
    if (!from.includes(o.state)) return { text: `The order of ${o.buyer} is ${WORDS[o.state]}, so it cannot be ${WORDS[to]} now.`, link: link(o), pick }
    return { summary: `${o.item} for ${o.buyer}`, show: [WORDS[o.state]!, WORDS[to]!], input: { order: o.id, to }, pick,
      ...(to === 'ready' ? { look: true as const, note: `${o.buyer} hears that it is ready. This cannot be taken back.` } : { note: 'From now on the order is fixed. This cannot be taken back.' }) }
  },
  now: (db, { order }) => state(db, order),
  put: async (_, me, { order, to }) => { await step(me, order, { to }) },
})

const MAKE = /\b(?:make|bake|prepare|work on|do)\b|\bbana\w*\b/i
/** "Make Kiran's cake today" is our own plan. "Move Kiran to Sunday" is the promise to the buyer, so they are asked. */
export const isWork = (plain: string) => MAKE.test(plain) && !/\b(?:move|shift|postpone|reschedule|deliver\w*|date)\b/i.test(plain)
async function oneDay(ask: Ask, order: string): Promise<string | Reply> {
  const s = span(ask.plain)
  if (!s) return need('To which day?', undefined, { order }, ' to ')
  if (s.from !== s.to) return need(`Which day ${s.label}?`, undefined, { order }, ' on ')
  return s.from < today() ? need('That day is over. To which day?', undefined, { order }, ' to ') : s.from
}
const work: Job = {
  right: 'move_orders',
  async plan(db, ask) {
    const o = await findOrder(db, ask, ['confirmed', 'in_progress'])
    if (isReply(o)) return o
    const to = await oneDay(ask, o.id)
    if (typeof to !== 'string') return to
    const open = await many<{ id: string; name: string; day: string; first: string; last: string }>(db,
      'select id, name, work_on "day", first_on "first", last_on "last" from order_work where order_id = $1 and done_at is null order by step', [o.id])
    const w = open.find(x => x.id === ask.pick.work) ?? (open.length === 1 ? open[0] : undefined), pick = { order: o.id }
    if (!open.length) return { text: `Nothing is left to make for ${o.buyer}.`, link: link(o), pick }
    if (!w) return need('Which part of the work?', open.map(x => ({ label: `${x.name}, ${dayWords(x.day)}`, pick: { order: o.id, work: x.id } })), pick)
    if (w.day === to) return { text: `${w.name} for ${o.buyer} is on ${dayWords(to)} already.`, pick }
    const first = w.first > today() ? w.first : today()
    if (to < first || to > w.last) return { text: `${w.name} for ${o.buyer} can only be between ${dayWords(first)} and ${dayWords(w.last)}, because it is for ${dayWords(dayOf(o.due))}.`, link: link(o), pick }
    const t = await tryMove(ask.me, w.id, { to }), wait = t.moves.filter(m => m.work !== w.id), who = wait.map(m => `${(m as unknown as Order).buyer} waits until ${dayWords(m.to)}`).join(', ')
    return { summary: `${w.name} for ${o.buyer}`, show: [dayWords(w.day), dayWords(to)], pick: { ...pick, work: w.id }, note: `${who ? `${who}. ` : ''}The date for ${o.buyer} stays ${dayWords(dayOf(o.due))}.`,
      input: { work: w.id, to, plan: t.plan, moves: t.moves.map(m => ({ work: m.work, to: m.to })), tooMuch: Boolean(t.over) },
      ...(t.over || wait.length ? { look: true as const } : {}), ...(t.over ? { warning: `That day is too full then: ${t.over.used} of ${t.over.holds} places.` } : {}) }
  },
  now: async (db, { plan }, made) => { await one(db, 'select from stores where id = current_shop() for no key update'); return await planNumber(db) === (made?.plan ?? plan) },
  put: (_, me, { work: id, ...b }) => move(me, id, b),
  back: (_, me) => undoMove(me),
}
const date: Job = {
  right: 'ask_date',
  async plan(db, ask) {
    const o = await findOrder(db, ask, ['confirmed', 'in_progress'])
    if (isReply(o)) return o
    const to = await oneDay(ask, o.id)
    if (typeof to !== 'string') return to
    const old = dayOf(o.due), hour = o.handover === 'courier' ? null : `${(hourIn(ask.plain, '08:00') ?? clockOf(o.due)).slice(0, 2)}${clockOf(o.due).slice(2)}`, at = hour ? `, ${hourWords(hour)}` : ''
    return { summary: `Ask ${o.buyer} for another date`, show: [`${dayWords(old)}${hour ? `, ${hourWords(clockOf(o.due))}` : ''}`, `${dayWords(to)}${at}?`], input: { order: o.id, day: to, hour }, pick: { order: o.id }, look: true,
      note: `${o.item}. The old date stays until ${o.buyer} says yes. To change the words or the hour, open the order.` }
  },
  now: async (db, { order }) => { const o = await one(db, 'select state, due_at from orders where id = $1 for update', [order]); return o ? [o.state, o.due_at, await one(db, `select id from date_questions where order_id = $1 and status = 'asked'`, [order]) ?? null] : null },
  put: async (_, me, { order, ...b }) => { await askDate(me, order, b) },
}

/** Where a message to this buyer goes. Two places that fit: the seller chooses. */
async function talkOf(db: Db, ask: Ask): Promise<{ chat?: string; order?: string; name: string } | Reply> {
  const rows = (where: string, v: unknown) => many<{ chat: string; name: string; order: string | null; item: string | null; last: string | null; instagram: boolean }>(db, `select t.id "chat", btrim(c.name) "name", t.from_order "order", t.account_id is not null "instagram",
      (select string_agg(title, ', ') from order_items where order_id = t.from_order) "item",
        (select left(body, 40) from messages where chat_id = t.id and who = 'buyer' order by seq desc limit 1) "last"
    from chats t join customers c on c.id = t.customer_id where t.store_id = current_shop() and ${where} order by t.last_at desc limit 20`, [v])
  const ref = REF.exec(ask.plain)?.[0]
  if (ask.pick.chat && !ref) { const t = (await rows('t.id = $1', ask.pick.chat))[0]; if (t) return { chat: t.chat, name: t.name } }
  if (ask.pick.order || ref) { const o = await findOrder(db, ask, LIVE); return isReply(o) ? o : { order: o.id, name: o.buyer } }
  const who = await buyersIn(db, ask.plain.replace(/(?<!\d):[\s\S]*$/, ''))
  if (!who.length) return need('To which buyer? Please say the name, for example: tell Kiran: your box is ready')
  const ids = who.map(p => p.id), talks = await rows('t.last_seq > 0 and t.customer_id = any($1)', ids), orders = await many<Order>(db, `select o.id, o.ref, c.name "buyer", (select string_agg(title, ', ') from order_items where order_id = o.id) "item", o.due_at "due" from orders o join customers c on c.id = o.customer_id
    where o.store_id = current_shop() and o.state = any($2) and c.id = any($1) and not exists (select from chats t where t.last_seq > 0 and (t.from_order = o.id or (t.proven and t.customer_id = c.id))) order by o.due_at limit 20`, [ids, LIVE])
  const found: (Choice & { to: { chat?: string; order?: string; name: string } })[] = [
    ...talks.map(t => ({ label: `${t.name}, ${t.instagram ? 'Instagram' : t.item ?? (t.last ? `"${t.last}"` : 'talk')}`, pick: { chat: t.chat }, to: { chat: t.chat, name: t.name } })),
    ...orders.map(o => ({ label: `${o.buyer}, ${o.item}, ${dayWords(dayOf(o.due))}`, pick: { order: o.id }, to: { order: o.id, name: o.buyer } })),
  ]
  if (found.length === 1) return found[0]!.to
  return found.length ? need('Which one do you mean?', found.slice(0, 8).map(({ to: _, ...c }) => c)) : { text: `${who[0]!.name} has no talk and no open order, so there is no way to write to them here.` }
}
const reply: Job = {
  right: 'reply',
  async plan(db, ask): Promise<Plan | Reply> {
    const t = await talkOf(db, ask)
    if (isReply(t)) return t
    const first = t.name.split(' ')[0]!, words = wordsFor(ask.raw, first)
      ?? (ask.pick.chat || ask.pick.order ? /\b(?:tell|ask|inform|message)\s+\S+\s+(?:that\s+)?(.+)$/is.exec(ask.raw)?.[1] : undefined), pick = t.chat ? { chat: t.chat } : { order: t.order! }
    if (!words) return need(`What should I write to ${first}? Your words go out as you write them.`, undefined, pick, ': ')
    return { summary: `To ${t.name}`, show: ['', words], input: { ...pick, words }, pick, look: true, message: true }
  },
  now: async () => null,
  put: async (_, me, { chat, order, words }, job) => { await shopWrites(me, chat ?? (await startFromOrder(me, order)).id, { text: words, key: job }) },
}
export const orderJobs: Record<string, Job> = { order_start: going('in_progress'), order_ready: going('ready'), move_work: work, move_order: date, reply }

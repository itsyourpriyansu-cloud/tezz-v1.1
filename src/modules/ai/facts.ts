// What the AI may know for one talk. Phone, email, address, allergies and everything else a buyer typed on an order are never read here.
import { type Db, many, one } from '../../core/db.ts'
import { kindOfShop } from '../../rules/kinds.ts'
import { firstName } from '../../rules/news.ts'
import { type Item, itemRows } from '../items/index.ts'
import { type Shop, shopLink, shopRules } from '../shops/index.ts'
import type { Asked } from './answer.ts'
import { hidePrivate } from './checks.ts'
import { type ForSale, rupees } from './items.ts'
import type { OwnAnswer } from './own-answers.ts'
import { type Facts, HANDOVER, inThree, type Said, SHOP_LINES, STATES } from './sentences.ts'

export type Talk = Omit<Asked, 'can'> & {
  own: OwnAnswer[]; lastSeq: number; lastId: string; name: string
  /** They sent a photo, and our AI cannot see. */
  photo: boolean
  /** They wrote more than we read, so an answer could miss something. */
  more: boolean
  can: (topic: string) => boolean
}
const READ = 12, MOST_ITEMS = 200
const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday']
const INDIA = { timeZone: 'Asia/Kolkata' } as const
const dayName = (d: Date) => d.toLocaleDateString('en-IN', { ...INDIA, day: 'numeric', month: 'long' })
const hourName = (d: Date) => d.toLocaleTimeString('en-IN', { ...INDIA, hour: 'numeric', minute: '2-digit' }).replace(':00', '')
const clockName = (at: string) => hourName(new Date(`2027-01-01T${at}:00+05:30`))
const howLong = (hours: number) => hours % 24 ? `${hours} hours` : hours === 24 ? '1 day' : `${hours / 24} days`

/** The names of our questions beside the topics the model was taught. `keeping` answers both "how do I keep it" and "how long does it last". */
const SAME: Record<string, string[]> = { serves: ['servings'], keeping: ['care', 'lasts'], tasting: ['trial'], printing: ['custom'], other_cities: ['delivery'] }
/** What the model also learned for shops we do not have yet, such as cloth and repairs. Nobody means it here. */
const OTHER_SHOPS = new Set(['fabric', 'alterations', 'measurements', 'travel', 'products', 'revisions', 'files', 'choices', 'fabric_got', 'sizes_saved', 'warranty', 'works_with', 'condition',
  'specs', 'repairs', 'setup', 'bill', 'work', 'colours'])
const FOOD_ONLY = new Set(['eggless', 'servings', 'lasts', 'trial', 'contains'])

const NO_EGG = /egg ?less|without egg|no egg/i
const forSale = (food: boolean) => (i: Item): ForSale => ({
  title: i.title, about: i.about ?? '', fromPaise: i.fromPaise, sizes: i.sizes.map(s => ({ label: s.label, paise: s.pricePaise, stock: s.stock })),
  extras: i.choices.flatMap(c => c.picks).filter(p => p.extraPaise > 0).map(p => ({ name: p.name, paise: p.extraPaise })),
  egg: !food ? null : i.choices.some(c => c.picks.some(p => NO_EGG.test(p.name))) ? 'if_asked' : i.foodMark === 'veg' ? 'eggless' : i.foodMark === 'egg' ? 'with_egg' : null,
  notice: i.noticeHours ? howLong(i.noticeHours) : null, details: i.details,
})

/** True for the whole shop: its name, hours, notice, ways to pay, and the answers it wrote itself. */
async function aboutShop(db: Db, shop: Shop, hasItems: boolean): Promise<{ facts: Facts; own: OwnAnswer[] }> {
  const s = (await one<{ area: string | null; city: string | null }>(db, 'select area, city from stores where id = current_shop()'))!
  const facts: Facts = { store_name: shop.name, ...(s.area || s.city ? { area: [s.area, s.city].filter(Boolean).join(', ') } : {}) }
  const closed = shop.closedWeekdays.map(d => DAYS[d]).join(', '), open = { opens: clockName(shop.opens), closes: clockName(shop.closes) }
  const shut = closed ? inThree('x', SHOP_LINES.closed!, () => ({ days: closed })) : {}
  Object.assign(facts, inThree('answer_timings', SHOP_LINES.timings!, l => ({ ...open, closed: shut[l === 'en' ? 'x' : `x_${l}`] ?? '' })))
  if (shop.noticeHours) Object.assign(facts, inThree('answer_lead_time', SHOP_LINES.lead_time!, () => ({ notice: howLong(shop.noticeHours) })))
  if (shop.advancePercent < 100) Object.assign(facts, inThree('answer_payment_methods', SHOP_LINES.payment_methods!, () => ({ advance: `${shop.advancePercent}%` })))
  const link = await shopLink(db, shop.handle)
  if (shop.status === 'live' && hasItems) Object.assign(facts, inThree('answer_booking', SHOP_LINES.booking!, () => ({ link })))
  const answers = await many<OwnAnswer & { topic: string }>(db, 'select topic, question, answer, ways from store_answers where answer is not null order by topic')
  for (const a of answers) for (const topic of [a.topic, ...SAME[a.topic] ?? []]) facts[`answer_${topic}`] = a.answer
  return { facts, own: answers }
}

/** The one order this talk can only be about. With two, nobody can tell which is meant, so nothing is said about either. */
async function aboutOrder(db: Db, chat: string): Promise<{ facts: Facts; agreed: string[] } | 'many' | undefined> {
  const orders = await many(db, `select o.id, o.ref, o.state, o.due_at, o.handover, o.tracking, o.created_at, o.total_paise, o.paid_paise + o.cash_paise paid,
      (select string_agg(title, ', ' order by title) from order_items where order_id = o.id) items, (select array_agg(title) from order_items where order_id = o.id and variant_id is null) agreed,
      exists (select from date_questions where order_id = o.id and status = 'asked') or exists (select from order_changes where order_id = o.id and status = 'asked') day_open,
      exists (select from price_changes where order_id = o.id and status = 'asked') or exists (select from payments where order_id = o.id and status = 'claimed') money_open,
      (select jsonb_build_object('paise', paise, 'at', paid_at) from payments where order_id = o.id and status = 'paid' order by paid_at desc limit 1) last
    from chats t join orders o on o.id = t.from_order or (t.proven and o.customer_id = t.customer_id)
    where t.id = $1 and (o.id = t.from_order or o.state not in ('handed_over', 'completed', 'cancelled', 'expired')) limit 2`, [chat])
  const o = orders[0]
  if (!o) return undefined
  if (orders.length > 1) return 'many'
  const facts: Facts = { item: o.items, order_ref: o.ref, order_date: dayName(o.created_at), handover: HANDOVER[o.handover]! }, over = ['cancelled', 'expired'].includes(o.state)
  const state = STATES[o.state]
  if (state) Object.assign(facts, inThree('order_status', state))
  if (o.tracking) facts.tracking_number = o.tracking
  // While a price, a payment or another day is being talked about, only the shop knows which one is right.
  if (!over && !o.money_open) {
    facts.order_total = rupees(o.total_paise)
    facts.amount_paid = rupees(o.paid)
    facts.balance = rupees(o.total_paise - o.paid)
    if (o.paid >= o.total_paise) facts.settled = facts.order_total
    if (o.last?.at) facts.last_payment = `${rupees(o.last.paise)} on ${dayName(new Date(o.last.at))}`
    if (state) facts.order_summary = `${o.ref}, ${o.items}, ${state.en}, total ${facts.order_total}, paid ${facts.amount_paid}, left ${facts.balance}`
  }
  // A day that is over is not a promise the AI may repeat.
  if (['confirmed', 'in_progress'].includes(o.state) && !o.day_open && o.due_at > new Date()) facts.ready_date = o.handover === 'courier' ? dayName(o.due_at) : `${dayName(o.due_at)}, ${hourName(o.due_at)}`
  return { facts, agreed: o.agreed ?? [] }
}

/** A price the shop sent this buyer and that can still be booked. */
async function aboutPrice(db: Db, chat: string): Promise<{ facts: Facts; agreed: string[] } | 'many' | undefined> {
  const q = await many(db, `select q.title, q.total_paise, q.advance_paise, q.ends_at from quotes q join chats t on t.proven and t.customer_id = q.customer_id
    where t.id = $1 and q.status = 'sent' and q.ends_at > now() limit 2`, [chat])
  if (!q[0]) return undefined
  if (q.length > 1) return 'many'
  const facts = { quote_total: rupees(q[0].total_paise), quote_advance: rupees(q[0].advance_paise), quote_valid_until: `${dayName(q[0].ends_at)}, ${hourName(q[0].ends_at)}`, item: q[0].title }
  return { facts, agreed: [q[0].title] }
}

/** The shop itself: what is on its page, and what it has written. The same for every buyer. */
async function readPage(db: Db) {
  const shop = await shopRules(db), { food } = kindOfShop(shop.kind), onPage = (await itemRows(db)).slice(0, MOST_ITEMS).map(forSale(food))
  return { food, onPage, ...await aboutShop(db, shop, onPage.length > 0) }
}
function canSay(facts: Facts, items: ForSale[], food: boolean) {
  const details = new Set(items.flatMap(i => Object.keys(i.details)))
  const given = (topic: string) => Boolean(facts[`answer_${topic}`]) || (topic === 'material' && details.has('material')) || (topic === 'servings' && details.has('serves'))
  return (topic: string) => given(topic) || !(OTHER_SHOPS.has(topic) || (!food && FOOD_ONLY.has(topic)))
}
/** A question the seller tries out, as if a new buyer had written it. */
export async function tryTalk(db: Db, text: string): Promise<Talk> {
  const { food, onPage, facts, own } = await readPage(db)
  return { facts, items: onPage, own, lastSeq: 1, lastId: '', name: 'This buyer', turn: 1, unanswered: text, photo: false, more: false,
    talk: [{ who: 'buyer', text: hidePrivate(text) }], ordered: false, can: canSay(facts, onPage, food) }
}

/** Everything for one talk. Undefined when the talk is not here. */
export async function readTalk(db: Db, chat: string): Promise<Talk | undefined> {
  const t = await one(db, 'select c.last_seq, p.name from chats c join customers p on p.id = c.customer_id where c.id = $1', [chat])
  if (!t) return undefined
  const { food, onPage, facts, own } = await readPage(db), deal = await aboutOrder(db, chat) ?? await aboutPrice(db, chat)
  if (deal && deal !== 'many') Object.assign(facts, deal.facts)
  // What was agreed with this buyer takes the place of the item on the page with the same name.
  const agreed = deal && deal !== 'many' ? deal.agreed : []
  const items = [...onPage.filter(i => !agreed.includes(i.title)),
    ...agreed.map((title): ForSale => ({ title, about: '', fromPaise: null, sizes: [], extras: [], egg: null, notice: null, details: {}, own: true }))]
  const name = firstName(t.name)
  if (name) facts.buyer_name = name

  const rows = await many<{ id: string; who: Said['who']; body: string | null; photo: string | null; auto: string | null }>(db, `select id, who, body, photo, auto from messages where chat_id = $1 order by seq desc limit ${READ + 1}`, [chat])
  // "I answer soon" answers nothing. Only a person does, or an approved answer to this very question.
  const since = rows.findIndex(m => m.who === 'shop' && (!m.auto || m.auto === 'answer'))
  const waiting = (since < 0 ? rows : rows.slice(0, since)).filter(m => m.who === 'buyer').toReversed(), recent = rows.slice(0, READ).toReversed()
  return {
    facts, items, own, lastSeq: t.last_seq, lastId: rows[0]?.id ?? chat, name: name ?? 'This buyer', turn: t.last_seq,
    unanswered: waiting.map(m => m.body ?? '').filter(Boolean).join('\n'), photo: waiting.some(m => m.photo), more: waiting.length > READ,
    talk: recent.map(m => ({ who: m.who, text: hidePrivate(m.body ?? '') })), ordered: Boolean(deal),
    can: canSay(facts, items, food),
  }
}

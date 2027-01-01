// The four sheets of a shop's Excel file, made with what the shop already has in it.
import { createHash } from 'node:crypto'
import { type Db, many, one } from '../../core/db.ts'
import { type Box, column, EXAMPLE, FILL_IN, HEAD, KNOWN, NOTE, type Sheet, TITLE, workbook } from '../../core/xlsx-write.ts'
import { ALLERGENS, kindOfShop, type ShopKind } from '../../rules/kinds.ts'
import { type Item, itemRows } from '../items/index.ts'
import { ownTopic, type Shop, shopRules } from '../shops/index.ts'
import { clock, lineUpTo, oneOfThese, plain, rupeesFrom, someOf, WEEK, weekdays, wholeFrom, wordsUpTo, yesOrNo } from './boxes.ts'

export const NAMES = ['1. My shop', '2. Items and prices', '3. Shop questions', '4. My own questions'] as const
export type Question = { topic: string; question: string; answer: string | null; ways: string[] }
export type Now = { shop: Shop; kind: ShopKind; items: Item[]; answers: Question[] }
/** With `lock` the shop stays as it is until this step is over. */
export async function readShop(db: Db, lock = false): Promise<Now> {
  const shop = await shopRules(db, lock)
  return { shop, kind: kindOfShop(shop.kind), items: await itemRows(db, { hidden: true }), answers: await many(db, 'select topic, question, answer, ways from store_answers order by topic') }
}
export const isOwn = (q: { topic: string }) => q.topic.startsWith('own_')
export { ownTopic }

// ── sheet 1 ──
type Rule = { key: string; label: string; help: string; read: (t: string) => unknown; show: (v: any) => string }
export const RULES: Rule[] = [
  { key: 'opens', label: 'Opens at', help: 'Like 10:00 AM', read: clock, show: String },
  { key: 'closes', label: 'Closes at', help: 'Like 7:00 PM', read: clock, show: String },
  { key: 'closedWeekdays', label: 'Closed every', help: 'Like Sunday, Monday. Write None if you never close', read: weekdays, show: (v: number[]) => v.map(d => WEEK[d]).join(', ') || 'None' },
  { key: 'noticeHours', label: 'Hours you need before', help: 'Nobody can order sooner than this. 24 is one day', read: wholeFrom(0, 2160), show: String },
  { key: 'advancePercent', label: 'Paid first, in percent', help: 'From 25 to 100. The rest is paid before it is handed over', read: wholeFrom(25, 100), show: String },
]

// ── sheet 2 ──
export const ITEM = 'Name', SIZE = 'Size', PRICE = 'Price in ₹', HOW = 'The price is', FIXED = 'Fixed', FROM = 'Starts from', READY = 'Ready boxes now', EXAMPLE_MARK = 'Example: '
const MARKS = { veg: 'Vegetarian', egg: 'With egg', nonveg: 'Not vegetarian' } as const, CONTAINS = ALLERGENS.map(a => a[0]!.toUpperCase() + a.slice(1))
const markOf = (words: string) => Object.entries(MARKS).find(([, w]) => w === words)![0]
/** `size`: belongs to one size, and not to the whole item. `of`: what an item has now, as it stands in the box. `set`: writes it into the item. */
export type Column = {
  label: string; help: string; size?: boolean; list?: string[]; wide?: number
  read: (t: string) => unknown; of: (i: Draft, s?: DraftSize) => string; set: (i: Draft, v: any, s?: DraftSize) => void
}
export type DraftSize = { id?: string; label: string; pricePaise: number; points: number; stock?: number | null }
export type Draft = Omit<Partial<Item>, 'sizes' | 'id'> & { title: string; details: Record<string, string>; sizes: DraftSize[] }
const text = (v: unknown) => v == null ? '' : String(v), rupees = (paise: number | null | undefined) => paise == null ? '' : String(paise / 100)

export function columnsOf(kind: ShopKind): Column[] {
  const list = (words: string[]) => ({ list: words, read: oneOfThese(words) })
  return [
    { label: PRICE, help: 'Whole rupees, only the number', size: true, read: rupeesFrom(1), of: (i, s) => rupees(s ? s.pricePaise : i.fromPaise),
      set: (i, v, s) => { if (s) s.pricePaise = v; else i.fromPaise = v } },
    { label: HOW, help: 'Starts from: people ask, and you name the price', ...list([FIXED, FROM]), of: i => i.fromPaise && !i.sizes.length ? FROM : FIXED, set: () => {} },
    { label: READY, help: 'Only for what stands ready on the shelf. Leave it empty if you make it to order, or to keep your count', size: true,
      read: wholeFrom(0, 100_000), of: (_, s) => text(s?.stock), set: (_, v, s) => { if (s) Object.assign(s, { stock: v, points: 0 }) } },
    { label: 'How much work', help: kind.weights.map(w => `${w.points}: ${w.name}`).join('. '), size: true, wide: 30,
      read: wholeFrom(0, 100), of: (_, s) => text(s?.points), set: (_, v, s) => { if (s && s.stock == null) s.points = v } },
    { label: 'Show on my page', help: 'Yes or No. Empty is No for a new item', ...list(['Yes', 'No']), read: yesOrNo, of: i => i.live ? 'Yes' : 'No', set: (i, v) => { i.live = v } },
    ...kind.food ? [
      { label: 'What is in it', help: 'Needed before buyers see it', ...list(Object.values(MARKS)),
        of: (i: Draft) => i.foodMark ? MARKS[i.foodMark] : '', set: (i: Draft, v: string) => { i.foodMark = markOf(v) as Draft['foodMark'] } },
      { label: 'Contains, the complete list', help: `Only if you have checked it. This can save a life. Words: ${CONTAINS.join(', ')}`, wide: 34, read: someOf(CONTAINS),
        of: (i: Draft) => (i.allergens ?? []).map(a => CONTAINS[ALLERGENS.indexOf(a as typeof ALLERGENS[number])]).join(', '),
        set: (i: Draft, v: string[]) => { i.allergens = v.map(a => a.toLowerCase()) } },
    ] : [],
    { label: 'About it', help: 'One or two lines, if you like', wide: 44, read: wordsUpTo(1000), of: i => text(i.about), set: (i, v) => { i.about = v } },
    ...kind.details.map((d): Column => ({ label: d.name, help: d.hint ? `Like: ${d.hint}` : '', wide: 26,
      read: lineUpTo(200), of: i => text(i.details[d.key]), set: (i, v) => { i.details[d.key] = v } })),
    { label: 'Ask the buyer for the words on it', help: 'Yes or No', ...list(['Yes', 'No']), read: yesOrNo, of: i => i.takesWords ? 'Yes' : 'No', set: (i, v) => { i.takesWords = v } },
    { label: 'Hours you need for this one', help: 'Empty means as in your shop', read: wholeFrom(0, 2160), of: i => text(i.noticeHours), set: (i, v) => { i.noticeHours = v } },
    ...kind.handover.includes('courier') ? [{ label: 'Courier in ₹', help: 'Empty means it cannot be sent. 0 means you pay for it', read: rupeesFrom(0),
      of: (i: Draft) => rupees(i.courierPaise), set: (i: Draft, v: number) => { i.courierPaise = v } }] : [],
  ]
}

// ── sheets 3 and 4 ──
export const ASKED = 'The question', ANSWER = 'Your answer', WAYS = ['Another way they ask it', 'One more way'] as const

/** So a file of one shop is never read into another. */
export const mark = (storeId: string) => createHash('sha256').update(`excel ${storeId}`).digest('hex').slice(0, 12)
/** Rows with yellow boxes, so there is room to add. */
const ROOM = 220
const heading = (labels: string[]): Box[] => labels.map(l => [l, HEAD])
const empty = (n: number): Box[] => Array.from({ length: n }, () => ['', FILL_IN])
const withRoom = (rows: Box[][], width: number) => [...rows, ...Array.from({ length: Math.max(20, ROOM - rows.length) }, () => empty(width))]

export async function makeFile(db: Db): Promise<{ bytes: Buffer; name: string }> {
  const n = await readShop(db), made = (await one<{ at: Date }>(db, 'select now() at'))!.at
  return { bytes: workbook([rulesSheet(n, made), itemSheet(n), questionSheet(n), ownSheet(n)]), name: `${n.shop.handle}.xlsx` }
}
const rulesSheet = (n: Now, made: Date): Sheet => ({ name: NAMES[0], widths: [34, 34, 62], rows: [
  [[n.shop.name, TITLE]], [['Fill in the yellow boxes, save the file, and send it back in the app. An empty box changes nothing, and nothing is saved before you have looked at it in the app.', NOTE]],
  [['Please never write a phone number, a bank number, a password or a home address into this file.', NOTE]], [], heading(['My shop', 'Your answer', 'How to write it']),
  ...RULES.map((r): Box[] => [[r.label, KNOWN], [r.show(n.shop[r.key as keyof Shop]), FILL_IN], [r.help, EXAMPLE]]), [],
  [['Please leave this line as it is', EXAMPLE], [`${mark(n.shop.id)} ${made.toISOString()}`, EXAMPLE]]] })

function itemSheet(n: Now): Sheet {
  const columns = columnsOf(n.kind), top = 3, [first] = n.kind.weights
  // The count is left empty. A sale after this file was made would otherwise be undone by it.
  const rows = n.items.flatMap(i => (i.sizes.length ? i.sizes : [undefined]).map((s, k): Box[] => [[i.title, KNOWN], [s && s.label !== 'Standard' ? s.label : '', FILL_IN],
    ...columns.map((c): Box => [c.label === READY || (k > 0 && !c.size) ? '' : c.of(i, s), FILL_IN])]))
  const sample: Record<string, string> = { [PRICE]: '1200', [HOW]: FIXED, 'How much work': String(first!.points), 'Show on my page': 'No' }
  return { name: NAMES[1], frozen: top, widths: [30, 18, ...columns.map(c => c.wide ?? 18)], rows: [
    [['One row for one item in one size. For another size write the same name again in the next row, with only the size and the price. Photos and flavours are added in the app.', NOTE]],
    [['', EXAMPLE], ['Empty if there is only one', EXAMPLE], ...columns.map((c): Box => [c.help, EXAMPLE])], heading([ITEM, SIZE, ...columns.map(c => c.label)]),
    ...withRoom([[[`${EXAMPLE_MARK}My first item`, EXAMPLE], ['', EXAMPLE], ...columns.map((c): Box => [sample[c.label] ?? '', EXAMPLE])], ...rows], columns.length + 2)],
  lists: columns.flatMap((c, i) => c.list ? [{ boxes: `${column(i + 2)}${top + 1}:${column(i + 2)}${top + Math.max(ROOM, rows.length + 21)}`, from: c.list }] : []) }
}
const questionSheet = (n: Now): Sheet => ({ name: NAMES[2], frozen: 2, widths: [56, 90], rows: [
  [['Buyers of a shop like yours ask these. Your answer also stands on your page.', NOTE]], heading([ASKED, ANSWER]),
  ...n.answers.filter(q => !isOwn(q)).map((q): Box[] => [[q.question, KNOWN], [q.answer ?? '', FILL_IN]])] })
function ownSheet(n: Now): Sheet {
  const own = n.answers.filter(isOwn), ideas = n.kind.hard.filter(h => !own.some(q => plain(q.question) === plain(h)))
  return { name: NAMES[3], frozen: 3, widths: [50, 40, 40, 80], rows: [
    [['The hard questions that buyers really ask you. This sheet helps the most. Look at your last month of chats, and use your own words.', NOTE]],
    [['We use your answer word for word. Allergies, money back, complaints and discounts always come to you. Without an answer a row is left out.', NOTE]],
    heading([ASKED, ...WAYS, ANSWER]),
    ...withRoom([...own.map((q): Box[] => [q.question, q.ways[0] ?? '', q.ways[1] ?? '', q.answer ?? ''].map(t => [t, FILL_IN])), ...ideas.map((h): Box[] => [[h, FILL_IN], ...empty(3)])], 4)] }
}

// Holds a filled file beside the shop: what would change, and which boxes we cannot read. It changes nothing.
import type { Body } from '../../core/input.ts'
import { AppError } from '../../core/errors.ts'
import { ERROR, type Page } from '../../core/xlsx-read.ts'
import type { Shop } from '../shops/index.ts'
import { sellerOnly } from '../ai/index.ts'
import { lineUpTo, plain, Wrong, wordsUpTo } from './boxes.ts'
import { ANSWER, ASKED, type Column, columnsOf, type Draft, type DraftSize, EXAMPLE_MARK, FROM, HOW, isOwn, ITEM, mark, NAMES, type Now, ownTopic, PRICE, READY, RULES, SIZE, WAYS } from './sheets.ts'

export type Field = { label: string; from: string; to: string }
/** What has to be done for one change. The index file does it, once to try and once for good. */
export type Work = { do: 'rules'; body: Body } | { do: 'item'; id: string | null; body: Body } | { do: 'answer'; topic: string; body: Body }
/** One line of the check page. `code` is how the page names it. */
export type Change = { code: string; sheet: number; row: number; what: string; isNew: boolean; fields: Field[]; work: Work }
export type Problem = { sheet: number; row: number | null; box: string | null; words: string }
type Line = { row: number; get: (label: string) => string | undefined }

export type Found = { changes: Change[]; problems: Problem[]; made: Date | null }
export function compare(pages: Page[], now: Now): Found {
  const reader = new Reader(pages)
  if (!reader.any) throw new AppError('NOT_OUR_FILE')
  const made = reader.madeFor(mark(now.shop.id)), changes = [...rules(reader, now), ...items(reader, now), ...questions(reader, now), ...ownQuestions(reader, now)]
  return { changes, problems: reader.problems.sort((a, b) => a.sheet - b.sheet || (a.row ?? 0) - (b.row ?? 0)), made }
}

class Reader {
  readonly problems: Problem[] = []
  readonly #pages: (Page | undefined)[]
  constructor(pages: Page[]) { this.#pages = NAMES.map((name, i) => pages.find(p => plain(p.name) === plain(name)) ?? pages.find(p => p.name.trim().startsWith(`${i + 1}.`))) }
  get any() { return this.#pages.some(Boolean) }
  no(sheet: number, row: number | null, box: string | null, words: string) { this.problems.push({ sheet, row, box, words }) }
  /** Reads one box. One that cannot be read is told to the seller, and gives nothing. An empty one changes nothing. */
  read<T>(sheet: number, row: number, label: string, text: string | undefined, how: (t: string) => T): T | undefined {
    if (!text) return undefined
    try {
      if (text === ERROR) throw new Wrong('Excel shows a fault in this box. Please type the value.')
      return how(text)
    } catch (err) {
      if (!(err instanceof Wrong)) throw err
      this.no(sheet, row, label, err.message)
      return undefined
    }
  }
  lines(sheet: number) { return [...this.#pages[sheet]?.rows ?? []].sort(([a], [b]) => a - b) }
  /** When the file was made. Refuses the file of another shop. */
  madeFor(shop: string): Date | null {
    for (const [, boxes] of this.lines(0)) {
      const m = /^([0-9a-f]{12}) (20\d\d-\d\d-\d\dT[\d:.]+Z)$/.exec(boxes.B ?? '')
      if (m && m[1] !== shop) throw new AppError('OTHER_SHOPS_FILE')
      if (m) return new Date(m[2]!)
    }
    return null
  }
  /** The boxes under each heading, wherever the seller moved the column. */
  table(sheet: number, known: readonly string[]): Line[] {
    const lines = this.lines(sheet), head = lines.find(([row, boxes]) => row <= 20 && Object.values(boxes).some(t => plain(t) === plain(known[0]!)))
    if (!lines.length) return []
    if (!head) { this.no(sheet, null, null, `We did not find the heading "${known[0]}". Please leave the headings as they were.`); return [] }
    const at = new Map<string, string>()
    for (const [column, words] of Object.entries(head[1])) {
      const label = known.find(k => plain(k) === plain(words))
      if (!label) this.no(sheet, head[0], words.slice(0, 40), 'We do not know this column, so we left it out.')
      else if (!at.has(label)) at.set(label, column)
    }
    return lines.filter(([row]) => row > head[0]).map(([row, boxes]) => ({ row, get: (label: string) => boxes[at.get(label) ?? ''] })).filter(l => known.some(k => l.get(k)))
  }
}

// ── sheet 1 ──
function rules(r: Reader, { shop }: Now): Change[] {
  const found: { key: string; row: number; to: unknown; field: Field }[] = []
  for (const [row, boxes] of r.lines(0)) {
    const rule = RULES.find(x => plain(x.label) === plain(boxes.A ?? '')), to = rule && r.read(0, row, rule.label, boxes.B, rule.read)
    if (!rule || to === undefined) continue
    const from = rule.show(shop[rule.key as keyof Shop]), now = rule.show(to)
    if (from !== now) found.push({ key: rule.key, row, to, field: { label: rule.label, from, to: now } })
  }
  // The two hours belong together. One after the other the shop could close before it opens for a moment, and that is refused.
  const hours = found.filter(f => f.key === 'opens' || f.key === 'closes'), end = (k: 'opens' | 'closes') => hours.find(f => f.key === k)?.to as string ?? shop[k]
  if (hours[0] && end('closes') <= end('opens')) { r.no(0, hours[0].row, 'Closes at', 'Your shop must close later than it opens, on the same day.'); hours.length = 0 }
  return [hours, ...found.filter(f => f.key !== 'opens' && f.key !== 'closes').map(f => [f])].filter(g => g.length).map(g => ({
    code: `r.${g[0]!.key}`, sheet: 0, row: g[0]!.row, what: g.length > 1 ? 'Opening hours' : g[0]!.field.label, isNew: false, fields: g.map(f => f.field),
    work: { do: 'rules', body: Object.fromEntries(g.map(f => [f.key, f.to])) } }))
}

// ── sheet 2: rows with the same name are the sizes of one item ──
function items(r: Reader, now: Now): Change[] {
  const columns = columnsOf(now.kind), groups = new Map<string, { title: string; lines: Line[] }>()
  for (const line of r.table(1, [ITEM, SIZE, ...columns.map(c => c.label)])) {
    const title = line.get(ITEM)?.replace(/\s+/g, ' ')
    if (!title) { r.no(1, line.row, ITEM, 'This row has no name.'); continue }
    if (title.startsWith(EXAMPLE_MARK.trim())) continue
    const group = groups.get(plain(title)) ?? { title, lines: [] }
    group.lines.push(line)
    groups.set(plain(title), group)
  }
  return [...groups.values()].flatMap(g => oneItem(r, now, columns, g.title, g.lines) ?? [])
}
/** An item with one box that cannot be read waits as a whole, so half an item is never saved. */
function oneItem(r: Reader, now: Now, columns: Column[], title: string, lines: Line[]): Change | undefined {
  const row = lines[0]!.row, before = r.problems.length, same = now.items.filter(i => plain(i.title) === plain(title)), item = same[0]
  if (same.length > 1) { r.no(1, row, ITEM, `Two items in your shop are called "${title.slice(0, 40)}". Please give them different names in the app first.`); return }
  if (!item) r.read(1, row, ITEM, title, lineUpTo(80))
  const was: Draft = item ?? { title, details: {}, sizes: [] }, draft: Draft = structuredClone(was)
  const how = lines.map(l => l.get(HOW)).find(Boolean), from = how ? r.read(1, row, HOW, how, columns.find(c => c.label === HOW)!.read) === FROM : Boolean(was.fromPaise && !was.sizes.length)
  if (from && lines.length > 1) r.no(1, lines[1]!.row, SIZE, '"Starts from" has one price, so it needs only one row.')
  if (from) draft.sizes = []
  else delete draft.fromPaise
  const rows = from ? [{ line: lines[0]!, size: undefined }] : sizesOf(r, draft, lines)
  for (const { line, size } of rows) {
    for (const c of columns) {
      // What stands there as we wrote it is not judged again.
      const typed = line.get(c.label), old = was.sizes.find(s => s.id && s.id === size?.id)
      if (!typed || c.label === HOW || (c.size && !size && c.label !== PRICE) || ((old || !c.size || from) && typed === c.of(was, old))) continue
      const first = !c.size && lines.find(l => l.get(c.label))!
      if (first && first !== line) { if (plain(first.get(c.label)!) !== plain(typed)) r.no(1, line.row, c.label, 'Two rows of this item say different things here.'); continue }
      const value = r.read(1, line.row, c.label, typed, c.read)
      if (value !== undefined) c.set(draft, value, size)
    }
    if (!(size ? size.pricePaise : draft.fromPaise) && !line.get(PRICE)) r.no(1, line.row, PRICE, 'Please write the price.')
  }
  if (r.problems.length > before) return
  const fields = differences(columns, was, draft, !item)
  if (!item && !draft.live) fields.push({ label: 'Show on my page', from: '', to: 'No, until you switch it on' })
  // Only a count that was typed goes along. Everything else would undo a sale of this minute.
  const sizes = draft.sizes.map(({ stock, ...s }) => ({ ...s, ...(lines.some(l => l.get(READY)) && was.sizes.find(x => x.id === s.id)?.stock !== stock ? { stock } : {}) }))
  return fields.length ? { code: `i.${row}`, sheet: 1, row, what: item?.title ?? title, isNew: !item, fields, work: { do: 'item', id: item?.id ?? null, body: { ...draft, sizes } } } : undefined
}
/** Finds the size of each row, or adds it. */
function sizesOf(r: Reader, draft: Draft, lines: Line[]): { line: Line; size: DraftSize }[] {
  const seen = new Map<DraftSize, number>(), only = draft.sizes.length === 1 && lines.length === 1 ? draft.sizes[0] : undefined
  return lines.flatMap(line => {
    const given = line.get(SIZE), label = given ? r.read(1, line.row, SIZE, given, lineUpTo(40)) : only?.label ?? 'Standard'
    if (label === undefined) return []
    let size = draft.sizes.find(s => plain(s.label) === plain(label))
    // One size without a name, and now it has one: that is a new name, not a second size.
    if (!size && only?.label === 'Standard') { size = only; only.label = label }
    if (!size) draft.sizes.push(size = { label, pricePaise: 0, points: draft.sizes[0]?.points || 1 })
    if (seen.has(size)) { r.no(1, line.row, SIZE, `This is the same item and size as row ${seen.get(size)}. Which one is right?`); return [] }
    seen.set(size, line.row)
    return [{ line, size }]
  })
}
/** What a new item has by itself, such as "Fixed", is not worth a line. */
const USUAL = new Set(['', 'Fixed', 'No'])
function differences(columns: Column[], was: Draft, now: Draft, isNew: boolean): Field[] {
  const named = (c: Column, s?: DraftSize) => s && now.sizes.length > 1 ? `${c.label}, ${s.label}` : c.label, many = (d: Draft): (DraftSize | undefined)[] => d.sizes.length ? d.sizes : [undefined]
  const fields = columns.flatMap(c => (c.size ? many(now) : [undefined]).map(s => {
    const old = was.sizes.find(x => x.id && x.id === s?.id)
    return { label: named(c, s), from: isNew || (c.size && s && !old) ? '' : c.of(was, old), to: c.of(now, s) }
  }))
  return [...now.sizes.flatMap(s => { const old = was.sizes.find(x => x.id && x.id === s.id); return old && old.label !== s.label ? [{ label: SIZE, from: old.label, to: s.label }] : [] }),
    ...was.sizes.length && !now.sizes.length ? [{ label: 'Fixed prices', from: was.sizes.map(s => `₹${s.pricePaise / 100}`).join(', '), to: '' }] : [], ...fields].filter(f => f.from !== f.to && !(isNew && USUAL.has(f.to)))
}

// ── sheets 3 and 4 ──
function questions(r: Reader, now: Now): Change[] {
  const known = now.answers.filter(q => !isOwn(q)), seen = new Set<string>()
  return r.table(2, [ASKED, ANSWER]).flatMap((line): Change[] => {
    const asked = line.get(ASKED), q = known.find(k => plain(k.question) === plain(asked ?? '')), typed = line.get(ANSWER)
    if (!typed) return []
    if (!q) { r.no(2, line.row, ASKED, 'We do not know this question. Please write your own questions on sheet 4.'); return [] }
    if (seen.has(q.topic)) { r.no(2, line.row, ASKED, 'This question stands here twice. Which answer is right?'); return [] }
    seen.add(q.topic)
    const answer = typed === q.answer ? undefined : r.read(2, line.row, ANSWER, typed, wordsUpTo(1000))
    return answer === undefined ? [] : [{ code: `q.${q.topic}`, sheet: 2, row: line.row, what: q.question, isNew: !q.answer, fields: [{ label: ANSWER, from: q.answer ?? '', to: answer }],
      work: { do: 'answer', topic: q.topic, body: { topic: q.topic, question: q.question, answer } } }]
  })
}
function ownQuestions(r: Reader, now: Now): Change[] {
  const seen = new Map<string, number>()
  return r.table(3, [ASKED, ...WAYS, ANSWER]).flatMap((line): Change[] => {
    const asked = line.get(ASKED), typed = line.get(ANSWER)
    if (!asked && typed) r.no(3, line.row, ASKED, 'This row has no question.')
    if (!asked || !typed) return []
    const start = r.problems.length, topic = ownTopic(asked), was = now.answers.find(q => q.topic === topic)
    if (seen.has(topic)) { r.no(3, line.row, ASKED, `This question also stands in row ${seen.get(topic)}. Which answer is right?`); return [] }
    seen.set(topic, line.row)
    if (now.answers.some(q => !isOwn(q) && plain(q.question) === plain(asked))) { r.no(3, line.row, ASKED, 'This question is on sheet 3. Please answer it there.'); return [] }
    const question = was?.question ?? r.read(3, line.row, ASKED, asked, lineUpTo(200)), answer = typed === was?.answer ? typed : r.read(3, line.row, ANSWER, typed, wordsUpTo(1000))
    const typedWays = WAYS.map(w => r.read(3, line.row, w, line.get(w), lineUpTo(200))), ways = typedWays.map((w, i) => w ?? was?.ways[i]).filter(w => w !== undefined)
    if (r.problems.length > start) return []
    if (sellerOnly(asked)) { r.no(3, line.row, ASKED, 'A question like this always comes to you yourself, so your answer here would never be used. Please leave the row out.'); return [] }
    const fields = [{ label: ANSWER, from: was?.answer ?? '', to: answer! }, { label: 'Other ways to ask it', from: was?.ways.join(' / ') ?? '', to: ways.join(' / ') }].filter(f => f.from !== f.to)
    return fields.length ? [{ code: `o.${topic}`, sheet: 3, row: line.row, what: question!, isNew: !was, fields, work: { do: 'answer', topic, body: { topic, question, answer, ways } } }] : []
  })
}

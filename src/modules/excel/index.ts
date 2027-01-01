// The Excel file of a shop: get it, send it back filled, look at what would change, save, and take the last one back.
// Looking does every change in the database and then undoes it, so a row that would be refused is known before anybody saves.
import { createHash } from 'node:crypto'
import { isDeepStrictEqual } from 'node:util'
import { type Db, inShop, one } from '../../core/db.ts'
import { AppError } from '../../core/errors.ts'
import { type Body, text } from '../../core/input.ts'
import { limit } from '../../core/limits.ts'
import { type Page, readBook } from '../../core/xlsx-read.ts'
import { type Call, type Member, member, type Route, withPhoto } from '../../http/route.ts'
import { deleteItemIn, type Item, itemRows, saveItemIn } from '../items/index.ts'
import { type Shop, saveAnswer, saveSettingsIn } from '../shops/index.ts'
import { type Change, compare, type Work } from './compare.ts'
import { isOwn, makeFile, NAMES, type Now, type Question, readShop } from './sheets.ts'

const MOST_BYTES = 3_000_000, XLSX = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
type Answered = Omit<Question, 'topic'> | null
/** One thing as it was before the file and as the file left it. It goes back only while it still is as the file left it. */
type Undo = { do: 'rules'; before: Body; after: Body } | { do: 'item'; id: string; before: Item | null; after: Item } | { do: 'answer'; topic: string; before: Answered; after: Answered }

const answerOf = async (db: Db, topic: string): Promise<Answered> => (await one<Omit<Question, 'topic'>>(db, 'select question, answer, ways from store_answers where topic = $1', [topic])) ?? null
const itemOf = async (db: Db, id: string): Promise<Item | undefined> => (await itemRows(db, { hidden: true, ids: [id] }))[0]

async function carryOut(db: Db, me: Member, work: Work, now: Now): Promise<Undo> {
  if (work.do === 'rules') {
    await saveSettingsIn(db, me, work.body)
    return { do: 'rules', before: Object.fromEntries(Object.keys(work.body).map(k => [k, now.shop[k as keyof Shop]])), after: work.body }
  }
  if (work.do === 'item') {
    const after = await saveItemIn(db, work.id, work.body)
    return { do: 'item', id: after.id, before: now.items.find(i => i.id === work.id) ?? null, after }
  }
  const before = await answerOf(db, work.topic)
  await saveAnswer(db, work.body)
  return { do: 'answer', topic: work.topic, before, after: await answerOf(db, work.topic) }
}

class OnlyLooking extends Error {}
/** A row that the shop's own rules refuse is told to the seller. Anything else is a fault of ours and stops everything. */
async function tryOne<T>(db: Db, work: () => Promise<T>): Promise<T | AppError> {
  await db.query('savepoint one')
  try {
    const done = await work()
    await db.query('release savepoint one')
    return done
  } catch (err) {
    if (!(err instanceof AppError)) throw err
    await db.query('rollback to savepoint one')
    return err
  }
}

/** Without `save` it shows what would happen and leaves the shop as it was. */
async function run(me: Member, pages: Page[], save?: { seen: string; skip: Set<string> }) {
  let result: unknown
  await inShop(me.storeId, async db => {
    const now = await readShop(db, true), { changes, problems, made } = compare(pages, now)
    // What the seller saw has to be what is saved. A price that changed in the app meanwhile gives another number here.
    const seen = createHash('sha256').update(JSON.stringify(changes)).digest('hex').slice(0, 32)
    if (save && save.seen !== seen) throw new AppError('CHECK_AGAIN')
    const undo: Undo[] = [], good: Change[] = [], refused: string[] = []
    for (const c of changes) {
      if (save?.skip.has(c.code)) continue
      const done = await tryOne(db, () => carryOut(db, me, c.work, now))
      if (!(done instanceof AppError)) { undo.push(done); good.push(c); continue }
      refused.push(c.code)
      problems.push({ sheet: c.sheet, row: c.row, box: c.what, words: done.words })
    }
    const shown = ({ work: _, sheet, ...c }: Change) => ({ ...c, sheet: NAMES[sheet] })
    result = save ? { saved: undo.length } : { seen, made, refused, changes: good.map(shown), problems: problems.map(p => ({ ...p, sheet: NAMES[p.sheet] })) }
    if (!save) throw new OnlyLooking()
    if (!undo.length) return
    await db.query(`insert into excel_undo (store_id, person, rows) values (current_shop(), $1, $2)
      on conflict (store_id) do update set at = now(), person = excluded.person, rows = excluded.rows`, [me.userId, JSON.stringify(undo)])
    await db.query(`insert into audit_log (store_id, who, action, data) values (current_shop(), $1, 'excel.saved', jsonb_build_object('rows', $2::int))`, [me.userId, undo.length])
  }).catch(err => { if (!(err instanceof OnlyLooking)) throw err })
  return result
}
async function sent(c: Call & { me: Member }): Promise<Page[]> {
  await limit(`excel:${c.me.storeId}`, 40, 60)
  if (c.raw.length > MOST_BYTES) throw new AppError('TOO_BIG')
  return readBook(c.raw)
}
const saveFile = async (c: Call & { me: Member }) =>
  run(c.me, await sent(c), { seen: text(c.query.get('seen'), 'seen', 40), skip: new Set((c.query.get('skip') ?? '').split(',').slice(0, 1000)) })

// ── taking the last file back ──
/** The number of ready boxes is left out: a sale is not "the seller changed it". */
const bare = (v: unknown) => JSON.parse(JSON.stringify(v ?? null, (k, x) => k === 'stock' ? undefined : x)) as unknown, same = (a: unknown, b: unknown) => isDeepStrictEqual(bare(a), bare(b))

/** False when the seller changed this after the file. Then it stays as they left it. */
async function putBack(db: Db, me: Member, u: Undo, now: Now): Promise<boolean> {
  if (u.do === 'rules') {
    if (Object.entries(u.after).some(([k, v]) => !same(now.shop[k as keyof Shop], v))) return false
    await saveSettingsIn(db, me, u.before)
    return true
  }
  if (u.do === 'answer') {
    if (!same(await answerOf(db, u.topic), u.after)) return false
    await saveAnswer(db, { topic: u.topic, ...(u.before ?? { question: u.after!.question, answer: null, ways: [] }) })
    return true
  }
  const item = await itemOf(db, u.id)
  if (!item || !same(item, u.after)) return false
  if (!u.before) { await deleteItemIn(db, u.id); return true }
  await saveItemIn(db, u.id, { ...u.before, sizes: u.before.sizes.map(({ id, stock, ...s }) => {
    const here = item.sizes.find(x => x.id === id), then = u.after.sizes.find(x => x.id === id)
    // The old count goes back only when nothing was sold or added since.
    return { ...s, ...(here ? { id } : {}), ...(!here || here.stock === then?.stock ? { stock } : {}) }
  }) })
  return true
}
const takeBack = (me: Member) => inShop(me.storeId, async db => {
  const now = await readShop(db, true), last = await one<{ rows: Undo[] }>(db, 'delete from excel_undo returning rows')
  if (!last) throw new AppError('NOTHING_TO_UNDO')
  let left = 0
  for (const u of last.rows.toReversed()) if (await tryOne(db, () => putBack(db, me, u, now)) !== true) left++
  return { back: last.rows.length - left, left }
})

const home = (me: Member) => inShop(me.storeId, async db => {
  const n = await readShop(db)
  return { items: n.items.length, answered: n.answers.filter(q => q.answer && !isOwn(q)).length, own: n.answers.filter(isOwn).length,
    last: await one(db, 'select at, jsonb_array_length(rows) "rows" from excel_undo') ?? null }
}, true)

export const routes: Route[] = [
  member('edit_shop', 'GET', '/excel', c => home(c.me)),
  member('edit_shop', 'GET', '/excel/file', async c => ({ ...await inShop(c.me.storeId, makeFile, true), type: XLSX })),
  withPhoto(member('edit_shop', 'POST', '/excel/look', async c => run(c.me, await sent(c)))),
  withPhoto(member('edit_shop', 'POST', '/excel/save', saveFile)),
  member('edit_shop', 'POST', '/excel/undo', c => takeBack(c.me)),
]

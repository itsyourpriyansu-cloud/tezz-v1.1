// Changing what the shop sells: price, number on the shelf, shown or hidden, and a new item. Always through the same function as the item page.
import { type Db, one } from '../../core/db.ts'
import type { Member } from '../../http/route.ts'
import { rupees } from '../ai/index.ts'
import { deleteItemIn, type Item, itemRows, saveItemIn, setStock } from '../items/index.ts'
import { PRICE, STOCK } from './command.ts'
import { type Ask, findItem, findSize, isReply, type Job, need, type Reply } from './find.ts'
import { newItem } from './setting.ts'
import { change, numbers } from './values.ts'

const LARGE = 0.4
const link = (i: Item, words = 'Open the item') => ({ to: `/items/${i.id}`, words })
const name = (i: Item, size: { label: string }) => i.sizes.length > 1 ? `${i.title}, ${size.label}` : i.title
const fresh = async (db: Db, id: string): Promise<Item | undefined> => {
  await one(db, 'select from offerings where id = $1 for update', [id])
  return (await itemRows(db, { hidden: true, ids: [id] }))[0]
}
/** Everything stays as it is, without the numbers on the shelf: a box that is sold meanwhile must not come back. */
const save = (db: Db, i: Item, edit: Partial<Record<keyof Item, unknown>>) => saveItemIn(db, i.id, { ...i, sizes: i.sizes.map(({ stock: _, ...s }) => s), ...edit })
/** "Set brownies to 350" says neither price nor shelf. It is asked, unless only one of them makes sense. */
function unclear(ask: Ask, stock: number | null, paise: number): boolean {
  if (stock === null || PRICE.test(ask.plain) || STOCK.test(ask.plain) || ask.pick.mean) return false
  const to = numbers(ask.plain).at(-1) ?? 0, price = paise / 100
  return !(to > price * 0.4 && to < price * 2.5 && to > 3 * Math.max(stock, 10))
}
const which = (i: Item, size: string, to: string): Reply => need(`Is ${to} the price of ${i.title}, or how many you have?`, [{ label: 'The price', pick: { item: i.id, size, mean: 'price' } }, { label: 'How many I have', pick: { item: i.id, size, mean: 'stock' } }], { item: i.id, size })

const price: Job = {
  right: 'edit_shop',
  async plan(db, ask) {
    const i = await findItem(db, ask)
    if (isReply(i)) return i
    if (!i.sizes.length && !i.fromPaise) return { text: `${i.title} has no price yet. Please give it one on its page.`, link: link(i), pick: { item: i.id } }
    const s = i.sizes.length ? findSize(ask, i) : null
    if (s && isReply(s)) return s
    const was = (s ? s.pricePaise : i.fromPaise!), pick = { item: i.id, ...(s ? { size: s.id } : {}) }, to = change(ask.plain, was / 100)
    if (to === undefined) return need(`What should the price of ${s ? name(i, s) : i.title} be? It is ${rupees(was)} now.`, undefined, pick, ' to ')
    if (s && unclear(ask, s.stock, was)) return which(i, s.id, String(numbers(ask.plain).at(-1)))
    const paise = Math.round(to) * 100
    if (paise < 100 || paise > 500_000_000) return need('That price is not possible. What should it be?', undefined, pick, ' to ')
    if (paise === was) return { text: `${s ? name(i, s) : i.title} costs ${rupees(was)} already.`, pick }
    const share = Math.abs(paise - was) / was, large = share >= LARGE
    return { summary: `Price of ${s ? name(i, s) : i.title}`, show: [`${s ? '' : 'From '}${rupees(was)}`, `${s ? '' : 'From '}${rupees(paise)}`], input: { item: i.id, size: s?.id ?? null, paise }, pick,
      note: 'Orders that are booked keep their price.', ...(large ? { look: true as const, warning: share >= 2 ? `This is ${Math.round(paise / was)} times as much as now. Is it right?` : `This is ${Math.round(share * 100)}% ${paise > was ? 'more' : 'less'} than now. Is it right?` } : {}) }
  },
  async now(db, { item, size }) { const i = await fresh(db, item); return i ? size ? i.sizes.find(s => s.id === size)?.pricePaise ?? null : i.fromPaise : null },
  put: (db, _, { item, size, paise }) => setPrice(db, item, size, paise),
  back: (db, _, { item, size }, was) => setPrice(db, item, size, was),
}
async function setPrice(db: Db, item: string, size: string | null, paise: number) {
  const i = (await fresh(db, item))!
  await save(db, i, size ? { sizes: i.sizes.map(({ stock: _, ...s }) => s.id === size ? { ...s, pricePaise: paise } : s) } : { fromPaise: paise })
}

const stock: Job = {
  right: 'move_orders',                                      // a helper counts the boxes too
  async plan(db, ask) {
    const i = await findItem(db, ask)
    if (isReply(i)) return i
    const counted = i.sizes.filter(s => s.stock !== null), pick = { item: i.id }
    if (!counted.length) return { text: `${i.title} is made for each order, so there is no number to change. You can hide it, or count it on its page.`, link: link(i), pick }
    const s = findSize(ask, { ...i, sizes: counted })
    if (isReply(s)) return s
    const gone = /\b(?:sold out|ran out|out of|khatam|finished)\b/i.test(ask.plain), to = gone ? 0 : change(ask.plain, s.stock, true), more = { ...pick, size: s.id },
      says = ask.plain.replace(/\b(?:left|remaining)\b/gi, '')
    if (to === undefined || to !== Math.round(to) || to > 100_000) return need(`How many ${name(i, s)} do you have now? I count ${s.stock}.`, undefined, more, ' to ')
    if (!gone && unclear(ask, s.stock, s.pricePaise)) return which(i, s.id, String(numbers(ask.plain).at(-1)))
    const left = Math.max(0, to), add = left - s.stock!
    if (!add) return { text: `${name(i, s)} is at ${left} already.`, pick: more }
    return { summary: `${name(i, s)} on the shelf`, show: [String(s.stock), String(left)], input: { size: s.id, item: i.id, add }, pick: more, note: left ? undefined : 'Buyers see "sold out".',
      ...(says && s.stock! >= 5 && left > s.stock! * 5 ? { look: true as const, warning: 'That is many more than now. Is it right?' } : {}) }
  },
  async now(db, { item, size }) { return (await fresh(db, item))?.sizes.find(s => s.id === size)?.stock ?? null },
  put: (_, me, { size, add }) => setStock(me, size, { add }),
  back: (_, me, { size, add }) => setStock(me, size, { add: -add }),
}

const live = (to: boolean): Job => ({
  right: 'edit_shop',
  async plan(db, ask) {
    const i = await findItem(db, ask)
    if (isReply(i)) return i
    const pick = { item: i.id }
    if (i.live === to) return { text: `${i.title} is ${to ? 'on your page' : 'hidden'} already.`, pick }
    return { summary: `${to ? 'Show' : 'Hide'} ${i.title}`, show: to ? ['Hidden', 'On your page'] : ['On your page', 'Hidden'], input: { item: i.id }, pick, note: to ? 'Buyers can order it.' : 'Nothing is deleted, and booked orders stay.' }
  },
  async now(db, { item }) { return (await fresh(db, item))?.live ?? null },
  put: async (db, _, { item }) => { await save(db, (await fresh(db, item))!, { live: to }) },
  back: async (db, _, { item }) => { await save(db, (await fresh(db, item))!, { live: !to }) },
})

const add: Job = {
  right: 'edit_shop',
  async plan(db, ask) {
    // The title in the seller's own words. Only when they say it all in another language, the English one helps.
    const own = newItem(ask.raw), english = newItem(ask.plain), title = own.title ?? english.title, rupee = own.price ?? english.price
    if (!title) return need('What is the new item called, and what does it cost? For example: add rose cake for 800')
    if (!rupee || rupee < 1 || rupee > 5_000_000) return need(`What does ${title} cost?`, undefined, undefined, ' for ')
    const same = (await itemRows(db, { hidden: true })).find(i => i.title.toLowerCase() === title.toLowerCase())
    if (same) return { text: `You have ${same.title} already.`, link: link(same), pick: { item: same.id } }
    return { summary: `New item: ${title}`, show: ['', `${title}, ${rupees(Math.round(rupee) * 100)}`], input: { title, paise: Math.round(rupee) * 100 }, note: 'It stays hidden until you add a photo and show it.' }
  },
  async now(db, { title, paise }, made) { const i = made && await fresh(db, made.item); return i ? [i.title, i.live, i.sizes.map((s: { pricePaise: number }) => s.pricePaise), paise]
    : [title, paise] },
  put: async (db: Db, _: Member, { title, paise }) => ({ item: (await saveItemIn(db, null, { title, live: false, sizes: [{ label: 'Standard', pricePaise: paise }] })).id }),
  back: (db, _, __, ___, made) => deleteItemIn(db, made.item),
}
export const itemJobs: Record<string, Job> = { set_price: price, set_stock: stock, hide_item: live(false), show_item: live(true), add_item: add }

// The Excel file: made, filled, looked at, saved and taken back, through the real server. Then broken files.
import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import { after, before, test } from 'node:test'
import { deflateRawSync } from 'node:zlib'
import { type Page, readBook } from '../src/core/xlsx-read.ts'
import { type Box, workbook } from '../src/core/xlsx-write.ts'
import { KINDS } from '../src/rules/kinds.ts'
import { type App, startApp } from './app.ts'
import { BUYER, HELPER, openShop, order, OTHER, OWNER, type Shop } from './world.ts'

let app: App, cakes: Shop, gifts: Shop
before(async () => {
  app = await startApp('thezeroapp_excel')
  cakes = await openShop(app, OWNER, 'crumbstudio', 'bakery')
  gifts = await openShop(app, OTHER, 'giftcorner', 'gifts')
})
after(() => app.stop())

const file = async (s: Shop) => (await s.seller.ask('GET', `${s.at}/excel/file`)).raw
type Rows = Record<string, string>[]
/** Writes into a real file the way a seller would: a row that is there is filled, and a new one goes under the last. */
function fill(bytes: Buffer, { rules = {}, items = [], asked = [], own = [] }: { rules?: Record<string, string>; items?: Rows; asked?: Rows; own?: Rows }): Buffer {
  const book = readBook(bytes), put = (page: Page, rows: Rows, name: string[]) => {
    const [top, head] = [...page.rows].find(([, b]) => Object.values(b).includes(name[0]!))!, at = (label: string) => { const k = Object.entries(head).find(([, t]) => t === label)?.[0]; assert.ok(k, `no column ${label}`); return k }
    for (const row of rows) {
      const there = [...page.rows].find(([r, b]) => r > top && name.every(n => (b[at(n)] ?? '') === (n === 'Size' && row.named ? '' : row[n] ?? '')) && !row.again)?.[0] ?? Math.max(...page.rows.keys()) + 1
      page.rows.set(there, { ...page.rows.get(there), ...Object.fromEntries(Object.entries(row).filter(([k]) => k !== 'again' && k !== 'named').map(([k, v]) => [at(k), v])) })
    }
  }
  for (const [label, v] of Object.entries(rules)) [...book[0]!.rows.values()].find(b => b.A === label)!.B = v
  put(book[1]!, items, ['Name', 'Size'])
  put(book[2]!, asked, ['The question'])
  put(book[3]!, own, ['The question'])
  return write(book)
}
const write = (book: Page[]) => workbook(book.map(p => ({ name: p.name, widths: Array(30).fill(20), rows: Array.from({ length: Math.max(...p.rows.keys()) }, (_, r) => {
  const line: Box[] = []
  for (const [k, t] of Object.entries(p.rows.get(r + 1) ?? {})) line[[...k].reduce((n, l) => n * 26 + l.charCodeAt(0) - 64, 0) - 1] = [t]
  return Array.from(line, b => b ?? null)
}) })))
const look = (s: Shop, f: Buffer) => s.seller.post(`${s.at}/excel/look`, f)
const save = async (s: Shop, f: Buffer, skip: string[] = []) => { const l = await look(s, f); return s.seller.post(`${s.at}/excel/save?seen=${l.seen}&skip=${[...skip, ...l.refused].join(',')}`, f) }
const items = (s: Shop): Promise<any[]> => s.seller.get(`${s.at}/items`)
const itemOf = async (s: Shop, title: string) => (await items(s)).find(i => i.title === title)
const refused = async (s: Shop, f: Buffer) => (await s.seller.ask('POST', `${s.at}/excel/look`, f)).data.error

test('the file that was just made changes nothing, in both kinds of shop, and belongs to one shop', async () => {
  for (const s of [cakes, gifts]) {
    const f = await file(s), l = await look(s, f)
    assert.deepEqual([l.changes, l.problems], [[], []], s.handle)
    assert.ok(f.length < 400_000, `${f.length} bytes`)
  }
  assert.equal(await refused(gifts, await file(cakes)), 'OTHER_SHOPS_FILE')
  await cakes.seller.post(`${cakes.at}/helpers`, { phone: HELPER, name: 'Dev' })
  const helper = await app.visitor('seller').signIn(HELPER)
  assert.equal(await helper.no('GET', `${cakes.at}/excel/file`), 'OWNER_ONLY')
})

test('new items, sizes, hours and answers are shown first, then saved together, and can go back', async () => {
  const before = await items(cakes), f = fill(await file(cakes), {
    rules: { 'Opens at': '9.30 am', 'Closes at': '20:00', 'Closed every': 'Sunday & Monday', 'Paid first, in percent': '40%' },
    items: [
      { Name: 'Plum cake', 'Price in ₹': '₹1,250', 'What is in it': 'with egg', 'Contains, the complete list': 'Milk, nuts and egg', 'Show on my page': 'Yes', 'For how many people': '8 people', 'How much work': '4' },
      { Name: 'Tea cake', Size: 'Small', 'Price in ₹': '500' }, { Name: 'tea  cake', Size: 'Large', 'Price in ₹': '900' }, { Name: 'Party table', 'Price in ₹': '20,000', 'The price is': 'Starts from' },
      { Name: 'Cookies', 'Price in ₹': '250', 'Ready boxes now': '12' }, { Name: 'Chocolate cake', Size: '1 kg', 'Price in ₹': '1300' },
    ],
    asked: [{ 'The question': 'Can I taste it first?', 'Your answer': 'Yes, on Saturdays at the shop.' }],
    own: [{ 'The question': 'Can it travel 3 hours in a car?', 'Another way they ask it': 'gaadi mein 3 ghante chalega?', 'Your answer': 'Yes, in a cool box. We pack it for you.' }],
  })
  const l = await look(cakes, f)
  assert.deepEqual(l.problems, [])
  assert.deepEqual(await items(cakes), before, 'looking saves nothing')
  assert.deepEqual(l.changes.find((c: any) => c.what === 'Chocolate cake').fields, [{ label: 'Price in ₹, 1 kg', from: '1200', to: '1300' }])
  assert.deepEqual(await save(cakes, f), { saved: 10 })

  const now = await items(cakes), by = (t: string) => now.find(i => i.title === t), old = by('Chocolate cake')
  assert.deepEqual([by('Plum cake').live, by('Plum cake').foodMark, by('Plum cake').allergens, by('Plum cake').details, by('Plum cake').sizes[0].pricePaise, by('Plum cake').sizes[0].points],
    [true, 'egg', ['milk', 'egg', 'nuts'], { serves: '8 people' }, 125_000, 4])
  assert.deepEqual(by('Tea cake').sizes.map((s: any) => [s.label, s.pricePaise]), [['Small', 50_000], ['Large', 90_000]])
  assert.deepEqual([by('Tea cake').live, by('Party table').fromPaise, by('Party table').sizes, by('Cookies').sizes[0].stock, by('Cookies').sizes[0].points], [false, 2_000_000, [], 12, 0])
  // Everything the file does not speak about is as it was: the choice of egg, the words, the ready boxes.
  const { sizes, ...rest } = old, { sizes: wasSizes, ...was } = before[0]
  assert.deepEqual(rest, was)
  assert.deepEqual(sizes, [{ ...wasSizes[0], pricePaise: 130_000 }, wasSizes[1]])
  const set = await cakes.seller.get(`${cakes.at}/settings`)
  assert.deepEqual([set.opens, set.closes, set.closedWeekdays, set.advancePercent], ['09:30', '20:00', [0, 1], 40])
  assert.deepEqual((await look(cakes, await file(cakes))).changes, [], 'what was saved reads back the same')

  // The shop's own question answers a buyer, in both ways of asking, and stays off the public page.
  for (const text of ['Can it travel 3 hours in a car?', 'gaadi mein 3 ghante chalega?']) {
    await app.visitor('buyer').post('/api/shop/crumbstudio/chat', { name: 'Tara Iyer', phone: `+9197${String(Date.now()).slice(-8)}`, text, key: randomUUID() })
    const { id } = (await cakes.seller.get(`${cakes.at}/chats`)).find((c: any) => c.last === text)
    assert.equal((await cakes.seller.get(`${cakes.at}/chats/${id}/reply`)).words, 'Yes, in a cool box. We pack it for you.')
  }
  const { answers } = await app.visitor('buyer').get('/api/shop/crumbstudio')
  assert.ok(answers.some((a: any) => a.question === 'Can I taste it first?') && !answers.some((a: any) => a.question.startsWith('Can it travel')))

  // Taken back, but not what the seller changed since, and a sale of a ready box is not such a change.
  const tea = by('Tea cake')
  await cakes.seller.put(`${cakes.at}/items/${tea.id}`, { ...tea, title: 'Tea cake with lemon' })
  await cakes.seller.put(`${cakes.at}/sizes/${by('Cookies').sizes[0].id}/stock`, { add: -1 })
  await cakes.seller.put(`${cakes.at}/sizes/${old.sizes[1].id}/stock`, { add: -1 })
  assert.deepEqual(await cakes.seller.post(`${cakes.at}/excel/undo`), { back: 9, left: 1 })
  const then = await items(cakes)
  assert.deepEqual(then.map(i => i.title).sort(), ['Chocolate cake', 'Tea cake with lemon'])
  assert.deepEqual([then[0].sizes[0].pricePaise, then[0].sizes[1].stock], [120_000, before[0].sizes[1].stock - 1])
  const back = await cakes.seller.get(`${cakes.at}/settings`)
  assert.deepEqual([back.opens, back.closedWeekdays, back.advancePercent, back.answers.some((a: any) => a.topic.startsWith('own_'))], ['10:00', [], 50, false])
  assert.equal(await cakes.seller.no('POST', `${cakes.at}/excel/undo`), 'NOTHING_TO_UNDO')
})

test('every mistake is named with its row, and only the good rows are saved', async () => {
  const f = fill(await file(cakes), { rules: { 'Paid first, in percent': '10', 'Opens at': 'morning' }, items: [
    { Name: 'Good cake', 'Price in ₹': '1200' }, { Name: 'Bad price', 'Price in ₹': '1.5k' }, { Name: 'About price', 'Price in ₹': 'about 900' }, { Name: 'Paise', 'Price in ₹': '99.50' }, { Name: 'No price', 'About it': 'Nice' },
    { Name: 'Twice', 'Price in ₹': '100' }, { Name: 'twice ', 'Price in ₹': '200', again: 'yes' }, { Name: 'Dairy', 'Price in ₹': '100', 'Contains, the complete list': 'dairy' }, { Name: 'No mark', 'Price in ₹': '100', 'Show on my page': 'Yes' }],
    asked: [{ 'The question': 'Can I taste it first?', 'Your answer': 'Call 98765 43210' }, { 'The question': 'Is this one of ours?', 'Your answer': 'No' }],
    own: [{ 'The question': 'Is it safe with a nut allergy?', 'Your answer': 'Yes' }, { 'The question': 'Can I taste it first? ', 'Your answer': 'Yes' }, { 'The question': 'Do you make tall ones?', 'Your answer': 'Yes, up to five tiers.' }] })
  const l = await look(cakes, f), said = l.problems.map((p: any) => `${p.sheet[0]} ${p.box}: ${p.words}`).join('\n')
  assert.ok(l.problems.every((p: any) => p.row > 0))
  for (const words of ['from 25 to 100', 'a time like', '"1.5k" is not a clear price', '"about 900" is not', '"99.50" is not', 'Please write the price', 'same item and size as row', 'We know these words here', 'made with egg',
    'leave out the phone number', 'We do not know this question', 'always comes to you yourself', 'This question is on sheet 3']) assert.ok(said.includes(words), `${words}\n${said}`)
  assert.equal(l.problems.length, 13, said)
  assert.deepEqual(l.changes.map((c: any) => c.what), ['Good cake', 'Do you make tall ones?'])
  assert.equal((await save(cakes, f, [l.changes[1].code])).saved, 1)
  assert.ok(await itemOf(cakes, 'Good cake'))
  assert.equal(await itemOf(cakes, 'No mark'), undefined)
})

test('a change in the app after the look asks for another look, and an old order keeps its price', async () => {
  const cake = await itemOf(cakes, 'Chocolate cake'), f = fill(await file(cakes), { items: [{ Name: 'Chocolate cake', Size: '1 kg', 'Price in ₹': '1500' }, { Name: 'Good cake', Size: 'Half kg', 'Price in ₹': '1200', named: 'now' }] }), l = await look(cakes, f)
  const at = await order(app.visitor('buyer'), cakes, { phone: BUYER })
  await cakes.seller.put(`${cakes.at}/items/${cake.id}`, { ...cake, sizes: cake.sizes.map(({ stock: _, ...s }: any) => ({ ...s, pricePaise: s.pricePaise + 1_000 })) })
  assert.equal((await cakes.seller.ask('POST', `${cakes.at}/excel/save?seen=${l.seen}&skip=`, f)).data.error, 'CHECK_AGAIN')
  const price = (await app.visitor('buyer').get(at)).money.total
  await save(cakes, f)
  assert.equal((await itemOf(cakes, 'Chocolate cake')).sizes[0].pricePaise, 150_000)
  assert.deepEqual((await itemOf(cakes, 'Good cake')).sizes.map((s: any) => s.label), ['Half kg'], 'a size without a name gets one, and is not doubled')
  assert.equal((await app.visitor('buyer').get(at)).money.total, price)
  // From fixed sizes to "starts from" and back again.
  await save(cakes, fill(await file(cakes), { items: [{ Name: 'Good cake', Size: 'Half kg', 'The price is': 'Starts from', 'Price in ₹': '3000' }] }))
  assert.deepEqual([(await itemOf(cakes, 'Good cake')).fromPaise, (await itemOf(cakes, 'Good cake')).sizes.length], [300_000, 0])
  await cakes.seller.post(`${cakes.at}/excel/undo`)
  assert.deepEqual((await itemOf(cakes, 'Good cake')).sizes.map((s: any) => [s.label, s.pricePaise]), [['Half kg', 120_000]])
})

test('a broken or nasty file is refused in plain words, and quickly', async () => {
  const good = await file(cakes)
  assert.equal(await refused(cakes, Buffer.from('hello')), 'NOT_EXCEL')
  assert.equal(await refused(cakes, Buffer.from('PK nothing here')), 'NOT_EXCEL')
  assert.equal(await refused(cakes, Buffer.from('d0cf11e0a1b11ae1', 'hex')), 'FILE_LOCKED')
  assert.equal(await refused(cakes, workbook([{ name: 'Prices', widths: [10], rows: [[['Cake']]] }])), 'NOT_OUR_FILE')
  assert.equal(await refused(cakes, Buffer.alloc(3_000_001)), 'TOO_BIG')
  for (let cut = 100; cut < good.length; cut += Math.floor(good.length / 12)) assert.equal(await refused(cakes, good.subarray(0, cut)), 'NOT_EXCEL')
  for (let i = good.length - 700; i < good.length; i += 7) { const bad = Buffer.from(good); bad[i] = bad[i]! ^ 0xff; const { status } = await cakes.seller.ask('POST', `${cakes.at}/excel/look`, bad); assert.ok(status < 500, `${i}: ${status}`) }
  // A few kilobytes that unpack to 200 MB.
  const big = deflateRawSync(Buffer.alloc(200_000_000, 32)), name = 'xl/workbook.xml', local = Buffer.alloc(30), entry = Buffer.alloc(46), end = Buffer.alloc(22)
  local.write('PK\x03\x04', 'latin1'); local.writeUInt16LE(8, 8); local.writeUInt16LE(name.length, 26)
  entry.write('PK\x01\x02', 'latin1'); entry.writeUInt16LE(8, 10); entry.writeUInt32LE(big.length, 20); entry.writeUInt16LE(name.length, 28)
  end.write('PK\x05\x06', 'latin1'); end.writeUInt16LE(1, 10); end.writeUInt32LE(30 + name.length + big.length, 16)
  const began = Date.now()
  assert.equal(await refused(cakes, Buffer.concat([local, Buffer.from(name), big, entry, Buffer.from(name), end])), 'TOO_BIG')
  assert.ok(Date.now() - began < 2_000)
})

test('200 items go through in a few seconds', async () => {
  const have = (await items(gifts)).length, f = fill(await file(gifts), { items: Array.from({ length: 201 - have }, (_, i) => ({ Name: `Gift ${i}`, 'Price in ₹': String(100 + i), 'Courier in ₹': '80' })) }), began = Date.now()
  const l = await look(gifts, f)
  assert.deepEqual(l.problems.map((p: any) => p.words), ['A shop can have 200 items.'])
  assert.equal((await save(gifts, f)).saved, 200 - have)
  assert.ok(Date.now() - began < 12_000, `${Date.now() - began} ms`)
  console.log(`# 200 items: ${Date.now() - began} ms for two looks and one save`)
})

test('the ideas for hard questions are ones the AI may use', async () => {
  const { sellerOnly } = await import('../src/modules/ai/index.ts')
  for (const k of Object.values(KINDS)) for (const q of k.hard) assert.ok(!sellerOnly(q), q)
})

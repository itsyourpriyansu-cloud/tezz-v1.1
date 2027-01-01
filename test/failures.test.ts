// What a person sees and what is kept when something around the app breaks: the database, the disk, the bank, Meta, a sign-in, and two people at once.
import assert from 'node:assert/strict'
import { mkdtempSync, renameSync, rmSync, writeFileSync } from 'node:fs'
import { connect, createServer, type Server, type Socket } from 'node:net'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { after, before, test } from 'node:test'
import { type App, startApp } from './app.ts'
import { bag, idOf, openShop, order, OWNER, paid, type Shop, soon } from './world.ts'

/** Stands between the app and the database, and can be cut. */
const line = { server: undefined as Server | undefined, open: new Set<Socket>(), from: 0, to: 0,
  join: () => new Promise<void>(done => {
    line.server = createServer(a => {
      const b = connect(line.to, '127.0.0.1')
      for (const [x, y] of [[a, b], [b, a]] as const) { line.open.add(x); x.on('error', () => {}).on('close', () => { line.open.delete(x); y.destroy() }); x.pipe(y) }
    }).listen(line.from, '127.0.0.1', () => { line.from = (line.server!.address() as { port: number }).port; done() })
  }),
  cut() { line.server!.close(); for (const s of line.open) s.destroy() } }

const folder = mkdtempSync(join(tmpdir(), 'zero-photos-')), photos = join(folder, 'photos')
let app: App, shop: Shop
before(async () => {
  process.env.PHOTO_FOLDER = photos
  app = await startApp('thezeroapp_test_failures', 0, false, async url => { const at = new URL(url); line.to = Number(at.port); await line.join(); at.port = String(line.from); return at.href })
  shop = await openShop(app, OWNER, 'crumbstudio', 'bakery')
})
after(async () => { await app.stop(); line.cut(); rmSync(folder, { recursive: true, force: true }) })
const ORDERS = '/api/shop/crumbstudio/orders', count = async (what: string) => (await app.owner(`select count(*)::int n from ${what}`))[0]!.n as number
const wait = (ms: number) => new Promise(r => setTimeout(r, ms)), browser = { accept: 'text/html,*/*' }
let n = 0
const phone = () => `+9198000700${String(++n).padStart(2, '0')}`
const back = async () => { await line.join(); for (let i = 0; i < 40 && (await app.visitor('buyer').ask('GET', '/health')).status !== 200; i++) await wait(100) }

test('the database is gone and comes back: a page with words, no order lost, none made twice', async () => {
  const b = app.visitor('buyer'), mine = bag(shop, { phone: phone(), day: soon(20) }), before = await count('orders')
  line.cut()
  const no = await b.ask('POST', ORDERS, mine)
  assert.deepEqual([no.status, no.data.error, no.headers['retry-after']], [503, 'NO_DATABASE', '5'])
  assert.ok(!/nothing was saved/i.test(no.data.words), 'nobody can know that at this moment')
  const page = await b.ask('GET', '/crumbstudio', undefined, browser)
  assert.deepEqual([page.status, /main\.js/.test(page.data), /id="first"/.test(page.data)], [503, true, false])      // our page, which asks again by itself
  const strange = await app.visitor('buyer', 'cakes.example.in').ask('GET', '/', undefined, browser)
  assert.deepEqual([strange.status, strange.headers['content-type'], /does not work for a moment/.test(strange.data)], [503, 'text/html; charset=utf-8', true])
  assert.equal((await b.ask('GET', '/health')).status, 503)
  await app.work().then(() => assert.fail('the worker needs the database'), () => {})      // its next round begins as if nothing had been
  await back()
  const links = [await b.post(ORDERS, mine), await b.post(ORDERS, mine)]
  assert.equal(await count('orders'), before + 1)
  assert.equal(new Set(await Promise.all(links.map(l => idOf(app, new URL(l.link).pathname)))).size, 1)
  await app.work()
})

test('cut in the middle of many orders: the same taps again, and each is there exactly once', async () => {
  const before = await count('orders'), all = Array.from({ length: 9 }, (_, i) => bag(shop, { phone: phone(), day: soon(30 + i * 2) }))
  const first = all.map(x => app.visitor('buyer').ask('POST', ORDERS, x))
  await wait(40)
  line.cut()
  for (const r of await Promise.all(first)) assert.ok(r.status === 200 || r.data.error === 'NO_DATABASE', `${r.status} ${r.data.error}`)
  await back()
  for (const x of all) await app.visitor('buyer').post(ORDERS, x)
  assert.equal(await count('orders'), before + 9)
})

test('the photo folder is broken: words that fit, it is written down, and orders go on', async () => {
  const dot = Buffer.from('ffd8ffc0000b080001000101011100ffda0008010100003f0000ffd9', 'hex')
  const send = () => shop.seller.ask('POST', `${shop.at}/photos?for=item`, dot, { 'content-type': 'image/jpeg' }), good = await send()
  assert.equal(good.status, 200, JSON.stringify(good.data))
  renameSync(photos, `${photos}-away`)
  writeFileSync(photos, 'a file where the folder was')
  const no = await send()
  assert.deepEqual([no.status, no.data.error], [503, 'DISK_FULL'])
  await order(app.visitor('buyer'), shop, { phone: phone(), day: soon(22) })
  assert.ok(await count(`problems where event = 'photo_not_saved'`) > 0)
  rmSync(photos)
  renameSync(`${photos}-away`, photos)
  assert.equal((await send()).status, 200)
})

test('the bank and Meta do not answer: it is written down, and each thing happens once when they are back', async () => {
  await app.owner(`update money_ways set way = 'bank'`)
  const b = app.visitor('buyer'), at = await order(b, shop, { phone: phone(), day: soon(24) }), bill = await b.post(`${at}/bill`), { payments, refund } = app.bank, lost = async () => { throw Object.assign(new Error('no answer'), { code: 'ETIMEDOUT' }) }
  app.bank.pay(bill.id)
  app.bank.payments = lost
  await app.owner('update payments set ask_at = now() where id = $1', [bill.id])
  await app.work()
  assert.equal((await b.get(at)).state, 'pending_payment')
  app.bank.payments = payments
  await app.owner('update payments set ask_at = now() where id = $1', [bill.id])
  await app.work()
  assert.equal((await b.get(at)).state, 'confirmed')
  app.bank.refund = lost
  await b.post(`${at}/cancel`)
  await app.work()
  assert.equal((await b.get(at)).refunds[0].status, 'queued')
  app.bank.refund = refund
  for (let i = 0; i < 2; i++) { await app.owner(`update jobs set run_at = now() where kind = 'refund' and done_at is null`); await app.work() }
  assert.deepEqual([(await b.get(at)).refunds.map((r: any) => r.status), app.bank.refunds.size], [['sent'], 1])
  await app.owner(`update money_ways set way = 'upi'`)
  // An alert without an answer may have arrived. One missing is better than two.
  const answer = app.phones.answer, { alerts } = app.phones
  app.phones.answer = () => { throw Object.assign(new Error('no answer'), { code: 'ETIMEDOUT' }) }
  await app.owner(`update jobs set done_at = now() where kind = 'alert' and done_at is null`)
  alerts.length = 0
  await b.post('/api/shop/crumbstudio/chat', { name: 'Tara', phone: phone(), text: 'I want to die', key: crypto.randomUUID() })
  await app.owner(`update jobs set run_at = now() where kind = 'alert' and done_at is null`)
  await app.work()
  const sent = alerts.length
  assert.ok(sent > 0)
  app.phones.answer = answer
  await app.owner(`update jobs set run_at = now() where kind = 'alert' and done_at is null`)
  await app.work()
  assert.equal(alerts.length, sent)
  for (const event of ['ask_bank_failed', 'refund_try_failed', 'alert_unknown']) assert.ok(await count(`problems where event = '${event}'`) > 0, event)
})

test('two people change the same order at the same moment: one does it, and money counts once', async () => {
  const b = app.visitor('buyer'), at = await order(b, shop, { phone: phone(), day: soon(26) }), id = await idOf(app, at), bill = await b.post(`${at}/bill`), here = `${shop.at}/orders/${id}`
  const other = app.visitor('seller')
  other.cookie = shop.seller.cookie
  const both = (path: string, body: object) => Promise.all([shop.seller, other].map(w => w.no('POST', path, body)))
  await b.post(`${at}/paid`, { ref: '412345678999' })
  assert.deepEqual((await both(`${shop.at}/payments/${bill.id}/answer`, { there: true })).filter(x => x === '200').length, 1)
  assert.equal((await b.get(at)).money.paidPaise, 60_000)
  for (const to of ['in_progress', 'ready']) assert.ok((await both(`${here}/step`, { to })).includes('200'), to)
  assert.equal((await app.owner(`select count(*)::int n from order_events where order_id = $1 and kind = 'state' and data->>'to' = 'ready'`, [id]))[0]!.n, 1)
})

test('signed out in the middle: a plain no, and nothing is changed', async () => {
  const b = app.visitor('buyer'), at = await order(b, shop, { phone: phone(), day: soon(28) }), id = await idOf(app, at), gone = app.visitor('seller')
  await paid(b, shop, at)
  gone.cookie = (await app.visitor('seller').signIn(OWNER)).cookie
  const kept = gone.cookie
  await gone.post('/api/sign-out')
  gone.cookie = kept
  assert.equal(await gone.no('POST', `${shop.at}/orders/${id}/step`, { to: 'in_progress' }), 'LOGIN_NEEDED')
  assert.equal((await b.get(at)).state, 'confirmed')
})

test('a release in the middle: who is here still gets the answer, and the next server knows the same tap', async () => {
  const { startServer } = await import('../src/http/server.ts'), old = await startServer(0), mine = bag(shop, { phone: phone(), day: soon(40) }), before = await count('orders')
  const b = app.visitor('buyer') as { port: number } & ReturnType<App['visitor']>, home = b.port
  Object.assign(b, { port: old.port })
  const asked = b.post(ORDERS, mine)
  await wait(5)
  const began = Date.now()
  await Promise.all([old.stop(), asked])
  assert.ok(Date.now() - began < 3_000, 'nobody waits for lines that are not used')
  await assert.rejects(b.ask('GET', '/health'), 'the old one takes nobody new')
  Object.assign(b, { port: home })
  await b.post(ORDERS, mine)
  assert.equal(await count('orders'), before + 1)
})

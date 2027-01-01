// Our own desk: each change needs the level, a reason and a line in the log that nobody can change, and no page there shows more of a buyer than it has to.
import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import { after, before, test } from 'node:test'
import { addDays, today } from '../src/core/time.ts'
import { type App, startApp, type Visitor } from './app.ts'
import { BUYER, idOf, openShop, order, OTHER, OWNER, paid, type Shop, soon } from './world.ts'

let app: App, shop: Shop, gifts: Shop, act: Visitor, look: Visitor, actId: string, id: string, giftsId: string, n = 0
const phone = () => `+9197100${String(10_000 + n++)}`, reason = 'A buyer wrote to us'
const sql = async (text: string, values: unknown[] = []) => (await app.owner(text, values))[0] as any
const lines = async () => Number((await sql('select count(*) n from audit_log where by_desk')).n)
/** Done three times at the same moment: one works, the others are told that it was decided already. */
async function atOnce(path: string, body: unknown) {
  const before = await lines(), got = await Promise.all([1, 2, 3].map(() => act.no('POST', path, body)))
  assert.deepEqual(got.sort(), ['200', 'NOTHING_TO_DECIDE', 'NOTHING_TO_DECIDE'])
  assert.equal(await lines(), before + 1, 'one line in the log')
}
const news = async (s: Shop, event: string) => (await s.seller.get(`${s.at}/notices`)).filter((x: any) => x.event === event).length

async function atDesk(number: string, level: 'look' | 'act') {
  const { appCode } = await import('../src/modules/people/app-code.ts'), { deskPerson } = await import('../ops/server/desk-person.ts')
  const secret = await deskPerson({ query: async (text, values) => ({ rows: await app.owner(text, values) }) }, number, level), v = await app.visitor('desk').signIn(number)
  assert.equal(await v.no('GET', '/api/home'), 'APP_CODE_NEEDED')
  await v.post('/api/app-code', { code: appCode(secret, Math.floor(Date.now() / 30_000)) })
  return v
}
before(async () => {
  app = await startApp('thezeroapp_desk')
  shop = await openShop(app, OWNER, 'crumbstudio', 'bakery')
  gifts = await openShop(app, OTHER, 'giftcorner', 'gifts')
  act = await atDesk('+919000000091', 'act')
  look = await atDesk('+919000000092', 'look')
  id = (await sql(`select id from stores where handle = 'crumbstudio'`)).id
  giftsId = (await sql(`select id from stores where handle = 'giftcorner'`)).id
  actId = (await sql(`select id from users where phone = '+919000000091'`)).id
})
after(() => app.stop())

test('who may come in: no stranger, and "look" changes nothing', async () => {
  for (const path of ['me', 'home', 'stuck', 'shops', `shops/${id}`, 'replies', 'numbers', 'system', 'log', 'us']) {
    assert.equal(await app.visitor('desk').no('GET', `/api/${path}`), 'LOGIN_NEEDED', path)
    assert.equal(await look.no('GET', `/api/${path}`), '200', path)
  }
  const before = await lines(), any = randomUUID()
  for (const path of [`shops/${id}`, `shops/${id}/phone`, `shops/${id}/items/${shop.item.id}`, `danger/${any}`, `danger/${any}/read`, 'refunds/again', `replies/${any}`, 'switch', 'problems/seen', `us/${actId}`])
    assert.equal(await look.no('POST', `/api/${path}`, { what: 'stop', off: true, over: true, name: 'ready_replies', on: false, event: 'x', until: 1, reason }), 'LEVEL_TOO_LOW', path)
  assert.equal(await lines(), before)
  assert.deepEqual([await look.get('/api/me'), await act.get('/api/me')], [{ level: 'look', name: null }, { level: 'act', name: null }])
})

test('the database itself asks for the level and the reason, and the app can neither change the log nor open a shop', async () => {
  const lookId = (await sql(`select id from users where phone = '+919000000092'`)).id
  await assert.rejects(app.pool.query('select desk_stop($1, $2, true, $3)', [lookId, id, reason]), /LEVEL_TOO_LOW/)
  await assert.rejects(app.pool.query('select desk_stop($1, $2, true, $3)', [actId, id, '  ']), /BAD_INPUT/)
  for (const body of [{ what: 'stop' }, { what: 'stop', reason: '' }, { what: 'stop', reason: 'x' }]) assert.equal(await act.no('POST', `/api/shops/${id}`, body), 'BAD_INPUT')
  for (const text of ['update audit_log set reason = null', 'delete from audit_log', `insert into audit_log (store_id, action, by_desk) values (current_shop(), 'x', true)`, 'update switches set is_on = false', 'delete from taken_off',
    `update stores set status = 'suspended'`, `update stores set stopped_why = 'x'`, 'update stores set fssai_checked_at = now()', `select desk_did('${actId}', null, 'x', 'because')`])
    await assert.rejects(app.inShop(id, db => db.query(text)), /permission denied|NOT_LIVE_YET/, text)
  await assert.rejects(app.owner('delete from audit_log'))
})

test('a food shop opens only with a licence that somebody looked up, as it stood on the screen', async () => {
  const s = await app.visitor('seller').signIn('+919000000011'), at = '/api/shops/newbakes', handle = 'newbakes'
  const typed = (fssai: string) => ({ fssai, fssaiEndsOn: addDays(today(), 90) })
  await s.post('/api/shops', { kind: 'bakery', handle, name: 'New Bakes' })
  await s.put(`${at}/settings`, { whatsapp: '+919000000011', city: 'Pune', upi: 'new@okaxis', address: { text: '1 Street' }, ...typed('12345678901234') })
  await s.post(`${at}/items`, { title: 'Bun', live: true, foodMark: 'veg', sizes: [{ pricePaise: 5_000 }] })
  await s.post(`${at}/open`)
  const home = await act.get('/api/home'), mine = home.shops.find((x: any) => x.handle === handle), to = `/api/shops/${mine.id}`
  const yes = { what: 'yes', reason: 'Found it there', seen: true, fssai: mine.fssai, endsOn: addDays(today(), 60) }
  assert.equal(home.now.find((x: any) => x.what === 'shops_waiting').n, 1)
  assert.equal(await act.no('POST', to, { ...yes, seen: false }), 'BAD_INPUT')
  assert.equal(await act.no('POST', to, { ...yes, endsOn: addDays(today(), -1) }), 'LICENCE_OVER')
  await act.post(to, { what: 'no', reason: 'The name there is another one' })
  assert.equal((await s.get(`${at}/settings`)).check.reason, 'The name there is another one')
  await s.put(`${at}/settings`, typed('22345678901234'))
  await s.post(`${at}/open`)
  assert.equal(await act.no('POST', to, yes), 'SHOP_CHANGED')
  await atOnce(to, { ...yes, fssai: '22345678901234' })
  const looked = await s.get(`${at}/settings`)
  assert.equal(looked.fssaiEndsOn, addDays(today(), 60), 'the day that FSSAI says, not the one they typed')
  assert.ok(looked.fssaiCheckedAt)
  await s.put(`${at}/settings`, typed('32345678901234'))
  assert.equal((await act.get('/api/shops?show=licence&find=newbakes')).shops[0].handle, handle)
  await atOnce(to, { ...yes, what: 'licence', fssai: '32345678901234' })
  assert.equal((await act.get('/api/shops?show=licence&find=newbakes')).shops.length, 0)
})

test('a stopped shop is gone for buyers at once, takes no order and no money, and is told why. Allowed again, the seller opens it', async () => {
  const b = app.visitor('buyer'), at = await order(b, gifts, { phone: phone(), items: [{ sizeId: gifts.size, answers: { words: 'Asha' } }] }), to = `/api/shops/${giftsId}`
  await atOnce(to, { what: 'stop', reason: 'Two parcels never came' })
  assert.equal(await b.no('GET', '/api/shop/giftcorner'), 'SHOP_NOT_FOUND')
  assert.equal(await b.no('POST', `${at}/bill`), 'NOT_TAKING_ORDERS')
  await assert.rejects(app.inShop(giftsId, db => db.query(`insert into orders select (jsonb_populate_record(o, jsonb_build_object('id', gen_random_uuid(), 'ref', 'ZZZZZZZ', 'screen_key', gen_random_uuid()))).* from orders o limit 1`)), /NOT_TAKING_ORDERS/)
  const settings = await gifts.seller.get(`${gifts.at}/settings`)
  assert.deepEqual([settings.status, settings.stoppedWhy], ['suspended', 'Two parcels never came'])
  await gifts.seller.ask('PUT', `${gifts.at}/settings`, { takingOrders: true })
  assert.equal((await gifts.seller.get(`${gifts.at}/settings`)).status, 'suspended', 'the seller cannot open it')
  assert.equal(await news(gifts, 'shop_stopped'), 1)
  await atOnce(to, { what: 'go_on', reason: 'They sent both again' })
  assert.deepEqual([await news(gifts, 'shop_stopped'), await news(gifts, 'shop_allowed')], [0, 1])
  await gifts.seller.put(`${gifts.at}/settings`, { takingOrders: true })
  assert.equal((await b.get('/api/shop/giftcorner')).name, 'Gift Corner')
  await b.post(`${at}/bill`)
})

test('an item that we took off stays off until we allow it, and not through another shop', async () => {
  const b = app.visitor('buyer'), { id: item, ...rest } = shop.item, to = `/api/shops/${id}/items/${item}`, shown = async () => JSON.stringify(await b.get('/api/shop/crumbstudio')).includes('Chocolate cake')
  assert.equal(await act.no('POST', `/api/shops/${giftsId}/items/${item}`, { off: true, reason }), 'NOT_FOUND')
  await atOnce(to, { off: true, reason: 'The photo is from another shop' })
  assert.equal(await shown(), false)
  assert.equal(await shop.seller.no('PUT', `${shop.at}/items/${item}`, { ...rest, live: true }), 'ITEM_TAKEN_OFF')
  await shop.seller.put(`${shop.at}/items/${item}`, { ...rest, live: false })
  const mine = (await shop.seller.get(`${shop.at}/items`)).find((i: any) => i.id === item)
  assert.deepEqual([mine.live, mine.offWhy, await news(shop, 'item_off')], [false, 'The photo is from another shop', 1])
  await atOnce(to, { off: false, reason: 'A new photo is there' })
  assert.equal(await shown(), false, 'the seller shows it again, not we')
  await shop.seller.put(`${shop.at}/items/${item}`, { ...rest, live: true })
  assert.equal(await shown(), true)
})

test('one order for a complaint: with a reason, written down, and without number, address or talk', async () => {
  const b = app.visitor('buyer'), at = await order(b, shop)
  await paid(b, shop, at)
  const { ref } = await b.get(at)
  await app.owner(`insert into order_events (store_id, order_id, kind, who, data) select store_id, id, 'problem', 'buyer', '{"words": "It was late, call me on 98000 00001"}' from orders where ref = $1`, [ref])
  assert.equal(await look.no('POST', '/api/order', { ref }), 'BAD_INPUT')
  assert.equal(await look.no('POST', '/api/order', { ref: 'AAAAAAA', reason }), 'ORDER_NOT_FOUND')
  const before = await lines(), found = await look.post('/api/order', { ref: ref.toLowerCase(), reason })
  await look.post('/api/order', { ref, reason })
  assert.equal(await lines(), before + 1, 'the same look within an hour is one line')
  assert.deepEqual([found.ref, found.buyer.name, found.buyer.phoneEnds, found.payments[0].status], [ref, 'Riya', BUYER.slice(-4), 'paid'])
  assert.doesNotMatch(JSON.stringify(found), /9800000001|Sharma|Asha|98000 00001|Lake Road|okaxis/)
  assert.match(found.complaints[0].words, /late.*\[phone\]/)
})

test('danger that nobody answers: one message, the number of the shop, and it rings until somebody says it is over', async () => {
  const b = app.visitor('buyer'), text = 'I do not want to live any more, my number is 98000 12345'
  await b.post('/api/shop/crumbstudio/chat', { name: 'Tara Iyer', phone: phone(), text, key: randomUUID() })
  const of = async () => (await act.get('/api/stuck')).filter((x: any) => x.kind === 'hurt'), [d] = await of()
  assert.ok(d)
  assert.doesNotMatch(JSON.stringify(d), /live any more|Tara/)
  const before = await lines(), read = await act.post(`/api/danger/${d.id}/read`)
  assert.match(read.words, /live any more.*\[phone\]/)
  assert.deepEqual([read.phone, await lines()], [OWNER, before + 1])
  await act.post(`/api/danger/${d.id}`, { over: false, reason: 'Called the shop' })
  assert.ok((await of())[0].calledAt, 'it stays, and says that somebody called')
  assert.equal(await news(shop, 'hurt'), 1)
  await atOnce(`/api/danger/${d.id}`, { over: true, reason: 'The shop has talked to her' })
  assert.deepEqual([(await of()).length, await news(shop, 'hurt')], [0, 0])
})

test('a refund goes again only when it failed, with the same amount, and a switch changes once', async () => {
  const b = app.visitor('buyer'), at = await order(b, shop, { phone: phone(), day: soon(9) })
  await paid(b, shop, at)
  const { id: f } = await sql(`insert into refunds (store_id, payment_id, paise, why, status) select store_id, id, 5000, 'cancelled', 'failed' from payments where order_id = $1 returning id`, [await idOf(app, at)])
  assert.ok((await act.get('/api/stuck')).some((x: any) => x.kind === 'refund_failed' && x.id === f && x.paise === 5000))
  await atOnce('/api/refunds/again', { id: f, reason })
  const r = await sql('select status, paise from refunds where id = $1', [f])
  assert.deepEqual([r.status, Number(r.paise)], ['queued', 5000])
  assert.equal(Number((await sql(`select count(*) n from jobs where kind = 'refund' and about->>'refund' = $1 and done_at is null`, [f])).n), 1)
  await atOnce('/api/switch', { name: 'automatic_replies', on: false, reason })
  assert.deepEqual((await act.get('/api/home')).off.map((s: any) => [s.name, s.by, s.why]), [['automatic_replies', 'ends in 0091', reason]])
  await act.post('/api/switch', { name: 'automatic_replies', on: true, reason })
  assert.equal(await act.no('POST', '/api/switch', { name: 'danger', on: false, reason }), 'BAD_INPUT')
})

test('"this is wrong": only words that our AI prepared, once, and never in another shop', async () => {
  const b = app.visitor('buyer'), text = 'How much is the chocolate cake? Call 98000 54321'
  await b.post('/api/shop/crumbstudio/chat', { name: 'Kavya', phone: phone(), text, key: randomUUID() })
  const chat = (await shop.seller.get(`${shop.at}/chats`)).find((c: any) => c.last === text).id, r = await shop.seller.get(`${shop.at}/chats/${chat}/reply`), to = `${shop.at}/chats/${chat}/wrong`
  assert.equal(r.do, 'ready')
  assert.equal(await shop.seller.no('POST', to, { text: 'Words of somebody else', why: 'facts' }), 'REPLY_CHANGED')
  assert.equal(await shop.seller.no('POST', to, { text: r.words }), 'BAD_INPUT')
  assert.equal(await gifts.seller.no('POST', `${gifts.at}/chats/${chat}/wrong`, { text: r.words, why: 'facts' }), 'NOT_FOUND')
  await Promise.all([1, 2].map(() => shop.seller.post(to, { text: r.words, why: 'facts' })))
  const all = await act.get('/api/replies')
  assert.deepEqual(all.map((x: any) => [x.words, x.why]), [[r.words, 'facts']])
  assert.match(all[0].question, /How much.*\[phone\]/)
  assert.equal(Number((await app.pool.query(`select n from system_now() where what = 'replies_wrong_today'`)).rows[0].n), 1)
  await atOnce(`/api/replies/${all[0].id}`, { reason: 'The price was old' })
})

test('the shops, the numbers, the system and the log', async () => {
  assert.deepEqual((await look.get('/api/shops?find=CRUMB')).shops.map((s: any) => s.handle), ['crumbstudio'])
  assert.deepEqual((await look.get('/api/shops?find=%25')).shops, [])
  assert.equal(await look.no('GET', '/api/shops?show=secret'), 'BAD_INPUT')
  assert.deepEqual(Object.keys((await look.get(`/api/shops/${id}`)).owner).sort(), ['name', 'phoneEnds'])
  const { link, answers } = await look.get(`/api/shops/${id}`)
  assert.ok(link.endsWith('/crumbstudio') && answers.of >= answers.have)
  assert.deepEqual(await act.post(`/api/shops/${id}/phone`, { reason }), { phone: OWNER })
  const { counts, days } = await look.get('/api/numbers'), booked = Number((await sql('select count(*) n from orders where paid_paise > 0')).n)
  assert.deepEqual([counts.orders_booked, days.length, days.at(-1).day, days.reduce((a: number, d: any) => a + d.orders, 0)], [[booked, 0], 14, today(), booked])
  await app.owner(`insert into problems (source, event, detail) values ('app', 'try_one', '{}')`)
  const system = await look.get('/api/system'), p = system.problems.find((x: any) => x.event === 'try_one')
  assert.deepEqual([system.models, system.copies], [{ meaning: false, language: false }, []])
  assert.ok(system.disk.freeBytes > 0)
  await atOnce('/api/problems/seen', { event: 'try_one', until: p.until, reason })
  const { rows } = await look.get(`/api/log?shop=${id}`)
  assert.ok(rows.some((l: any) => l.action === 'item.off' && l.reason === 'The photo is from another shop' && l.who === 'ends in 0091'))
  assert.ok(rows.some((l: any) => l.action === 'shop.looked'), 'looking stands there too')
  assert.ok(rows.every((l: any) => l.shopId === id))
  const all = JSON.stringify(await Promise.all(['home', 'stuck', 'log', 'shops', 'us'].map(p => look.get(`/api/${p}`))))
  assert.doesNotMatch(all, /Riya|Tara|Kavya|\+91|Lake Road|okaxis|secret|token/)
})

test('the people at the desk: two who take it from each other, and nobody takes it from themselves', async () => {
  const second = await atDesk('+919000000093', 'act'), us = await act.get('/api/us'), two = us.find((u: any) => u.phoneEnds === '0093').id
  assert.equal(us.length, 3)
  assert.equal(await act.no('POST', `/api/us/${actId}`, { what: 'away', reason }), 'NOTHING_TO_DECIDE')
  const both = await Promise.all([act.no('POST', `/api/us/${two}`, { what: 'away', reason }), second.no('POST', `/api/us/${actId}`, { what: 'away', reason })])
  assert.equal(both.filter(x => x === '200').length, 1, both.join())
  const [stays, gone, left] = both[0] === '200' ? [act, second, actId] : [second, act, two]
  assert.notEqual(await gone.no('GET', '/api/home'), '200')
  await stays.post(`/api/us/${left}`, { what: 'out', reason })
  assert.equal(await stays.no('GET', '/api/home'), 'LOGIN_NEEDED')
  assert.equal(Number((await sql(`select count(*) n from desk_people where level = 'act'`)).n), 1)
})

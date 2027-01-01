// People, shops, items, photos, talks, the plan and the desk, through the app's own addresses.
import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import { after, before, test } from 'node:test'
import { deflateSync } from 'node:zlib'
import { addDays, today } from '../src/core/time.ts'
import { type App, startApp, type Visitor } from './app.ts'
import { BUYER, HELPER, idOf, openShop, order, OTHER, OWNER, paid, type Shop, soon } from './world.ts'

let app: App, shop: Shop, gifts: Shop
before(async () => {
  app = await startApp('thezeroapp_test_shops')
  shop = await openShop(app, OWNER, 'crumbstudio', 'bakery')
  gifts = await openShop(app, OTHER, 'giftcorner', 'gifts')
})
after(() => app.stop())

/** The smallest photo there is: one grey dot, with the place where it was taken written inside. */
const part = (name: string, body: Buffer) => Buffer.concat([Buffer.from([0, 0, 0, body.length]), Buffer.from(name), body, Buffer.alloc(4)])
const PNG = Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 13, 10, 26, 10]), part('IHDR', Buffer.from([0, 0, 0, 1, 0, 0, 0, 1, 8, 0, 0, 0, 0])), part('tEXt', Buffer.from('GPS 17.38,78')), part('IDAT', deflateSync(Buffer.from([0, 128]))), part('IEND', Buffer.alloc(0))])
const JPG = Buffer.from('ffd8ffc0000b080001000101011100ffda0008010100003f0000ffd9', 'hex')
const sendPhoto = async (who: Visitor, path: string) => (await who.ask('POST', path, PNG, { 'content-type': 'image/png' })).data.id as string

test('signing in: one code, five tries, and only on the side it is for', async () => {
  const v = app.visitor('seller'), phone = '+919000000020'
  assert.equal(await v.no('GET', '/api/shops'), 'LOGIN_NEEDED')
  const { ask } = await v.post('/api/sign-in/code', { phone: '90000 00020' })
  const code = app.phones.codes.get(phone)!, wrong = code === '123456' ? '654321' : '123456'
  assert.equal(await app.visitor('seller').no('POST', '/api/sign-in', { phone, code }), 'CODE_ENDED')        // right digits, but another page
  await app.visitor('seller').post('/api/sign-in/code', { phone })                                           // somebody else asks for the same number
  for (let i = 0; i < 5; i++) assert.equal(await v.no('POST', '/api/sign-in', { phone, ask, code: wrong }), 'WRONG_CODE')
  assert.equal(await v.no('POST', '/api/sign-in', { phone, ask, code }), 'CODE_ENDED')
  await v.signIn(phone)
  assert.deepEqual((await v.get('/api/shops')).shops, [])
  const b = app.visitor('buyer')
  b.cookie = v.cookie
  assert.equal(await b.no('GET', '/api/me'), 'LOGIN_NEEDED')
  await v.post('/api/sign-out')
  assert.equal(await v.no('GET', '/api/shops'), 'LOGIN_NEEDED')
  assert.equal(await v.no('POST', '/api/sign-in/code', { phone: '+14155550100' }), 'INDIA_ONLY')
})

test('a wrong page cannot act for a signed-in person, and odd requests get a plain no', async () => {
  const { seller, at } = shop
  assert.equal((await seller.ask('PUT', `${at}/settings`, { about: 'x' }, { origin: 'https://evil.example' })).data.error, 'OTHER_SITE')
  assert.equal((await seller.ask('PUT', `${at}/settings`, Buffer.from('about=x'), { 'content-type': 'application/x-www-form-urlencoded' })).data.error, 'JSON_ONLY')
  assert.equal((await seller.ask('PUT', `${at}/settings`, Buffer.from('{'), { 'content-type': 'application/json' })).data.error, 'BAD_JSON')
  assert.equal(await seller.no('PUT', `${at}/settings`, { about: 'x'.repeat(70_000) }), 'TOO_BIG')
  assert.equal(await seller.no('GET', '/api/nothing'), 'NOT_FOUND')
  assert.equal((await seller.ask('GET', '/health', undefined, { host: '127.0.0.1' })).status, 200)
  assert.equal((await seller.ask('GET', '/', undefined, { host: 'other.example' })).status, 404)
})

test('a shop: what is missing, the desk says yes, and its name can move', async () => {
  const s = await app.visitor('seller').signIn('+919000000030'), at = '/api/shops/newbakes', free = '/api/names/newbakes'
  assert.equal((await s.get(free)).free, true)
  await s.post('/api/shops', { kind: 'bakery', handle: 'New.Bakes', name: 'New Bakes' })
  assert.equal((await s.get(free)).free, false)
  await s.post('/api/shops', { kind: 'bakery', handle: 'bakesinbaner', name: 'Baner', area: 'Baner', city: 'Pune' })
  const { area, city, missing } = await s.get('/api/shops/bakesinbaner/settings')
  assert.deepEqual([area, city, missing.includes('about')], ['Baner', 'Pune', false])
  assert.equal(await s.no('POST', '/api/shops', { kind: 'bakery', handle: 'newbakes', name: 'Other' }), 'NAME_TAKEN')
  assert.equal(await s.no('POST', '/api/shops', { kind: 'bakery', handle: 'orders', name: 'Other' }), 'NAME_TAKEN')      // our own page
  const no = await s.ask('POST', `${at}/open`, {})
  assert.deepEqual([no.data.error, no.data.missing], ['NOT_READY', ['item', 'money', 'address', 'about', 'fssai']])
  assert.equal(await app.visitor('buyer').no('GET', '/api/shop/newbakes'), 'SHOP_NOT_FOUND')
  assert.equal(await s.no('POST', `${at}/items`, { title: 'Cake', live: true, sizes: [{ pricePaise: 50_000 }] }), 'FOOD_MARK_NEEDED')
  assert.equal(await s.no('POST', `${at}/items`, { title: 'Cake', live: true }), 'PRICE_NEEDED')
  await s.post(`${at}/items`, { title: 'Cake', live: true, foodMark: 'veg', sizes: [{ pricePaise: 50_000 }] })
  assert.equal((await s.get(`${at}/settings`)).whatsapp, '+919000000030')          // the number they signed in with
  const over = await s.ask('PUT', `${at}/settings`, { fssai: '12345678901234', fssaiEndsOn: addDays(today(), -1) })
  assert.deepEqual([over.data.error, over.data.field], ['LICENCE_OVER', 'fssaiEndsOn'])
  await s.put(`${at}/settings`, { city: 'Pune', upi: 'new@okaxis', address: { text: '1 Street' }, fssai: '12345678901234', fssaiEndsOn: addDays(today(), 90) })
  assert.deepEqual(await s.post(`${at}/open`), { check: 'waiting' })

  const desk = await deskPerson('+919000000099', 'act'), home = await desk.get('/api/home'), mine = home.shops.find((x: any) => x.handle === 'newbakes')
  assert.equal(mine.fssai_ends_on, addDays(today(), 90))
  await app.owner(`update stores set fssai_ends_on = $1 where handle = 'newbakes'`, [addDays(today(), -1)])
  assert.deepEqual((await s.get(`${at}/settings`)).missing, ['fssai'])          // it ended while the shop waited
  const yes = { what: 'yes', reason: 'Licence checked', fssai: mine.fssai, seen: true, endsOn: addDays(today(), 90) }
  await desk.post(`/api/shops/${mine.id}`, yes)
  assert.equal(await desk.no('POST', `/api/shops/${mine.id}`, yes), 'NOTHING_TO_DECIDE')
  assert.equal((await app.visitor('buyer').get('/api/shop/newbakes')).name, 'New Bakes')
  await s.put(`${at}/settings`, { handle: 'bakesnew' })
  assert.deepEqual(await app.visitor('buyer').get('/api/shop/newbakes'), { movedTo: 'bakesnew' })
  const moved = await app.visitor('buyer').ask('GET', '/newbakes/item/x')
  assert.deepEqual([moved.status, moved.headers.location], [301, '/bakesnew/item/x'])
  await desk.post(`/api/shops/${mine.id}`, { what: 'stop', reason: 'Two people felt ill' })
  assert.equal(await app.visitor('buyer').no('GET', '/api/shop/bakesnew'), 'SHOP_NOT_FOUND')
})

async function deskPerson(phone: string, level: 'look' | 'act') {
  const { appCode } = await import('../src/modules/people/app-code.ts'), { deskPerson: letIn } = await import('../ops/server/desk-person.ts')
  const secret = await letIn({ query: async (sql, values) => ({ rows: await app.owner(sql, values) }) }, phone, level)
  const v = await app.visitor('desk').signIn(phone)
  assert.equal(await v.no('GET', '/api/home'), 'APP_CODE_NEEDED')
  const code = appCode(secret, Math.floor(Date.now() / 30_000))
  await v.post('/api/app-code', { code })
  assert.equal(await v.no('POST', '/api/app-code', { code }), 'WRONG_CODE')       // each one works once
  return v
}
test('the desk: nobody from outside, and a helper there may only look', async () => {
  const stranger = app.visitor('desk')
  await stranger.post('/api/sign-in/code', { phone: '+919000000077' })
  assert.equal(app.phones.codes.has('+919000000077'), false)
  await app.owner(`insert into users (phone) values ('+919000000078') on conflict do nothing`)
  const look = await deskPerson('+919000000098', 'look'), home = await look.get('/api/shops')
  assert.equal(await look.no('POST', `/api/shops/${home.shops[0].id}`, { what: 'stop', reason: 'x' }), 'LEVEL_TOO_LOW')
  assert.doesNotMatch(JSON.stringify(home), /Riya|9800000/)
})

test('items: sizes keep their count, and a deleted one is gone for buyers', async () => {
  const { seller, at } = gifts, photo = await sendPhoto(seller, `${at}/photos?for=item`)
  const item = await seller.post(`${at}/items`, { title: 'Hamper', live: true, photos: [photo], sizes: [{ label: 'Small', pricePaise: 90_000, stock: 2 }] }), size = item.sizes[0]
  await seller.put(`${at}/sizes/${size.id}/stock`, { add: 3 })
  const again = await seller.put(`${at}/items/${item.id}`, { title: 'Hamper', live: true, photos: [photo], sizes: [{ id: size.id, label: 'Small', pricePaise: 95_000 }] })
  assert.deepEqual([again.sizes[0].stock, again.sizes[0].pricePaise], [5, 95_000])
  const page = await app.visitor('buyer').get('/api/shop/giftcorner')
  assert.ok(page.items.some((i: any) => i.id === item.id))
  await seller.delete(`${at}/items/${item.id}`)
  assert.ok(!(await app.visitor('buyer').get('/api/shop/giftcorner')).items.some((i: any) => i.id === item.id))
  assert.equal(await seller.no('POST', `${at}/items`, { title: 'X', photos: [randomUUID()] }), 'PHOTO_NOT_FOUND')
  assert.equal(await seller.no('POST', `${at}/items`, { title: 'X', sizes: [{ pricePaise: 10.5 }] }), 'BAD_INPUT')
})

test('photos: the place inside is gone, and a private one opens only with its link', async () => {
  const { seller, at } = shop, open = await sendPhoto(seller, `${at}/photos?for=logo`)
  assert.equal(await app.visitor('buyer').no('GET', `/api/photos/${open}`), 'NOT_FOUND')        // not used yet
  await seller.put(`${at}/settings`, { logo: open })
  const shown = await app.visitor('buyer').ask('GET', `/api/photos/${open}`)
  assert.deepEqual([shown.status, shown.headers['content-type'], shown.raw.includes('GPS')], [200, 'image/png', false])
  assert.equal(await seller.no('POST', `${at}/photos?for=item`, Buffer.from('<svg onload=alert(1)>')), 'NOT_A_PHOTO')

  const big = await sendPhoto(seller, `${at}/photos?for=item`), small = (who: Visitor, to: string, photo: string, body = JPG) => who.ask('PUT', `${to}/photos/${photo}/small`, body, { 'content-type': 'image/jpeg' })
  assert.equal((await small(gifts.seller, gifts.at, big)).status, 404)                          // another shop
  assert.equal((await small(seller, at, big)).status, 200)
  const item = await seller.post(`${at}/items`, { title: 'With a card', live: true, foodMark: 'veg', photos: [big], sizes: [{ pricePaise: 10_000 }] }), look = (query = '') => app.visitor('buyer').ask('GET', `/api/photos/${big}${query}`)
  assert.deepEqual([(await look()).headers['content-type'], (await look('?small')).headers['content-type']], ['image/png', 'image/jpeg'])
  assert.equal((await small(seller, at, big)).status, 404)                                      // in use: nobody swaps it any more
  await seller.ask('DELETE', `${at}/items/${item.id}`)

  const b = app.visitor('buyer'), wish = await sendPhoto(b, '/api/shop/crumbstudio/photos')
  await b.post('/api/shop/crumbstudio/prices', { screenKey: randomUUID(), name: 'Anu', phone: '+919800000901', wish: 'Like this', day: soon(30), photos: [wish] })
  assert.equal(await b.no('GET', `/api/photos/${wish}`), 'NOT_FOUND')
  assert.equal((await seller.ask('GET', `${at}/photos/${wish}`)).status, 200)
  assert.equal(await gifts.seller.no('GET', `${gifts.at}/photos/${wish}`), 'NOT_FOUND')
})

test('a gift by courier: the design first, then a parcel number', async () => {
  const b = app.visitor('buyer'), to = { handover: 'courier', shipTo: { name: 'Dev', address: '4 Hill Street', city: 'Pune', pincode: '411001' }, hour: null, phone: '+919800000902', day: soon(12), items: [{ sizeId: gifts.size, answers: { words: 'Dev' } }] }
  const at = await order(b, gifts, to), o = await b.get(at)
  assert.deepEqual([o.money.totalPaise, o.money.courierPaise, o.address], [58_000, 8_000, null])
  await paid(b, gifts, at)
  const id = await idOf(app, at), step = `${gifts.at}/orders/${id}/step`
  assert.equal(await gifts.seller.no('POST', step, { to: 'in_progress' }), 'DESIGN_NOT_APPROVED')
  const show = async () => gifts.seller.post(`${gifts.at}/orders/${id}/design`, { photo: await sendPhoto(gifts.seller, `${gifts.at}/photos?for=order`), words: 'Like this?' })
  await show()
  const first = (await b.get(at)).questions.design
  await b.post(`${at}/design`, { design: first.id, yes: false, text: 'Larger letters' })
  assert.equal((await b.get(at)).questions.design, null)
  await show()
  assert.equal(await b.no('POST', `${at}/design`, { design: first.id, yes: true }), 'QUESTION_CLOSED')      // an old page
  const second = (await b.get(at)).questions.design
  assert.equal((await b.ask('GET', `${at}/photos/${second.photo}`)).status, 200)
  await b.post(`${at}/design`, { design: second.id, yes: true })
  for (const s of ['in_progress', 'ready']) await gifts.seller.post(step, { to: s })
  await gifts.seller.post(`${gifts.at}/orders/${id}/cash`, { paise: 29_000, leftPaise: 29_000 })
  assert.equal(await gifts.seller.no('POST', `${gifts.at}/orders/${id}/hand-over`, {}), 'BAD_INPUT')
  await gifts.seller.post(`${gifts.at}/orders/${id}/hand-over`, { tracking: 'DTDC 12345' })
  assert.deepEqual([(await b.get(at)).stage, (await b.get(at)).tracking], ['On its way', 'DTDC 12345'])
})

test('talks: each side sees what was read, and a typed number opens no old talk', async () => {
  const b = app.visitor('buyer'), { link } = await b.post('/api/shop/crumbstudio/chat', { name: 'Riya', phone: BUYER, text: 'Is it eggless?', key: randomUUID() }), at = `/api${link}`
  const stranger = await app.visitor('buyer').post('/api/shop/crumbstudio/chat', { name: 'Thief', phone: BUYER })
  assert.notEqual(stranger.link, link)
  assert.deepEqual((await app.visitor('buyer').get(`/api${stranger.link}`)).messages, [])
  const real = await app.visitor('buyer').signIn(BUYER), own = await real.post('/api/shop/crumbstudio/chat', { name: 'Riya', phone: BUYER })
  assert.notEqual(own.link, link)
  assert.equal((await real.post('/api/shop/crumbstudio/chat', { name: 'Riya', phone: BUYER })).link, own.link)
  const [t] = await shop.seller.get(`${shop.at}/chats?show=waiting`)
  assert.deepEqual([t.last, t.unread], ['Is it eggless?', true])
  const seen = await shop.seller.get(`${shop.at}/chats/${t.id}`)
  assert.deepEqual([seen.proven, seen.orders], [false, []])
  assert.equal((await b.get(at)).seen, 1)
  const key = randomUUID()
  await shop.seller.post(`${shop.at}/chats/${t.id}`, { text: 'Yes', key })
  await shop.seller.post(`${shop.at}/chats/${t.id}`, { text: 'Yes', key })                       // a second tap
  assert.deepEqual((await b.get(at)).messages.map((m: any) => [m.seq, m.who, m.body]), [[1, 'buyer', 'Is it eggless?'], [2, 'shop', 'Yes']])
  assert.equal((await shop.seller.get(`${shop.at}/chats?show=waiting`)).length, 0)
  assert.ok(!(await shop.seller.get(`${shop.at}/notices`)).some((n: any) => n.event === 'message'))
  assert.equal(await gifts.seller.no('GET', `${gifts.at}/chats/${t.id}`), 'NOT_FOUND')
})

test('"make it today": others wait, nobody is late, and it can be taken back', async () => {
  await shop.seller.put(`${shop.at}/settings`, { dayHolds: 4 })
  const b = app.visitor('buyer'), day = soon(20), next = addDays(day, 1), ids: string[] = []
  await shop.seller.put(`${shop.at}/days/${next}`, { closed: false })
  await shop.seller.put(`${shop.at}/settings`, { closedWeekdays: [] })
  for (const [i, due] of [day, day, next].entries()) {
    const at = await order(b, shop, { phone: `+9198000010${10 + i}`, day: due })
    await paid(b, shop, at)
    ids.push(await idOf(app, at))
  }
  const works = async () => new Map((await app.owner('select id, order_id, work_on from order_work where order_id = any($1)', [ids])).map(w => [w.order_id, w])), before = await works(), last = before.get(ids[2])!
  const look = await shop.seller.post(`${shop.at}/plan/${last.id}/try`, { to: day })
  assert.equal(look.moves.length, 2)
  assert.ok(look.moves[1].to < day)                          // food for that day can only be made earlier
  const { moves } = look
  assert.equal(await shop.seller.no('POST', `${shop.at}/plan/${last.id}/move`, { to: day, plan: look.plan, moves: moves.slice(0, 1) }), 'PLAN_CHANGED')      // not what was shown
  await shop.seller.post(`${shop.at}/plan/${last.id}/move`, { to: day, plan: look.plan, moves })
  assert.equal(await shop.seller.no('POST', `${shop.at}/plan/${last.id}/move`, { to: next, plan: look.plan, moves }), 'PLAN_CHANGED')
  assert.notDeepEqual([...(await works()).values()], [...before.values()])
  await shop.seller.post(`${shop.at}/plan/undo`)
  assert.deepEqual([...(await works()).values()].map(w => w.work_on).sort(), [...before.values()].map(w => w.work_on).sort())
  const p = await shop.seller.get(`${shop.at}/plan?from=${day}&days=7`)
  assert.equal(p.days.length, 7)
  await shop.seller.post(`${shop.at}/tasks`, { title: 'Buy boxes', day: today() })
  const [task] = (await shop.seller.get(`${shop.at}/plan`)).tasks
  await shop.seller.post(`${shop.at}/tasks/${task.id}/done`)
})

test('a question the seller adds: typed twice it is one, stays off the public page, and goes with its answer', async () => {
  const ask = (answer: string | null, question: string, topic?: string) => shop.seller.put(`${shop.at}/settings`, { answers: [{ question, answer, ...topic && { topic } }] })
  const ownOf = (s: any) => s.answers.filter((a: any) => a.topic.startsWith('own_'))
  await ask('Yes, pine wood.', 'Is the box real wood?')
  const [own, ...more] = ownOf(await ask('Yes, pine wood, 24 cm.', 'Is the box  real WOOD?'))
  assert.deepEqual([own.answer, more.length], ['Yes, pine wood, 24 cm.', 0])
  assert.ok(!(await app.visitor('buyer').get('/api/shop/crumbstudio')).answers.some((a: any) => /wood/i.test(a.question)))
  const [again] = ownOf(await shop.seller.put(`${shop.at}/settings`, { answers: [{ topic: own.topic, question: own.question, answer: own.answer, ways: ['Which wood is it?'] }] }))
  assert.deepEqual(again.ways, ['Which wood is it?'])
  assert.deepEqual(ownOf(await ask(null, own.question, own.topic)), [])
})

test('pages: a shared link shows the shop, and nothing a stranger typed can run', async () => {
  await shop.seller.put(`${shop.at}/settings`, { about: '</script><script>alert(1)</script>' })
  const page = await app.visitor('buyer').ask('GET', '/crumbstudio'), html = page.raw.toString()
  assert.match(html, /<title>Crumb Studio<\/title>/)
  assert.doesNotMatch(html, /<script>alert/)
  assert.match(page.headers['content-security-policy'], /script-src 'self'/)
  assert.equal((await app.visitor('buyer').ask('GET', '/nothinghere')).status, 404)
  assert.match((await app.visitor('seller').ask('GET', '/')).raw.toString(), /noindex/)
  assert.equal((await app.visitor('buyer').ask('GET', '/files/../server.ts')).status, 404)
  await shop.seller.put(`${shop.at}/settings`, { about: null })
  for (const at of ['money', 'helpers', 'settings', 'items', 'plan?days=42', 'orders?show=done', 'orders?find=riya', 'today', 'prices', 'notices']) await shop.seller.get(`${shop.at}/${at}`)
  const me = await app.visitor('buyer').signIn('+919800000902'), mine = await me.get('/api/my-orders')
  assert.deepEqual([mine.length, mine[0].shop], [1, 'Gift Corner'])
  assert.equal((await me.get(`/api${mine[0].link}`)).ref, mine[0].ref)
  await app.work()
  app.phones.alerts = []
  assert.deepEqual(await me.post('/api/lost-link', { phone: '+919800000902', ref: 'NOTHERE' }), { ok: true })
  await me.post('/api/lost-link', { phone: '+919800000902', ref: mine[0].ref })
  await app.work()
  assert.equal(app.phones.alerts.length, 1)
})

test('the worker ends, tells and deletes what is over', async () => {
  const b = app.visitor('buyer'), at = await order(b, shop, { phone: '+919800001301', day: soon(40) })
  await paid(b, shop, at)
  const id = await idOf(app, at)
  for (const to of ['in_progress', 'ready']) await shop.seller.post(`${shop.at}/orders/${id}/step`, { to })
  assert.equal(await shop.seller.no('POST', `${shop.at}/orders/${id}/not-collected`), 'TOO_EARLY')
  await app.owner(`update orders set due_at = now() - interval '3 days', due_to = now() - interval '2 days' where id = $1`, [id])
  await shop.seller.post(`${shop.at}/orders/${id}/not-collected`)
  assert.deepEqual([(await b.get(at)).state, (await b.get(at)).refunds], ['cancelled', []])        // the shop keeps what was paid first
  await app.owner(`update media set delete_after = now() - interval '1 day' where delete_after is not null`)
  // A photo whose time is over, but which a talk still shows: it stays, and the cleaning of everything else goes on.
  const [m] = await app.owner('select store_id, id from media where store_id = (select store_id from orders where id = $1) limit 1', [id])
  const [t] = await app.owner(`insert into chats (store_id, customer_id) select store_id, customer_id from orders where id = $1 returning id`, [id])
  await app.owner(`insert into messages (store_id, chat_id, seq, who, photo, screen_key) values ($1, $2, 1, 'buyer', $3, gen_random_uuid())`, [m.store_id, t.id, m.id])
  await app.owner(`update media set delete_after = now() - interval '1 day' where id = $1`, [m.id])
  const { rows } = await app.pool.query('select delete_old() id')
  assert.ok(Array.isArray(rows) && !rows.some((r: any) => r.id === m.id))
  const { QUESTION } = await import('../ops/numbers/watch.mjs' as string), [look] = await app.owner(QUESTION), { now, needs } = (look as any).json_build_object
  assert.ok([now.oldest_job_seconds, now.orders_today, needs.refunds_failed, needs.danger_open, needs.problems_open].every(Number.isInteger), JSON.stringify(look))      // what the alarms read
  for (const sql of ['select * from needs_admin()', 'select * from system_now()', 'select * from desk_shops()']) await app.pool.query(sql)
  await shop.seller.post(`${shop.at}/helpers`, { phone: HELPER, name: 'Ravi' })
  const [h] = (await shop.seller.get(`${shop.at}/helpers`)).filter((x: any) => x.role === 'helper')
  const helper = await app.visitor('seller').signIn(HELPER)
  await helper.get(`${shop.at}/today`)
  await shop.seller.delete(`${shop.at}/helpers/${h.id}`)
  assert.equal(await helper.no('GET', `${shop.at}/today`), 'NOT_YOUR_SHOP')
})

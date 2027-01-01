// What went wrong in the first review: late money, two taps at once, a slow bank, strangers with somebody else's number.
import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import { request } from 'node:http'
import { after, before, test } from 'node:test'
import { type App, startApp } from './app.ts'
import { bag, idOf, openShop, order, OWNER, paid, type Shop, soon } from './world.ts'

let app: App, shop: Shop
before(async () => { app = await startApp('thezeroapp_test_hard'); shop = await openShop(app, OWNER, 'crumbstudio', 'bakery') })
after(() => app.stop())
let n = 0
const phone = () => `+9198000900${String(++n).padStart(2, '0')}`, ref = () => String(Math.floor(Math.random() * 1e12)).padStart(12, '0')
const over = async (at: string) => { await app.owner(`update orders set pay_until = now() - interval '9 minutes' where id = $1`, [await idOf(app, at)]); await app.work() }
const way = (to: 'upi' | 'bank') => app.owner('update money_ways set way = $1', [to])
const sql = async (text: string, values: unknown[] = []) => (await app.owner(text, values))[0] as any

test('paid by UPI in the last minute: the buyer can still say so, and the day is theirs if it is free', async () => {
  const b = app.visitor('buyer'), at = await order(b, shop, { phone: phone(), day: soon(5) }), bill = await b.post(`${at}/bill`)
  await over(at)
  const gone = await b.get(at)
  assert.deepEqual([gone.state, gone.can.claim, gone.can.pay], ['expired', true, false])
  await b.post(`${at}/paid`, { ref: ref() })
  assert.equal((await b.get(at)).paymentBeingChecked, true)
  assert.deepEqual(await shop.seller.post(`${shop.at}/payments/${bill.id}/answer`, { there: true }), { result: 'booked' })

  const at2 = await order(b, shop, { phone: phone(), day: soon(6) }), bill2 = await b.post(`${at2}/bill`)
  await over(at2)
  await shop.seller.put(`${shop.at}/days/${soon(6)}`, { closed: true })
  await b.post(`${at2}/paid`, { ref: ref() })
  assert.deepEqual(await shop.seller.post(`${shop.at}/payments/${bill2.id}/answer`, { there: true }), { result: 'given_back' })
  assert.deepEqual((await b.get(at2)).refunds.map((r: any) => [r.why, r.status]), [['too_late', 'by_hand']])
})

test('opening the payment in the last minute gives time for it, but not for ever', async () => {
  const b = app.visitor('buyer'), at = await order(b, shop, { phone: phone(), day: soon(7) }), id = await idOf(app, at)
  await app.owner(`update orders set pay_until = now() + interval '1 minute' where id = $1`, [id])
  await b.post(`${at}/bill`)
  const left = async () => (await sql('select extract(epoch from pay_until - now()) / 60 m from orders where id = $1', [id])).m
  assert.ok(await left() > 14)
  await app.owner(`update orders set pay_until = now() + interval '1 minute', created_at = now() - interval '2 hours' where id = $1`, [id])
  await b.post(`${at}/bill`)
  assert.ok(await left() < 2)
})

test('a claim nobody looks at: the owner hears it again, and after a day it ends', async () => {
  const b = app.visitor('buyer'), at = await order(b, shop, { phone: phone(), day: soon(8) }), bill = await b.post(`${at}/bill`), old = (time: string) => app.owner(`update payments set claimed_at = now() - $2::interval where id = $1`, [bill.id, time])
  await b.post(`${at}/paid`, { ref: ref() })
  await old('4 hours')
  await app.work()
  assert.ok((await shop.seller.get(`${shop.at}/notices`)).some((x: any) => x.event === 'claim_waiting'))
  await old('25 hours')
  await over(at)
  const o = await b.get(at)
  assert.deepEqual([o.state, o.paymentBeingChecked, o.can.claim], ['expired', false, true])
})

test('the bank: a failed try and then a paid one is found without any message, also by two workers at once', async () => {
  await way('bank')
  const b = app.visitor('buyer'), at = await order(b, shop, { phone: phone(), day: soon(9) }), bill = await b.post(`${at}/bill`), due = () => app.owner(`update payments set ask_at = now() where id = $1`, [bill.id])
  app.bank.pay(bill.id, { status: 'failed' })
  await due()
  await app.work()
  assert.equal((await sql('select status from payments where id = $1', [bill.id])).status, 'failed')
  app.bank.pay(bill.id)
  await due()
  await Promise.all([app.work(), app.work()])
  assert.deepEqual([(await b.get(at)).state, (await b.get(at)).money.paidPaise], ['confirmed', 60_000])
  await way('upi')
})

test('a refund the bank is still working on is no failed try, and a refused one can be tried again from the desk', async () => {
  await way('bank')
  const b = app.visitor('buyer'), at = await order(b, shop, { phone: phone(), day: soon(10) }), bill = await b.post(`${at}/bill`)
  app.bank.pay(bill.id)
  await b.post(`${at}/check`)
  app.bank.refundsWork = false
  await b.post(`${at}/cancel`)
  for (let i = 0; i < 10; i++) { await app.owner(`update jobs set run_at = now() where kind = 'refund' and done_at is null`); await app.work() }
  const job = await sql(`select tries, done_at from jobs where kind = 'refund' order by created_at desc limit 1`)
  assert.deepEqual([job.tries, job.done_at, (await b.get(at)).refunds[0].status], [0, null, 'queued'])
  await app.owner(`update refunds set status = 'failed' where status = 'queued'`)
  await app.owner(`update jobs set done_at = now(), outcome = 'FAILED' where kind = 'refund' and done_at is null`)
  app.bank.refundsWork = true
  const who = (await sql('select id from users limit 1')).id
  await app.owner(`insert into desk_people (user_id, level, app_secret) values ($1, 'act', 'none')`, [who])
  assert.equal((await app.pool.query('select desk_refund($1, null, $2) n', [who, 'The bank works again'])).rows[0].n, 1)
  await app.work()
  assert.equal((await b.get(at)).refunds[0].status, 'sent')
  await way('upi')
})

test('two dates that change places, cancelling and ordering at the same moment: nobody waits for ever, and the days add up', async () => {
  const b = app.visitor('buyer'), [x, y] = [soon(20), soon(23)], ats: string[] = []
  for (const day of [x, y, x, y]) { const at = await order(b, shop, { phone: phone(), day }); await paid(b, shop, at); ats.push(at) }
  const ids = await Promise.all(ats.map(at => idOf(app, at))), swap = (i: number, day: string) => shop.seller.no('POST', `${shop.at}/orders/${ids[i]}/date`, { day, hour: '12:00', agreed: true })
  const all = await Promise.all([swap(0, y), swap(1, x), swap(2, y), b.no('POST', `${ats[3]}/cancel`), b.no('POST', '/api/shop/crumbstudio/orders', bag(shop, { phone: phone(), day: x }))])
  assert.deepEqual(all, Array(5).fill('200'))
  for (const day of [x, y]) assert.equal((await sql('select used from store_days where day = $1', [day])).used, (await sql('select coalesce(sum(points), 0)::int n from day_holds where day = $1', [day])).n)
  assert.equal(await shop.seller.no('POST', `${shop.at}/orders/${ids[0]}/date`, { day: soon(500), hour: '12:00', agreed: true }), 'TOO_FAR')
})

test('a price that was accepted but not paid can be booked again while it is open', async () => {
  const b = app.visitor('buyer'), day = soon(30), { link } = await b.post('/api/shop/crumbstudio/prices', { screenKey: randomUUID(), name: 'Kiran', phone: phone(), wish: 'A castle', day }), at = `/api${new URL(link).pathname}`
  const [q] = await shop.seller.get(`${shop.at}/prices`), yes = () => b.post(`${at}/yes`, { handover: 'pickup', day, hour: '15:00', words: 'Ira' })
  await shop.seller.post(`${shop.at}/prices/${q.id}`, { title: 'Castle cake', totalPaise: 450_000, points: 2 })
  const first = `/api${new URL((await yes()).link).pathname}`, bill = await b.post(`${first}/bill`)
  await over(first)
  assert.deepEqual([(await b.get(at)).status, (await b.get(at)).order], ['sent', null])
  const second = `/api${new URL((await yes()).link).pathname}`
  assert.notEqual(second, first)
  // And now the money for the first one comes after all. It cannot count twice.
  await b.post(`${first}/paid`, { ref: ref() })
  assert.deepEqual(await shop.seller.post(`${shop.at}/payments/${bill.id}/answer`, { there: true }), { result: 'given_back' })
})

test('"somebody is ill" rings every time, and a stranger in another talk cannot make it silent', async () => {
  const b = app.visitor('buyer'), number = phone(), at = await order(b, shop, { phone: number, day: soon(33) })
  await paid(b, shop, at)
  const id = await idOf(app, at)
  await app.owner(`update orders set state = 'ready' where id = $1`, [id])
  await shop.seller.post(`${shop.at}/orders/${id}/cash`, { paise: 60_000, leftPaise: 60_000 })
  await shop.seller.post(`${shop.at}/orders/${id}/hand-over`, { code: (await b.get(at)).code })
  const danger = async () => (await shop.seller.get(`${shop.at}/notices`)).filter((x: any) => x.event === 'danger').length
  for (const text of ['My son feels sick', 'Now my daughter too']) await b.post(`${at}/report`, { ill: true, text })
  assert.equal(await danger(), 2)
  await app.visitor('buyer').post('/api/shop/crumbstudio/chat', { name: 'Somebody', phone: number, text: 'Hello', key: randomUUID() })
  const other = (await shop.seller.get(`${shop.at}/chats`)).find((t: any) => t.last === 'Hello')
  await shop.seller.post(`${shop.at}/chats/${other.id}`, { text: 'Hello', key: randomUUID() })
  assert.equal(await danger(), 2)
  const own = await shop.seller.post(`${shop.at}/orders/${id}/chat`)
  const seen = await shop.seller.get(`${shop.at}/chats/${own.id}`)
  assert.deepEqual([seen.proven, seen.orders.length], [true, 1])
  await shop.seller.post(`${shop.at}/chats/${own.id}`, { text: 'Please see a doctor now', key: randomUUID() })
  assert.equal(await danger(), 0)
  assert.equal((await b.get(`/api${(await b.post(`${at}/chat`)).link}`)).messages[0].body, 'Please see a doctor now')
})

test('words that changed after the design need a new design', async () => {
  const item = await shop.seller.post(`${shop.at}/items`, { title: 'Photo cake', live: true, foodMark: 'veg', designFirst: true, sizes: [{ pricePaise: 90_000 }] }), b = app.visitor('buyer')
  const at = await order(b, shop, { phone: phone(), day: soon(36), items: [{ sizeId: item.sizes[0].id, answers: { words: 'Asha' } }] })
  await paid(b, shop, at)
  const id = await idOf(app, at), photo = randomUUID(), { store_id } = await sql('select store_id from orders where id = $1', [id])
  await app.owner(`insert into media (id, store_id, purpose, content_type, bytes, is_private) values ($1, $2, 'order', 'image/png', 1, true)`, [photo, store_id])
  await shop.seller.post(`${shop.at}/orders/${id}/design`, { photo })
  const shown = (await b.get(at)).questions.design
  await b.post(`${at}/change`, { field: 'words', text: 'Aisha' })
  assert.equal((await b.get(at)).questions.design, null)
  assert.equal(await b.no('POST', `${at}/design`, { design: shown.id, yes: true }), 'QUESTION_CLOSED')
})

test('nobody came, and it was paid in full: the first part stays, the rest goes back, also in cash', async () => {
  const b = app.visitor('buyer'), at = await order(b, shop, { phone: phone(), day: soon(37) })
  await paid(b, shop, at)
  const id = await idOf(app, at)
  await shop.seller.post(`${shop.at}/orders/${id}/step`, { to: 'ready' })
  await shop.seller.post(`${shop.at}/orders/${id}/cash`, { paise: 60_000, leftPaise: 60_000 })
  await app.owner(`update orders set due_at = now() - interval '3 days', due_to = now() - interval '2 days' where id = $1`, [id])
  await shop.seller.post(`${shop.at}/orders/${id}/not-collected`)
  assert.deepEqual((await b.get(at)).refunds, [])
  assert.match((await sql('select title from tasks where order_id = $1', [id])).title, /^Give the cash back/)
})

test('odd input gets a plain no, never a broken page', async () => {
  const { seller, at } = shop, b = app.visitor('buyer'), to = '/api/shop/crumbstudio/orders', made = await order(b, shop, { phone: phone(), day: soon(40) })
  assert.equal(await b.no('GET', '/api/shop/a%00b'), 'NOT_FOUND')
  assert.equal(await b.no('POST', to, bag(shop, { name: 'Riya\ud800' })), 'BAD_INPUT')
  assert.equal(await b.no('POST', `${made}/paid`, { ref: { toString: 1 } }), 'BAD_INPUT')
  assert.equal(await seller.no('PUT', `${at}/settings`, { handle: 'giftcorner' }), '200')
  assert.equal(await seller.no('PUT', `${at.replace('crumbstudio', 'giftcorner')}/settings`, { handle: 'crumbstudio' }), '200')
  assert.equal(await seller.no('PUT', `${at}/settings`, { address: { text: 'x' } }), 'BAD_INPUT')
  assert.equal(await seller.no('POST', `${at}/items`, { title: 'X', sizes: [{ pricePaise: 10_050 }] }), 'BAD_INPUT')       // half a rupee
  assert.equal(await seller.no('PUT', `${at}/sizes/${shop.size}/stock`, { add: 1 }), 'ITEM_NOT_FOUND')                      // made for each order, never a ready box
  const second = await app.visitor('seller').signIn('+919000000055')
  await second.post('/api/shops', { kind: 'bakery', handle: 'secondshop', name: 'Second' })
  assert.equal(await second.no('PUT', '/api/shops/secondshop/settings', { handle: 'crumbstudio' }), 'NAME_TAKEN')
  assert.equal((await sql(`select count(*)::int n from problems where event = 'request_failed'`)).n, 0)
})

test('a large photo is refused before it is read, when the person may not send one', async () => {
  const status = await new Promise<number>((done, fail) => {
    const req = request({ host: '127.0.0.1', port: app.port, method: 'POST', path: `${shop.at}/photos?for=item`, headers: { host: 'seller.localhost', 'content-type': 'image/jpeg', 'content-length': 7_000_000 } }, res => { done(res.statusCode!); req.destroy() })
    req.on('error', fail)
    req.write(Buffer.alloc(1000))                            // and then nothing more
  })
  assert.equal(status, 401)
})

test('a page that closes while we check who it is leaves no open line behind', async () => {
  const at = await order(app.visitor('buyer'), shop, { phone: phone(), day: soon(41) }), path = `/api/live?kind=order&link=${at.split('/').at(-1)}`
  for (let i = 0; i < 60; i++) await new Promise<void>(done => {
    const req = request({ host: '127.0.0.1', port: app.port, path, headers: { host: 'buyer.localhost' } })
    req.on('error', () => done()).on('close', () => done())
    req.end(() => setTimeout(() => req.destroy(), i % 4))
  })
  await new Promise(r => setTimeout(r, 300))
  const status = await new Promise<number>((done, fail) => { const req = request({ host: '127.0.0.1', port: app.port, path, headers: { host: 'buyer.localhost' } }, res => { done(res.statusCode!); req.destroy() }); req.on('error', fail); req.end() })
  assert.equal(status, 200)                                  // 60 lost ones would be over the limit of 50
})

test('money that was sent by hand, and a payment that is not there: the open page of the shop hears that the notice is over', async () => {
  const b = app.visitor('buyer'), gone = await order(b, shop, { phone: phone(), day: soon(43) }), none = await order(b, shop, { phone: phone(), day: soon(43) })
  await paid(b, shop, gone)
  await b.post(`${gone}/cancel`, { reason: 'The party moved' })
  const bill = await b.post(`${none}/bill`)
  await b.post(`${none}/paid`, { ref: ref() })
  let heard = 0
  const line = request({ host: '127.0.0.1', port: app.port, path: '/api/live?shop=crumbstudio', headers: { host: 'seller.localhost', cookie: shop.seller.cookie } }, res => res.on('data', d => { heard += String(d).split('data: news').length - 1 }))
  line.on('error', () => {}).end()
  await new Promise(r => setTimeout(r, 500))
  const back = (await sql('select r.id from refunds r join payments p on p.id = r.payment_id where p.order_id = $1', [await idOf(app, gone)])).id
  for (const [path, body] of [[`refunds/${back}/sent`, {}], [`payments/${bill.id}/answer`, { there: false }]] as const) {
    heard = 0
    await shop.seller.post(`${shop.at}/${path}`, body)
    await new Promise(r => setTimeout(r, 300))
    assert.ok(heard > 0)
  }
  line.destroy()
})

// ── from the second review ──
test('a storm of new dates and timers: nobody gets "busy", and the days add up', async () => {
  const b = app.visitor('buyer'), days = [soon(50), soon(52), soon(54), soon(56)], ids: string[] = []
  for (const day of days) for (let i = 0; i < 3; i++) { const at = await order(b, shop, { phone: phone(), day }); await paid(b, shop, at); ids.push(await idOf(app, at)) }
  const open: string[] = []
  for (const day of days) open.push(await order(b, shop, { phone: phone(), day }))
  await app.owner(`update orders set pay_until = now() - interval '9 minutes' where state = 'pending_payment'`)
  const { runTimers } = await import('../src/modules/orders/index.ts'), all: Promise<unknown>[] = []
  for (let round = 0; round < 6; round++) {
    ids.forEach((id, i) => all.push(shop.seller.no('POST', `${shop.at}/orders/${id}/date`, { day: days[(i * 7 + round * 3) % 4], hour: '12:00', agreed: (i + round) % 2 === 0 })))
    all.push(runTimers())
  }
  assert.deepEqual((await Promise.all(all)).filter(x => ['BUSY', 'SOMETHING_BROKE'].includes(x as string)), [])
  for (const day of days) assert.equal((await sql('select used from store_days where day = $1', [day])).used, (await sql('select coalesce(sum(points), 0)::int n from day_holds where day = $1', [day])).n)
  assert.equal((await sql(`select count(*)::int n from problems where event = 'timer_failed'`)).n, 0)
  assert.equal((await sql(`select count(*)::int n from orders where state = 'pending_payment' and pay_until < now()`)).n, 0)      // one in each step, until none is left
})

test('nothing can be promised for a day that is too far or already over', async () => {
  const b = app.visitor('buyer'), far = soon(500)
  assert.equal(await b.no('POST', '/api/shop/crumbstudio/orders', bag(shop, { phone: phone(), day: far })), 'TOO_FAR')
  assert.equal(await b.no('POST', '/api/shop/crumbstudio/prices', { screenKey: randomUUID(), name: 'Kiran', phone: phone(), wish: 'A castle', day: far }), 'TOO_FAR')
  const at = await order(b, shop, { phone: phone(), day: soon(60) }), id = await idOf(app, at)
  await paid(b, shop, at)
  assert.equal(await b.no('POST', `${at}/change`, { field: 'hour', day: far, hour: '12:00' }), 'TOO_FAR')
  await shop.seller.post(`${shop.at}/orders/${id}/date`, { day: soon(62), hour: '12:00' })
  const q = (await b.get(at)).questions.date
  await app.owner(`update date_questions set new_due_at = now() - interval '3 hours', new_due_to = now() - interval '2 hours' where id = $1`, [q.id])
  assert.equal(await b.no('POST', `${at}/date`, { question: q.id, answer: 'yes' }), 'TOO_SOON')
  // Paid late, and the promised hour has gone by: the money goes back.
  const late = await order(b, shop, { phone: phone(), day: soon(63) }), bill = await b.post(`${late}/bill`)
  await over(late)
  await b.post(`${late}/paid`, { ref: ref() })
  await app.owner(`update orders set due_at = now() - interval '3 hours', due_to = now() - interval '2 hours' where id = $1`, [await idOf(app, late)])
  assert.deepEqual(await shop.seller.post(`${shop.at}/payments/${bill.id}/answer`, { there: true }), { result: 'given_back' })
})

test('"I paid" said again after a lost answer is the same claim, also after the price changed', async () => {
  const b = app.visitor('buyer'), at = await order(b, shop, { phone: phone(), day: soon(65) }), id = await idOf(app, at)
  await paid(b, shop, at)
  await b.post(`${at}/bill`)
  await shop.seller.post(`${shop.at}/orders/${id}/price`, { totalPaise: 150_000, reason: 'Bigger' })
  await b.post(`${at}/price`, { question: (await b.get(at)).questions.price.id, yes: true })
  await b.post(`${at}/bill`)
  const said = { ref: ref() }
  assert.deepEqual([await b.post(`${at}/paid`, said), await b.post(`${at}/paid`, said)], [{ status: 'claimed' }, { status: 'claimed' }])
})

test('twenty double taps are twenty orders and twenty wishes', async () => {
  const b = app.visitor('buyer'), links = new Set<string>()
  for (let i = 0; i < 20; i++) {
    const one = bag(shop, { phone: phone(), day: soon(70 + i), items: [{ sizeId: shop.size, answers: { choice_1: 'With egg', words: 'x' } }] }), wish = { screenKey: randomUUID(), name: 'Kiran', phone: phone(), wish: 'A castle', day: soon(70) }
    for (const [path, body] of [['orders', one], ['prices', wish]] as const) {
      const [x, y] = await Promise.all([b.post(`/api/shop/crumbstudio/${path}`, body), b.post(`/api/shop/crumbstudio/${path}`, body)])
      assert.equal(x.link, y.link)
      links.add(x.link)
    }
  }
  assert.equal(links.size, 40)
})

test('a helper sees the wish, but no amount', async () => {
  const b = app.visitor('buyer'), { link } = await b.post('/api/shop/crumbstudio/prices', { screenKey: randomUUID(), name: 'Meera', phone: phone(), wish: 'A boat', day: soon(66) })
  const q = (await shop.seller.get(`${shop.at}/prices`)).find((x: any) => x.buyer === 'Meera')
  await shop.seller.post(`${shop.at}/prices/${q.id}`, { title: 'Boat cake', totalPaise: 777_000, points: 2 })
  await shop.seller.post(`${shop.at}/helpers`, { phone: '+919000000044', name: 'Ravi' })
  const helper = await app.visitor('seller').signIn('+919000000044')
  for (const path of ['', `/${q.id}`]) assert.doesNotMatch(JSON.stringify(await helper.get(`${shop.at}/prices${path}`)), /Paise/)
  assert.ok(link)
})

test('a shop photo that is too large is refused, and files of another release are not mixed in', async () => {
  const big = Buffer.concat([Buffer.from('ffd8ffc0000b080001000101011100ffda0008010100003f00', 'hex'), Buffer.alloc(1_100_000, 0x55), Buffer.from('ffd9', 'hex')]), jpg = { 'content-type': 'image/jpeg' }
  assert.equal((await shop.seller.ask('POST', `${shop.at}/photos?for=item`, big, jpg)).data.error, 'TOO_BIG')
  assert.equal((await shop.seller.ask('POST', `${shop.at}/photos?for=order`, big, jpg)).status, 200)
  const b = app.visitor('buyer'), file = /\/files\/([0-9a-f]{10})\/look\.css/.exec((await b.get('/crumbstudio')) as string)!
  assert.deepEqual([(await b.ask('GET', file[0])).status, (await b.ask('GET', file[0].replace(file[1]!, '0000000000'))).status], [200, 404])
})

// Last, because it cuts every line of this app to the database.
test('the database goes away for a moment: the app lives on', async () => {
  const b = app.visitor('buyer'), busy = Array.from({ length: 12 }, () => b.ask('GET', '/api/shop/crumbstudio'))
  await app.owner(`select pg_terminate_backend(pid) from pg_stat_activity where datname = current_database() and usename = 'app_user'`)
  await Promise.all(busy)
  await new Promise(r => setTimeout(r, 300))
  assert.equal((await b.ask('GET', '/api/shop/crumbstudio')).status, 200)
})

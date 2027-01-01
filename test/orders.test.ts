// One order from the shop page to the handover, and every way it can go wrong.
import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import { after, before, test } from 'node:test'
import { type App, startApp } from './app.ts'
import { bag, BUYER, HELPER, idOf, openShop, order, OWNER, paid, type Shop, soon } from './world.ts'

let app: App, shop: Shop
before(async () => { app = await startApp('thezeroapp_test_orders'); shop = await openShop(app, OWNER, 'crumbstudio', 'bakery') })
after(() => app.stop())

test('from the shop page to the handover', async () => {
  const buyer = app.visitor('buyer'), page = await buyer.get('/api/shop/crumbstudio')
  assert.equal(page.items[0].title, 'Chocolate cake')
  assert.doesNotMatch(JSON.stringify(page), /Lake Road|9000000001.*Lake|points/)
  const days = await buyer.get(`/api/shop/crumbstudio/days?bag=${shop.size}:1`)
  assert.equal(days[0].free, false)                          // one day of notice
  assert.ok(days.some((d: any) => d.free && d.hours.includes('16:00')))

  const at = await order(buyer, shop), o = await buyer.get(at)
  assert.equal(o.state, 'pending_payment')
  assert.equal(o.money.advancePaise, 60_000)
  assert.equal(o.address, null)
  assert.deepEqual(o.items[0].answers, { 'With or without egg': 'With egg', 'Words on the cake': 'Happy birthday Asha' })

  const bill = await buyer.post(`${at}/bill`)
  assert.match(bill.link, /^upi:\/\/pay\?pa=crumb%40okaxis&pn=Crumb%20Studio&am=600\.00&cu=INR/)
  assert.equal((await buyer.post(`${at}/bill`)).id, bill.id)
  assert.equal(await buyer.no('POST', `${at}/paid`, { ref: '123' }), 'BAD_INPUT')
  await buyer.post(`${at}/paid`, { ref: '123456789012' })
  assert.equal((await buyer.get(at)).state, 'pending_payment')  // saying it is not enough
  const today = await shop.seller.get(`${shop.at}/today`)
  assert.equal(today.payments[0].ref, '123456789012')
  assert.deepEqual(await shop.seller.post(`${shop.at}/payments/${bill.id}/answer`, { there: true }), { result: 'booked' })
  const booked = await buyer.get(at)
  assert.equal(booked.stage, 'Booked')
  assert.equal(booked.address.note, 'Blue gate')

  const id = await idOf(app, at), seen = await shop.seller.get(`${shop.at}/orders/${id}`)
  assert.equal(seen.work.length, 1)
  assert.doesNotMatch(JSON.stringify(seen), /"code"/)
  const ticked = await shop.seller.post(`${shop.at}/plan/${seen.work[0].id}/done`)
  assert.equal(ticked.allDone, true)
  assert.equal(await buyer.no('POST', `${at}/cancel`), 'TOO_LATE_TO_CANCEL')
  await shop.seller.post(`${shop.at}/orders/${id}/step`, { to: 'ready' })
  assert.equal((await buyer.get(at)).code, null)             // not before everything is paid
  assert.equal(await shop.seller.no('POST', `${shop.at}/orders/${id}/hand-over`, { code: '0000' }), 'BALANCE_DUE')
  await shop.seller.post(`${shop.at}/orders/${id}/cash`, { paise: 60_000, leftPaise: 60_000 })
  assert.equal(await shop.seller.no('POST', `${shop.at}/orders/${id}/cash`, { paise: 60_000, leftPaise: 60_000 }), 'ORDER_CHANGED')
  const { code } = await buyer.get(at), wrong = code === '1234' ? '4321' : '1234'
  assert.equal(await shop.seller.no('POST', `${shop.at}/orders/${id}/hand-over`, { code: wrong }), 'WRONG_CODE')
  assert.equal((await shop.seller.post(`${shop.at}/orders/${id}/hand-over`, { code })).state, 'handed_over')

  await buyer.post(`${at}/review`, { stars: 5, words: 'Lovely' })
  const shown = await buyer.get('/api/shop/crumbstudio'), { items: [about] } = shown.reviews.find((r: any) => r.words === 'Lovely')
  assert.deepEqual([shown.items.find((i: any) => i.id === about).stars, typeof shown.cancelHours, shown.dayNow], [{ count: 1, average: 5 }, 'number', undefined])
  assert.equal(await buyer.no('POST', `${at}/review`, { stars: 1 }), 'ALREADY_REVIEWED')
  await buyer.post(`${at}/report`, { ill: true, text: 'My son feels sick' })
  const notices = await shop.seller.get(`${shop.at}/notices`)
  assert.equal(notices[0].tone, 'danger')
  assert.equal(await shop.seller.no('POST', `${shop.at}/notices/${notices[0].id}/done`, {}), 'NOT_FOUND')
})

test('no cake without an answer about egg, and no price from the page', async () => {
  const b = app.visitor('buyer'), to = '/api/shop/crumbstudio/orders'
  const without = await b.ask('POST', to, bag(shop, { items: [{ sizeId: shop.size, answers: { words: 'No words' } }] }))
  assert.deepEqual([without.data.error, without.data.field], ['ANSWER_NEEDED', 'choice_1'])
  assert.equal(await b.no('POST', to, bag(shop, { items: [{ sizeId: shop.size, answers: { choice_1: 'With egg' } }] })), 'ANSWER_NEEDED')
  const old = await b.ask('POST', to, bag(shop, { expectedPaise: 1_000 }))
  assert.deepEqual([old.data.error, old.data.totalPaise], ['PRICE_CHANGED', 120_000])
  assert.equal(await b.no('POST', to, bag(shop, { day: soon(0) })), 'TOO_SOON')
  assert.equal(await b.no('POST', to, bag(shop, { hour: '21:00' })), 'OUTSIDE_HOURS')
  assert.equal(await b.no('POST', to, bag(shop, { handover: 'courier' })), 'BAD_INPUT')
  const extra = await b.get(await order(b, shop, { phone: '+919800000050', items: [{ sizeId: shop.size, answers: { choice_1: 'Without egg', words: 'No words' } }] }))
  assert.equal(extra.money.totalPaise, 130_000)
})

test('a double tap is one order, and a day never holds more than it can', async () => {
  const b = app.visitor('buyer'), day = soon(12), same = bag(shop, { phone: '+919800000060', day })
  const [x, y] = await Promise.all([b.ask('POST', '/api/shop/crumbstudio/orders', same), b.ask('POST', '/api/shop/crumbstudio/orders', same)])
  assert.deepEqual([x.status, y.status, x.data.link], [200, 200, y.data.link])
  assert.equal((await b.post('/api/shop/crumbstudio/orders', same)).link, x.data.link)
  // 8 points in a day, 2 are gone. Ten buyers want 2 each at the same moment: three get a place.
  const all = await Promise.all(Array.from({ length: 10 }, (_, i) => app.visitor('buyer').no('POST', '/api/shop/crumbstudio/orders', bag(shop, { phone: `+9198000001${10 + i}`, day }))))
  assert.deepEqual(all.sort(), [...Array(3).fill('200'), ...Array(7).fill('DAY_FULL')])
  const [d] = await app.owner('select used from store_days where day = $1', [day])
  assert.equal(d!.used, 8)
})

test('ready boxes: the last one is sold once, and comes back when nobody pays', async () => {
  const box = { items: [{ sizeId: shop.box, quantity: 2, answers: { choice_1: 'With egg', words: 'No words' } }], day: soon(6) }
  const all = await Promise.all([1, 2, 3].map(i => app.visitor('buyer').no('POST', '/api/shop/crumbstudio/orders', bag(shop, { ...box, phone: `+91980000020${i}` }))))
  assert.deepEqual(all.sort(), ['200', 'OUT_OF_STOCK', 'OUT_OF_STOCK'])
  await app.owner(`update orders set pay_until = now() - interval '1 minute' where state = 'pending_payment'`)
  await app.work()
  const [s] = await app.owner('select stock from offering_variants where id = $1', [shop.box])
  assert.equal(s!.stock, 3)
  const [left] = await app.owner('select coalesce(sum(used), 0)::int n from store_days d where not exists (select from orders o join day_holds h on h.order_id = o.id where h.day = d.day)')
  assert.equal(left!.n, 0)
})

test('the bank: paid once, paid twice, another amount, too late, and a message that is not signed', async () => {
  await app.owner(`update money_ways set way = 'bank' where store_id = (select id from stores where handle = 'crumbstudio')`)
  const b = app.visitor('buyer'), at = await order(b, shop, { phone: '+919800000301', day: soon(20) }), bill = await b.post(`${at}/bill`)
  assert.equal(bill.ticket, `ticket-${bill.id}`)
  const news = (id: string) => { const raw = Buffer.from(JSON.stringify({ id, billId: bill.id })); return b.ask('POST', '/api/bank', raw, { 'x-sign': app.bank.sign(raw) }) }
  assert.equal((await b.ask('POST', '/api/bank', Buffer.from('{}'), { 'x-sign': 'wrong' })).data.error, 'BAD_SIGNATURE')
  app.bank.pay(bill.id, { paise: 100 })
  await news('n1')
  assert.equal((await b.get(at)).state, 'pending_payment')
  app.bank.pay(bill.id)
  await Promise.all([news('n2'), news('n2'), news('n3'), b.post(`${at}/check`)])
  assert.equal((await b.get(at)).money.paidPaise, 60_000)
  app.bank.pay(bill.id)
  await news('n4')
  await app.work()
  const o = await b.get(at)
  assert.deepEqual([o.money.paidPaise, o.refunds.map((r: any) => [r.why, r.paise, r.status])], [60_000, [['other_amount', 100, 'sent'], ['paid_twice', 60_000, 'sent']]])
  assert.equal(app.bank.refunds.size, 2)

  // The day went to somebody else meanwhile, and then the money comes.
  const late = await order(b, shop, { phone: '+919800000302', day: soon(27) }), lateBill = await b.post(`${late}/bill`), id = await idOf(app, late)
  await app.owner(`update orders set state = 'expired' where id = $1`, [id])
  await shop.seller.put(`${shop.at}/days/${soon(27)}`, { holds: 1 })
  app.bank.pay(lateBill.id)
  await b.post(`${late}/check`)
  await app.work()
  const end = await b.get(late)
  assert.deepEqual([end.state, end.refunds[0].why, end.refunds[0].status], ['expired', 'too_late', 'sent'])
  await shop.seller.put(`${shop.at}/days/${soon(27)}`, { holds: null })
  const late2 = await order(b, shop, { phone: '+919800000303', day: soon(27) }), bill2 = await b.post(`${late2}/bill`)
  await app.owner(`update orders set state = 'expired' where id = $1`, [await idOf(app, late2)])
  app.bank.pay(bill2.id)
  await b.post(`${late2}/check`)
  assert.equal((await b.get(late2)).state, 'confirmed')      // still free, so it counts
  await app.owner(`update money_ways set way = 'upi'`)
})

test('cancelling: all back before the work starts, and the day is free again', async () => {
  const b = app.visitor('buyer'), day = soon(33), at = await order(b, shop, { phone: '+919800000401', day })
  await paid(b, shop, at)
  const gone = await b.post(`${at}/cancel`, { reason: 'The party moved' })
  assert.deepEqual([gone.state, gone.refunds[0].paise, gone.refunds[0].status], ['cancelled', 60_000, 'by_hand'])
  const [d] = await app.owner('select used from store_days where day = $1', [day])
  assert.equal(d!.used, 0)
  const { toSendBack } = await shop.seller.get(`${shop.at}/money`), mine = toSendBack.find((r: any) => r.phone === '+919800000401')
  await shop.seller.post(`${shop.at}/refunds/${mine.id}/sent`)
  assert.equal(await shop.seller.no('POST', `${shop.at}/refunds/${mine.id}/sent`), 'NOTHING_TO_DECIDE')
  assert.equal((await b.get(at)).refunds[0].status, 'sent')
})

test('another date needs a yes, silence is a no, and the helper may ask but not decide', async () => {
  await shop.seller.post(`${shop.at}/helpers`, { phone: HELPER, name: 'Ravi' })
  const helper = await app.visitor('seller').signIn(HELPER), b = app.visitor('buyer'), day = soon(40), next = soon(42), at = await order(b, shop, { phone: '+919800000501', day })
  await paid(b, shop, at)
  const id = await idOf(app, at), used = async (d: string) => (await app.owner('select used from store_days where day = $1', [d]))[0]?.used ?? 0
  assert.equal(await helper.no('POST', `${shop.at}/orders/${id}/date`, { day: next, hour: '12:00', canCancel: true }), 'OWNER_ONLY')
  assert.equal(await helper.no('POST', `${shop.at}/orders/${id}/date`, { day: next, hour: '12:00', agreed: true }), 'OWNER_ONLY')
  await helper.post(`${shop.at}/orders/${id}/date`, { day: next, hour: '12:00' })
  assert.deepEqual([await used(day), await used(next)], [2, 2])          // both kept until the answer
  await app.owner(`update date_questions set ends_at = now() - interval '1 minute' where order_id = $1`, [id])
  await app.work()
  assert.deepEqual([await used(day), await used(next)], [2, 0])
  assert.equal((await b.get(at)).questions.date, null)
  await helper.post(`${shop.at}/orders/${id}/date`, { day: next, hour: '12:00' })
  const q = (await b.get(at)).questions.date
  const moved = await b.post(`${at}/date`, { question: q.id, answer: 'yes' })
  assert.equal(new Date(moved.due).toISOString(), new Date(`${next}T12:00:00+05:30`).toISOString())
  assert.deepEqual([await used(day), await used(next)], [0, 2])
  assert.equal((await shop.seller.get(`${shop.at}/orders/${id}`)).work[0].last, (await app.owner(`select ($1::date - 1)::text d`, [next]))[0]!.d)      // before 1 PM: made the day before

  // A new price: only with a yes, and only the owner asks.
  assert.equal(await helper.no('POST', `${shop.at}/orders/${id}/price`, { totalPaise: 150_000, reason: 'Bigger' }), 'OWNER_ONLY')
  await shop.seller.post(`${shop.at}/orders/${id}/price`, { totalPaise: 150_000, reason: 'Bigger' })
  assert.equal((await b.get(at)).money.totalPaise, 120_000)
  await b.post(`${at}/price`, { question: (await b.get(at)).questions.price.id, yes: true })
  assert.equal((await b.get(at)).money.totalPaise, 150_000)
  await assert.rejects(app.owner('update orders set total_paise = 1000 where id = $1', [id]), /PRICE_NEEDS_BUYER_YES/)
  // A helper never sees an amount that is not for the door.
  const seen = JSON.stringify(await helper.get(`${shop.at}/orders/${id}`))
  assert.doesNotMatch(seen, /150000|totalPaise|pricePaise/)
  assert.equal(await helper.no('GET', `${shop.at}/money`), 'OWNER_ONLY')
})

test('words may change until the work starts, and other wishes need the shop', async () => {
  const b = app.visitor('buyer'), at = await order(b, shop, { phone: '+919800000601', day: soon(50) })
  await paid(b, shop, at)
  const id = await idOf(app, at)
  const c = await b.post(`${at}/change`, { field: 'words', text: 'Happy birthday Ira' })
  assert.deepEqual([c.changes[0].was, c.items[0].answers['Words on the cake']], ['Happy birthday Asha', 'Happy birthday Ira'])
  await b.post(`${at}/change`, { field: 'hour', day: soon(50), hour: '18:00' })
  assert.equal(await b.no('POST', `${at}/change`, { field: 'other', text: 'More candles' }), 'QUESTION_OPEN')
  const q = (await shop.seller.get(`${shop.at}/orders/${id}`)).questions.change
  await shop.seller.post(`${shop.at}/orders/${id}/change`, { question: q.id, yes: true })
  assert.match((await b.get(at)).due, /T12:30:00/)
  await shop.seller.post(`${shop.at}/orders/${id}/step`, { to: 'in_progress' })
  assert.equal(await b.no('POST', `${at}/change`, { field: 'words', text: 'Too late' }), 'TOO_LATE_TO_CHANGE')
})

test('a price on request becomes an order', async () => {
  const b = app.visitor('buyer'), day = soon(60)
  const { link } = await b.post('/api/shop/crumbstudio/prices', { screenKey: randomUUID(), name: 'Kiran', phone: '+919800000701', wish: 'A castle with three towers', day })
  const at = `/api${new URL(link).pathname}`, [q] = await shop.seller.get(`${shop.at}/prices`)
  assert.equal(await b.no('POST', `${at}/yes`, { handover: 'pickup', day, hour: '15:00', words: 'Ira' }), 'QUOTE_ENDED')
  await shop.seller.post(`${shop.at}/prices/${q.id}`, { title: 'Castle cake', totalPaise: 450_000, points: 8 })
  assert.equal(await shop.seller.no('POST', `${shop.at}/prices/${q.id}`, { title: 'Castle cake', totalPaise: 900_000 }), 'QUOTE_FROZEN')
  assert.equal(await b.no('POST', `${at}/yes`, { handover: 'pickup', day, hour: '15:00' }), 'ANSWER_NEEDED')
  // The page shows only days that the answer then takes: the usual notice, and the size of this one.
  const free = async (on: string) => (await b.get(`${at}/days?from=${on}&days=1`))[0].free
  assert.deepEqual([await free(soon(0)), await free(day)], [false, true])
  await shop.seller.put(`${shop.at}/days/${day}`, { holds: 7 })
  assert.equal(await free(day), false)
  await shop.seller.put(`${shop.at}/days/${day}`, { holds: 8 })
  const first = await b.post(`${at}/yes`, { handover: 'pickup', day, hour: '15:00', words: 'Ira' }), again = await b.post(`${at}/yes`, { handover: 'pickup', day, hour: '15:00', words: 'Ira' })
  assert.equal(first.link, again.link)
  assert.equal((await b.get(`/api${new URL(first.link).pathname}`)).money.totalPaise, 450_000)
})

test('alerts: only with a proven number and a yes, one for each thing, and never a price', async () => {
  const b = app.visitor('buyer'), phone = '+919800000801', at = await order(b, shop, { phone, day: soon(70) })
  await paid(b, shop, at)
  app.phones.alerts = []
  await app.work()
  assert.ok(app.phones.alerts.every(a => a.to !== phone))
  const { ask } = await b.post(`${at}/updates/code`)
  assert.equal((await b.post(`${at}/updates`, { ask, code: app.phones.codes.get(phone) })).updates, true)
  const id = await idOf(app, at)
  await app.owner(`update jobs set done_at = now() where done_at is null`)
  await shop.seller.post(`${shop.at}/orders/${id}/step`, { to: 'ready' })
  app.phones.alerts = []
  await app.work()
  await app.work()
  const mine = app.phones.alerts.filter(a => a.to === phone)
  assert.equal(mine.length, 1)
  assert.match(mine[0]!.text, /^Hi Riya, your order with Crumb Studio is ready\.$/)
  assert.equal(new URL(mine[0]!.link).pathname, at.slice(4))
  await b.post('/api/sign-in/code', { phone: BUYER })
})

// ── what the first walk by hand found (docs/2-system/hand-test-1.md) ──
test('without the code only the owner can hand over, and it is written into the order', async () => {
  const b = app.visitor('buyer'), at = await order(b, shop, { phone: '+919800000701', day: soon(33) })
  await paid(b, shop, at)
  const id = await idOf(app, at), to = `${shop.at}/orders/${id}/hand-over`
  await shop.seller.post(`${shop.at}/helpers`, { phone: HELPER, name: 'Meena' })
  const helper = await app.visitor('seller').signIn(HELPER)
  await shop.seller.post(`${shop.at}/orders/${id}/step`, { to: 'ready' })
  assert.equal(await shop.seller.no('POST', to, { known: true }), 'BALANCE_DUE')
  await shop.seller.post(`${shop.at}/orders/${id}/cash`, { paise: 60_000, leftPaise: 60_000 })
  assert.equal(await helper.no('POST', to, { known: true }), 'OWNER_ONLY')
  assert.equal(await shop.seller.no('POST', to, { known: 'yes' }), 'WRONG_CODE')
  const done = await shop.seller.post(to, { known: true })
  assert.equal(done.state, 'handed_over')
  assert.ok(done.story.some((e: any) => e.kind === 'no_code' && e.who === 'shop'))
})

test('words are asked only for an item that can carry them', async () => {
  const b = app.visitor('buyer'), to = '/api/shop/crumbstudio/orders'
  const box = await shop.seller.post(`${shop.at}/items`, { title: 'Brownies', live: true, foodMark: 'egg', sizes: [{ pricePaise: 48_000 }] })
  assert.equal(box.takesWords, false)
  const plain = { sizeId: box.sizes[0].id, answers: {} }, cake = { sizeId: shop.size, answers: { choice_1: 'With egg' } }
  assert.equal(await b.no('POST', to, bag(shop, { phone: '+919800000702', day: soon(34), items: [cake] })), 'ANSWER_NEEDED')
  const at = await order(b, shop, { phone: '+919800000702', day: soon(34), items: [plain, { ...cake, answers: { ...cake.answers, words: 'Asha' } }] })
  await paid(b, shop, at)
  const { items } = await b.get(at), brownies = items.findIndex((i: any) => i.title === 'Brownies')
  assert.deepEqual(items.map((i: any) => i.hasWords), brownies === 0 ? [false, true] : [true, false])
  assert.equal(await b.no('POST', `${at}/change`, { field: 'words', text: 'Ira', item: brownies }), 'BAD_INPUT')
  const after = await b.post(`${at}/change`, { field: 'words', text: 'Ira' })
  assert.deepEqual(after.items.map((i: any) => i.answers['Words on the cake']), brownies === 0 ? [undefined, 'Ira'] : ['Ira', undefined])
})

test('the shop knows if a buyer gets our messages, and sees an order of today that still waits for a look at the payment', async () => {
  const b = app.visitor('buyer'), at = await order(b, shop, { phone: '+919800000703', day: soon(35) }), id = await idOf(app, at)
  assert.equal((await shop.seller.get(`${shop.at}/orders/${id}`)).buyer.hears, false)
  const { ask } = await b.post(`${at}/updates/code`)
  await b.post(`${at}/updates`, { ask, code: app.phones.codes.get('+919800000703') })
  assert.equal((await shop.seller.get(`${shop.at}/orders/${id}`)).buyer.hears, true)
  await b.delete(`${at}/updates`)
  assert.equal((await shop.seller.get(`${shop.at}/orders/${id}`)).buyer.hears, false)

  await app.owner(`update orders set due_at = now(), due_to = now() + interval '1 hour' where id = $1`, [id])
  const comes = async () => (await shop.seller.get(`${shop.at}/today`)).handOver.some((o: any) => o.id === id), plan = async () => (await shop.seller.get(`${shop.at}/plan`)).days[0].due.some((o: any) => o.id === id)
  assert.deepEqual([await comes(), await plan()], [false, false])
  await b.post(`${at}/bill`)
  await b.post(`${at}/paid`, { ref: '700000000703' })
  assert.deepEqual([await comes(), await plan()], [true, true])
  // Not there: the buyer reads which number was looked for, and can correct it without paying again.
  const answer = async (there: boolean) => shop.seller.post(`${shop.at}/payments/${(await shop.seller.get(`${shop.at}/today`)).payments[0].id}/answer`, { there })
  await answer(false)
  assert.equal((await b.get(at)).notFound, '700000000703')
  await b.post(`${at}/paid`, { ref: '700000000704' })
  await answer(true)
  const o = await b.get(at)
  assert.deepEqual([o.state, o.notFound], ['confirmed', null])
})

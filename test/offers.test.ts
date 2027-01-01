// Offers: the numbers, one for an order, codes, the last use, and that an old order never changes.
import assert from 'node:assert/strict'
import { after, before, test } from 'node:test'
import { addDays, today } from '../src/core/time.ts'
import { nextEvents } from '../src/rules/events.ts'
import { advanceAfter, best, type Offer, saves } from '../src/rules/offers.ts'
import { type App, startApp } from './app.ts'
import { bag, HELPER, openShop, order, OTHER, OWNER, paid, type Shop } from './world.ts'

let app: App, cakes: Shop, mugs: Shop
before(async () => {
  app = await startApp('thezeroapp_test_offers')
  cakes = await openShop(app, OWNER, 'crumbstudio', 'bakery')
  mugs = await openShop(app, OTHER, 'giftcorner', 'gifts')
})
after(() => app.stop())
const week = { from: today(), until: addDays(today(), 7) }, newYear = { name: 'New Year', kind: 'percent', value: 10, ...week }
const make = async (s: Shop, o: object) => (await s.seller.post(`${s.at}/offers`, { ...newYear, ...o })).offers
const clear = async (s: Shop) => { for (const o of (await s.seller.get(`${s.at}/offers`)).offers) if (['on', 'planned'].includes(o.state)) await s.seller.post(`${s.at}/offers/${o.id}/stop`) }
const price = (s: Shop, more: object = {}) => app.visitor('buyer').post(`/api/shop/${s.handle}/price`, { items: bag(s).items, ...more })
let n = 10
const somebody = () => ({ phone: `+9198000001${n++}` })

test('the numbers: full rupees, never below one rupee, and the saving is never more than the price', () => {
  const offer = (o: Partial<Offer>): Offer => ({ id: 'x', name: 'x', kind: 'percent', value: 10, leastPaise: 0, items: [], ...o }), one = (paise: number, courierPaise = 0) => ({ things: [{ item: 'a', paise }], courierPaise })
  assert.deepEqual(saves(offer({}), one(120_500)), { paise: 12_100 })                    // ₹120.50 becomes ₹121, for the buyer
  assert.deepEqual(saves(offer({}), one(100_000, 9_000)), { paise: 10_000 })             // never from the courier
  assert.deepEqual(saves(offer({ kind: 'rupees', value: 50_000 }), one(30_000)), { paise: 29_900 })
  assert.deepEqual(saves(offer({ kind: 'courier', value: 0 }), one(30_000, 8_000)), { paise: 8_000 })
  assert.equal(saves(offer({ kind: 'courier', value: 0 }), one(30_000)).why, 'courier')
  assert.equal(saves(offer({ leastPaise: 30_100 }), one(30_000, 8_000)).why, 'small')    // the courier does not help to reach it
  assert.equal(saves(offer({ items: ['b'] }), one(30_000)).why, 'items')
  assert.deepEqual(saves(offer({ items: ['a'] }), { things: [{ item: 'a', paise: 10_000 }, { item: 'b', paise: 90_000 }], courierPaise: 0 }), { paise: 1_000 })
  let seed = 7
  const any = (most: number) => (seed = seed * 48_271 % 2_147_483_647) % most
  for (let i = 0; i < 100_000; i++) {
    const things = Array.from({ length: 1 + any(4) }, () => ({ item: 'abc'[any(3)]!, paise: 100 * (1 + any(50_000)) })), b = { things, courierPaise: any(2) * 100 * any(300) }
    const whole = things.reduce((s, t) => s + t.paise, 0) + b.courierPaise, kind = (['percent', 'rupees', 'courier'] as const)[any(3)]!, first = 100 * Math.ceil(whole * (25 + any(76)) / 10_000)
    const { paise } = saves(offer({ kind, value: kind === 'percent' ? 1 + any(90) : 100 * (1 + any(100_000)), leastPaise: any(1_000_000), items: any(2) ? ['a'] : [] }), b), left = whole - paise
    assert.ok(paise >= 0 && paise % 100 === 0 && left >= 100, `${whole} ${paise}`)
    const now = advanceAfter(Math.min(whole, first), whole, paise)
    assert.ok(now >= 100 && now <= left && now % 100 === 0, `${now} of ${left}`)
  }
  assert.equal(best([offer({ id: 'small' }), offer({ id: 'large', value: 20 })], one(100_000))!.offer.id, 'large')
  assert.deepEqual(nextEvents('2027-10-20', 2).map(e => e.name), ['Diwali', 'Bhai Dooj'])
  assert.equal(nextEvents('2027-12-25', 2)[1]!.day, '2028-01-01')
})

test('an offer for everybody: on the page, in the bag, in the order, and the first payment gets smaller too', async () => {
  const seen = await cakes.seller.post(`${cakes.at}/offers/look`, newYear)
  assert.deepEqual(seen.example, { title: 'Chocolate cake', paise: 120_000, savedPaise: 12_000 })
  assert.equal((await app.visitor('buyer').get('/api/shop/crumbstudio')).offers.length, 0)            // looking turns nothing on
  await make(cakes, {})
  const b = app.visitor('buyer'), page = await b.get('/api/shop/crumbstudio')
  assert.deepEqual([page.offers[0].name, page.codes], ['New Year', false])
  const p = await price(cakes)
  assert.deepEqual([p.totalPaise, p.advancePaise, p.savedPaise, p.offer], [108_000, 54_000, 12_000, 'New Year'])
  // The page still shows the old price: nothing is booked at a price the buyer did not see.
  const old = await b.ask('POST', '/api/shop/crumbstudio/orders', bag(cakes, { expectedPaise: 120_000 }))
  assert.deepEqual([old.data.error, old.data.totalPaise], ['PRICE_CHANGED', 108_000])
  const at = await order(b, cakes, { expectedPaise: 108_000, ...somebody() }), o = await b.get(at)
  assert.deepEqual([o.money.totalPaise, o.money.advancePaise, o.money.savedPaise, o.money.offer], [108_000, 54_000, 12_000, 'New Year'])
  assert.equal((await b.post(`${at}/bill`)).paise, 54_000)
  await paid(b, cakes, at)
  const offer = (await cakes.seller.get(`${cakes.at}/offers`)).offers[0]
  assert.deepEqual(offer.result, { orders: 1, savedPaise: 12_000, soldPaise: 108_000 })
  // Changed and stopped: the order that is booked stays as it was.
  await cakes.seller.put(`${cakes.at}/offers/${offer.id}`, { ...newYear, value: 20 })
  assert.equal((await price(cakes)).savedPaise, 24_000)
  await cakes.seller.post(`${cakes.at}/offers/${offer.id}/stop`)
  assert.equal((await price(cakes)).savedPaise, 0)
  assert.equal((await b.get(at)).money.totalPaise, 108_000)
  assert.equal(await cakes.seller.no('PUT', `${cakes.at}/offers/${offer.id}`, newYear), 'NOT_FOUND')
})

test('codes: any letters, the better one counts, and each "no" has a reason', async () => {
  await make(cakes, { name: 'Hello', code: 'hello 100', kind: 'rupees', value: 10_000, leastPaise: 100_000 })
  await make(cakes, { name: 'Big', code: 'BIGBAG', value: 50, leastPaise: 500_000 })
  await make(cakes, { name: 'Later', code: 'LATER', from: addDays(today(), 3) })
  assert.equal((await app.visitor('buyer').get('/api/shop/crumbstudio')).offers.length, 0)            // the page says only that there is a code
  assert.deepEqual(await price(cakes, { code: 'Hello-100' }).then(p => [p.savedPaise, p.code, p.no]), [10_000, 'HELLO100', null])
  const why = async (code: string) => (await price(cakes, { code })).no?.why
  assert.deepEqual([await why('BIGBAG'), await why('later')], ['small', 'early'])
  assert.equal((await price(cakes, { code: 'later' })).no.from.slice(0, 10) >= today(), true)                // the page says from when
  await make(cakes, {})
  const both = await price(cakes, { code: 'hello100' })
  assert.deepEqual([both.offer, both.savedPaise, both.no.why, both.no.wouldSavePaise], ['New Year', 12_000, 'less', 10_000])
  assert.equal(await cakes.seller.no('POST', `${cakes.at}/offers`, { ...newYear, code: 'HELLO100' }), 'CODE_TAKEN')
  await make(cakes, { name: 'Fifth', code: 'FIFTH' })
  assert.equal(await cakes.seller.no('POST', `${cakes.at}/offers`, newYear), 'TOO_MANY_OFFERS')
  for (const [field, o] of [['value', { value: 91 }], ['until', { until: addDays(today(), -1) }], ['code', { code: 'abc' }], ['items', { items: [mugs.item.id] }]] as const) {
    assert.equal((await cakes.seller.ask('POST', `${cakes.at}/offers`, { ...newYear, ...o })).data.field ?? 'none', field === 'items' ? 'none' : field)
  }
  await clear(cakes)
  assert.equal(await why('hello100'), 'over')
  assert.ok((await price(cakes, { code: 'hello100' })).no.until, 'the page says until when it was')
})

test('the last use goes to one of two, a number uses it once, and a cancelled order gives it back', async () => {
  await make(cakes, { code: 'LASTONE', mostTimes: 1 })
  const b = app.visitor('buyer'), tries = await Promise.all([0, 1, 2].map(() => b.ask('POST', '/api/shop/crumbstudio/orders', bag(cakes, { code: 'LASTONE', expectedPaise: 108_000, ...somebody() }))))
  assert.deepEqual(tries.map(t => t.status).sort(), [200, 409, 409])
  assert.deepEqual(await price(cakes, { code: 'LASTONE' }).then(p => [p.no.why, p.no.mostTimes]), ['gone', 1])
  const at = `/api${new URL(tries.find(t => t.status === 200)!.data.link).pathname}`
  await b.post(`${at}/cancel`)
  assert.equal((await price(cakes, { code: 'LASTONE' })).savedPaise, 12_000)
  await clear(cakes)
  await make(cakes, { code: 'FIRST', once: true })
  const who = somebody()
  await order(b, cakes, { code: 'FIRST', ...who })
  assert.deepEqual(await price(cakes, { code: 'FIRST', ...who }).then(p => [p.savedPaise, p.no.why]), [0, 'used'])
  assert.equal(await b.no('POST', '/api/shop/crumbstudio/orders', bag(cakes, { code: 'FIRST', expectedPaise: 108_000, ...who })), 'PRICE_CHANGED')
  await clear(cakes)
})

test('free courier, and only the owner makes offers', async () => {
  await make(mugs, { name: 'Free courier', kind: 'courier', value: 0 })
  assert.deepEqual(await price(mugs, { handover: 'courier' }).then(p => [p.totalPaise, p.savedPaise]), [50_000, 8_000])
  assert.equal((await price(mugs)).savedPaise, 0)
  await cakes.seller.post(`${cakes.at}/helpers`, { phone: HELPER, name: 'Ravi' })
  const helper = await app.visitor('seller').signIn(HELPER)
  assert.equal(await helper.no('POST', `${cakes.at}/offers`, newYear), 'OWNER_ONLY')
  // A helper may look, but sees no sums.
  const seen = (await helper.get(`${cakes.at}/offers`)).offers, owns = (await cakes.seller.get(`${cakes.at}/offers`)).offers
  assert.ok(seen.length > 0 && seen.every((o: any) => o.result === null && Number.isInteger(o.used) && Number.isInteger(o.givenBack)) && owns.every((o: any) => o.result && o.stoppedAt))
})

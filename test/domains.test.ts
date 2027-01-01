// A seller's own domain: what has to be typed, when it counts as theirs, and what such an address may show.
import assert from 'node:assert/strict'
import { after, before, test } from 'node:test'
import { afterLook, domainFrom, judge, type Seen } from '../src/rules/domains.ts'
import { type App, startApp } from './app.ts'
import { bag, openShop, OTHER, OWNER, type Shop } from './world.ts'

let app: App, cakes: Shop, gifts: Shop
before(async () => {
  app = await startApp('thezeroapp_test_domains')
  cakes = await openShop(app, OWNER, 'crumbstudio', 'bakery')
  gifts = await openShop(app, OTHER, 'giftcorner', 'gifts')
})
after(() => app.stop())
const due = () => app.owner(`update store_domains set next_check_at = now() where state <> 'off'`)
const look = async () => { await due(); await app.work() }

test('what somebody types becomes one domain, or nothing', () => {
  const ours = 'thezeroapp.store'
  for (const [typed, way, domain] of [
    ['crumbstudio.in', 'front', 'shop.crumbstudio.in'], ['https://www.CrumbStudio.in/menu?x=1', 'front', 'shop.crumbstudio.in'], ['shop.crumbstudio.co.in', 'front', 'shop.crumbstudio.co.in'],
    ['order.crumbstudio.in', 'front', 'order.crumbstudio.in'], ['shop.in', 'front', 'shop.shop.in'], ['www.crumbstudio.in', 'whole', 'crumbstudio.in'],
    ['crumbstudio', 'front', undefined], ['thezeroapp.store', 'front', undefined], ['seller.thezeroapp.store', 'whole', undefined], ['10.0.0.1', 'whole', undefined], ['crumb studio.in', 'front', undefined], ['', 'front', undefined],
  ] as const) assert.equal(domainFrom(typed, way, ours), domain, typed)
})

test('every fault in the records has its own answer', () => {
  const none: Seen = { cname: [], a: [], aaaa: [], txt: [], twice: [], caa: null }, code = 'abcdefabcdef', us = `${code}.own.thezeroapp.store`, ours = '203.0.113.7'
  const front = (seen: Partial<Seen>) => judge({ way: 'front', code }, { ...none, ...seen }, 'thezeroapp.store', undefined), whole = (seen: Partial<Seen>) => judge({ way: 'whole', code }, { ...none, ...seen }, 'thezeroapp.store', ours)
  assert.equal(front({ cname: [`${us.toUpperCase()}.`] }), undefined)
  assert.equal(front({}), 'nothing')
  assert.equal(front({ cname: ['zzzzzzzzzzzz.own.thezeroapp.store'] }), 'elsewhere')       // the record of another shop
  assert.equal(front({ twice: [us] }), 'twice')
  assert.equal(front({ a: ['104.21.3.4'] }), 'orange')
  assert.equal(front({ cname: [us], caa: ['digicert.com'] }), 'caa')
  assert.equal(front({ cname: [us], caa: ['digicert.com', 'letsencrypt.org; validationmethods=http-01'] }), undefined)
  assert.equal(whole({ a: [ours], txt: [code] }), undefined)
  assert.equal(whole({ a: [ours, '198.51.100.1'], txt: [code] }), 'elsewhere')
  assert.equal(whole({ a: [ours] }), 'proof')
  assert.equal(whole({ a: [ours], txt: [code], aaaa: ['2001:db8::1'] }), 'aaaa')
  // One bad look ends nothing. Three in a row do, and after 30 days it is over.
  assert.deepEqual([1, 2, 3].map(n => afterLook({ state: 'on', bad: n - 1, days: 90, brokenDays: 0 }, 'nothing', false).state), ['on', 'on', 'broken'])
  assert.equal(afterLook({ state: 'broken', bad: 9, days: 90, brokenDays: 30 }, 'nothing', false).state, 'off')
  assert.equal(afterLook({ state: 'waiting', bad: 0, days: 7, brokenDays: 0 }, 'nothing', false).problem, 'waited')
})

test('from typing it to a shop on its own address, where buyers can order and nobody can sign in', async () => {
  const { seller, at } = cakes, host = 'shop.crumbstudio.in', door = async (domain: string) => (await app.visitor('buyer', '127.0.0.1').ask('GET', `/internal/domain?domain=${domain}`)).status
  assert.deepEqual(await seller.get(`${at}/domain`), { domain: null, whole: true })
  const d = await seller.post(`${at}/domain`, { domain: 'crumbstudio.in', way: 'front' })
  assert.equal(d.domain, host)
  assert.deepEqual(d.records.map((r: any) => [r.type, r.name]), [['CNAME', 'shop']])
  await look()
  assert.equal((await seller.get(`${at}/domain`)).problem, 'nothing')
  assert.equal(await door(host), 404)                                              // no certificate for a name that is not proved

  app.names.seen.set(host, { cname: [d.records[0].value] })
  await look()
  const proved = await seller.get(`${at}/domain`)
  assert.deepEqual([proved.state, proved.problem, await door(host), await door('nobody.example.com')], ['proved', 'certificate', 200, 404])
  app.names.answers.add(host)
  await look()
  assert.equal((await seller.get(`${at}/domain`)).state, 'on')
  assert.ok((await seller.get(`${at}/notices`)).some((n: any) => n.event === 'domain_on'))

  const buyer = app.visitor('buyer', host), page = await buyer.ask('GET', '/')
  assert.equal(page.status, 200)
  assert.equal(page.headers['set-cookie'], undefined)
  for (const part of ['<meta name="own" content="crumbstudio"', `<link rel="canonical" href="http://${host}:8787">`]) assert.ok(page.data.includes(part), part)
  assert.ok(!page.data.includes('rel="manifest"'))
  assert.ok((await app.visitor('buyer').ask('GET', '/crumbstudio')).data.includes(`<link rel="canonical" href="http://${host}:8787">`))      // both addresses name the same real one
  assert.equal((await buyer.ask('GET', `/item/${cakes.item.id}`)).status, 200)
  // Ordering works, and the order stands on our address.
  const { link } = await buyer.post('/api/shop/crumbstudio/orders', bag(cakes))
  assert.match(link, /^http:\/\/buyer\.localhost:8787\/o\//)
  const sent = (origin: string) => buyer.ask('POST', '/api/shop/crumbstudio/orders', bag(cakes), { origin })
  assert.equal((await sent(`http://${host}:8787`)).status, 200)
  assert.equal((await sent('https://elsewhere.example')).data.error, 'OTHER_SITE')
  // Nothing else is there: no other shop, no sign-in, no private link, no live line.
  for (const [method, path] of [['GET', '/api/shop/giftcorner'], ['POST', '/api/sign-in/code'], ['GET', '/api/me'], ['GET', `/api${new URL(link).pathname}`], ['GET', '/api/live?kind=order'], ['POST', '/api/lost-link'], ['GET', '/internal/domain?domain=x']] as const) {
    const r = await buyer.ask(method, path, method === 'POST' ? {} : undefined)
    assert.ok(r.status === 404 || r.status === 302, `${path}: ${r.status}`)
  }
  assert.equal((await buyer.ask('GET', '/privacy')).headers.location, 'http://buyer.localhost:8787/privacy')
  assert.equal((await app.visitor('buyer', 'nobody.example.com').ask('GET', '/')).status, 404)
})

test('a domain that is proved belongs to one shop. Typing it blocks nobody, and a broken one heals', async () => {
  const { seller, at } = cakes, host = 'shop.crumbstudio.in'
  assert.equal(await gifts.seller.no('POST', `${gifts.at}/domain`, { domain: 'crumbstudio.in', way: 'front' }), 'DOMAIN_TAKEN')
  // Both typed a third one. The record decides, and its code belongs to one shop only.
  const g = await gifts.seller.post(`${gifts.at}/domain`, { domain: 'gifts.example.com', way: 'whole' }), name = 'gifts.example.com'
  app.names.seen.set(name, { a: ['203.0.113.7'], txt: [g.records[2].value] })
  app.names.answers.add(name)
  await look()
  assert.equal((await gifts.seller.get(`${gifts.at}/domain`)).state, 'on')
  const www = await app.visitor('buyer', `www.${name}`).ask('GET', '/bag')
  assert.equal(www.headers.location, `http://${name}:8787/bag`)

  app.names.works = false                                                            // no answer says nothing about the domain
  for (let i = 0; i < 4; i++) await look()
  assert.equal((await seller.get(`${at}/domain`)).state, 'on')
  app.names.works = true
  const right = app.names.seen.get(host)!
  app.names.seen.delete(host)
  for (let i = 0; i < 3; i++) await look()
  assert.deepEqual(await seller.get(`${at}/domain`).then((d: any) => [d.state, d.problem]), ['broken', 'nothing'])
  assert.ok((await seller.get(`${at}/settings`)).link.endsWith('/crumbstudio'))      // links go back to ours
  app.names.seen.set(host, right)
  await look()
  assert.equal((await seller.get(`${at}/domain`)).state, 'on')
  assert.equal((await seller.get(`${at}/settings`)).link, `http://${host}:8787`)

  await seller.delete(`${at}/domain`)
  assert.equal(await app.pool.query(`select * from shop_of_host($1)`, [host]).then(r => r.rowCount), 0)
  // It was given back, so the other shop may have it. They need a code of their own.
  const again = await gifts.seller.post(`${gifts.at}/domain`, { domain: 'crumbstudio.in', way: 'front' })
  assert.notEqual(again.records[0].value, right.cname![0])
  await look()
  assert.equal((await gifts.seller.get(`${gifts.at}/domain`)).problem, 'elsewhere')
})

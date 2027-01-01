// With the real limits, which the other tests widen: nobody can block somebody else, and nothing is found by trying.
import assert from 'node:assert/strict'
import { request } from 'node:http'
import { after, before, test } from 'node:test'
import { addDays, today } from '../src/core/time.ts'
import { type App, startApp } from './app.ts'
import { bag, idOf, openShop, order, OWNER, paid, type Shop, soon } from './world.ts'

process.env.LIMIT_TIMES = '1'
process.env.CODES_A_DAY = '50'
let app: App, shop: Shop
before(async () => { app = await startApp('thezeroapp_test_limits'); shop = await openShop(app, OWNER, 'crumbstudio', 'bakery') })
after(() => app.stop())
const code = async (phone: string, ip: string, side: 'buyer' | 'seller' = 'buyer') => (await import('../src/modules/people/index.ts')).sendCode(phone, 'sign_in', ip, side).then(() => 'sent', e => e.code as string)

test('codes: a stranger cannot lock you out of your number, and one address cannot use up the day', async () => {
  const mine = '+919800002001'
  for (let i = 0; i < 5; i++) assert.equal(await code(mine, '203.0.113.1'), 'sent')
  assert.equal(await code(mine, '203.0.113.1'), 'TOO_MANY_TRIES')
  assert.equal(await code(mine, '203.0.113.2'), 'sent')
  const out: string[] = []
  for (let i = 0; i < 12; i++) out.push(await code(`+9198000021${10 + i}`, '203.0.113.3'))
  assert.equal(out.filter(x => x === 'sent').length, 10)     // a fifth of the day
  // Buyers used up the day: a new seller still gets in.
  await app.owner(`update limits set used = 1000 where key = encode(sha256(convert_to('codes-buyer', 'UTF8')), 'hex')`)
  assert.deepEqual([await code('+919800002201', '203.0.113.4'), await code('+919800002202', '203.0.113.4', 'seller')], ['CODES_USED_UP', 'sent'])
  await app.owner(`delete from limits`)
})

test('four digits at the door are not found by trying', async () => {
  const b = app.visitor('buyer'), at = await order(b, shop, { phone: '+919800002301', day: soon(5) }), id = await idOf(app, at)
  await paid(b, shop, at)
  for (const to of ['in_progress', 'ready']) await shop.seller.post(`${shop.at}/orders/${id}/step`, { to })
  await shop.seller.post(`${shop.at}/orders/${id}/cash`, { paise: 60_000, leftPaise: 60_000 })
  const { code } = await b.get(at), tries: string[] = []
  for (let i = 0; i < 6; i++) tries.push(await shop.seller.no('POST', `${shop.at}/orders/${id}/hand-over`, { code: code === '0000' ? '1111' : '0000' }))
  assert.deepEqual(tries, [...Array(5).fill('WRONG_CODE'), 'TOO_MANY_TRIES'])
})

test('slow photos of one stranger leave room for others, and for the shop', async () => {
  const slow = () => request({ host: '127.0.0.1', port: app.port, method: 'POST', path: '/api/shop/crumbstudio/photos', headers: { host: 'buyer.localhost', 'content-type': 'image/jpeg', 'content-length': 1_000_000 } })
  const held = [slow(), slow()]
  for (const r of held) { r.on('error', () => {}); r.write(Buffer.alloc(1000)) }
  await new Promise(r => setTimeout(r, 200))
  const jpg = { 'content-type': 'image/jpeg' }, body = Buffer.from('not a photo')
  assert.equal((await app.visitor('buyer').ask('POST', '/api/shop/crumbstudio/photos', body, jpg)).data.error, 'BUSY')
  assert.equal((await shop.seller.ask('POST', `${shop.at}/photos?for=item`, body, jpg)).data.error, 'NOT_A_PHOTO')
  for (const r of held) r.destroy()
  await new Promise(r => setTimeout(r, 200))
  assert.equal((await app.visitor('buyer').ask('POST', '/api/shop/crumbstudio/photos', body, jpg)).data.error, 'NOT_A_PHOTO')
})

test('codes of an offer are not found by trying, and the bag still has its price', async () => {
  await shop.seller.post(`${shop.at}/offers`, { name: 'New Year', kind: 'percent', value: 10, code: 'RIGHT1', from: today(), until: addDays(today(), 7) })
  const ask = (code?: string) => app.visitor('buyer').no('POST', '/api/shop/crumbstudio/price', { items: bag(shop).items, code }), said: string[] = []
  for (let i = 0; i < 6; i++) said.push(await ask(`GUESS${i}`))
  assert.deepEqual(said, [...Array(5).fill('200'), 'TOO_MANY_TRIES'])
  assert.deepEqual([await ask('RIGHT1'), await ask()], ['TOO_MANY_TRIES', '200'])         // the right one is not told either
})

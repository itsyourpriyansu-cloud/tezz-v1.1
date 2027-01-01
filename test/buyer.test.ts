// What belongs to a buyer: hearts, talks, shops, a page for the driver, and "delete my data" that takes everything of theirs and nothing of anybody else's.
import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import { after, before, test } from 'node:test'
import { type App, startApp } from './app.ts'
import { bag, idOf, openShop, order, OTHER, OWNER, paid, type Shop, soon } from './world.ts'

let app: App, cakes: Shop, mugs: Shop
before(async () => {
  app = await startApp('thezeroapp_test_buyer')
  cakes = await openShop(app, OWNER, 'crumbstudio', 'bakery')
  mugs = await openShop(app, OTHER, 'giftcorner', 'gifts')
})
after(() => app.stop())
const signedIn = (phone: string) => app.visitor('buyer').signIn(phone)
const SHIP = { address: '4 Hill Street', city: 'Pune', pincode: '411001' }
const count = async (sql: string, values: unknown[] = []) => Number((await app.owner(`select count(*) n from ${sql}`, values))[0]!.n)
const write = async (v: Awaited<ReturnType<typeof signedIn>>, shop: Shop, phone: string, text: string) => (await v.post(`/api/shop/${shop.handle}/chat`, { name: 'Tara Iyer', phone, text, key: randomUUID() })).link as string
/** From booked to handed over, with the rest in cash. */
async function done(shop: Shop, at: string, buyer: Awaited<ReturnType<typeof signedIn>>) {
  const id = await idOf(app, at)
  for (const to of ['in_progress', 'ready']) await shop.seller.post(`${shop.at}/orders/${id}/step`, { to })
  const { leftPaise } = (await buyer.get(at)).money
  if (leftPaise) await shop.seller.post(`${shop.at}/orders/${id}/cash`, { paise: leftPaise, leftPaise })
  await shop.seller.post(`${shop.at}/orders/${id}/hand-over`, { code: (await buyer.get(at)).code })
  return id
}
async function forget(v: Awaited<ReturnType<typeof signedIn>>, phone: string) {
  const { ask } = await v.post('/api/my-data/code')
  return v.no('POST', '/api/my-data/delete', { ask, code: app.phones.codes.get(phone) })
}

test('hearts: on this phone without signing in, and on every phone after it', async () => {
  const stranger = app.visitor('buyer'), phone = '+919800003001', ids = [cakes.item.id, mugs.item.id]
  const seen = await stranger.get(`/api/saved?items=${ids.join(',')},${randomUUID()}`)
  assert.deepEqual([seen.signedIn, seen.shops.map((s: any) => [s.handle, s.items.length])], [false, [['crumbstudio', 1], ['giftcorner', 1]]])
  for (const [method, path] of [['POST', '/api/saved'], ['DELETE', `/api/saved/${ids[0]}`]] as const) assert.equal(await stranger.no(method, path, { items: ids }), 'LOGIN_NEEDED')
  assert.equal(await stranger.no('GET', '/api/saved?items=x'), 'BAD_INPUT')

  const first = await signedIn(phone)
  await Promise.all([1, 2].map(() => first.post('/api/saved', { items: [...ids, randomUUID()] })))
  assert.equal(await count('saved_items'), 2)                // twice at once is once, and what is not here is left out
  const second = await signedIn(phone)
  assert.deepEqual((await second.get('/api/saved')).items.sort(), [...ids].sort())
  assert.ok((await second.get('/api/saved')).shops.every((s: any) => Array.isArray(s.offers)), 'the card shows the price after an offer')
  assert.deepEqual((await (await signedIn('+919800003002')).get('/api/saved')).items, [])

  await app.owner('update offerings set is_live = false where id = $1', [mugs.item.id])
  const gone = (await second.get('/api/saved')).shops.find((s: any) => s.handle === 'giftcorner')
  assert.deepEqual([gone.items, gone.gone], [[], [{ id: mugs.item.id, title: 'Name mug' }]])
  await app.owner('update offerings set is_live = true where id = $1', [mugs.item.id])
  await second.delete(`/api/saved/${mugs.item.id}`)
  assert.deepEqual((await first.get('/api/saved')).items, [cakes.item.id])
})

test('talks, shops and address: only my own, and a talk begun with a typed number stays closed', async () => {
  const phone = '+919800003010'
  await write(app.visitor('buyer'), cakes, phone, 'A stranger typed this number')
  const me = await signedIn(phone)
  assert.deepEqual(await me.get('/api/my-talks'), [])
  const link = await write(me, cakes, phone, 'It is really me')
  const talks = await me.get('/api/my-talks')
  assert.deepEqual(talks.map((t: any) => [t.last, t.mine, t.unread, t.link]), [['It is really me', true, false, link]])
  assert.deepEqual((await me.get('/api/my-shops')).map((s: any) => [s.handle, s.orders]), [['crumbstudio', 0]])
  assert.equal(await me.no('PUT', '/api/my-address', SHIP), 'BAD_INPUT')          // a parcel needs a name
  await me.put('/api/me', { name: 'Tara Iyer' })
  assert.equal(await me.no('PUT', '/api/my-address', { ...SHIP, pincode: '12' }), 'BAD_INPUT')
  await me.put('/api/my-address', SHIP)
  assert.deepEqual((await (await signedIn(phone)).get('/api/my-address')).ship, { name: 'Tara Iyer', ...SHIP })
  const file = await me.ask('GET', '/api/my-data/file'), words = file.raw.toString()
  assert.match(String(file.headers['content-disposition']), /my-data\.txt/)
  assert.ok(words.includes('It is really me') && words.includes('4 Hill Street') && words.includes('1 more talk was begun') && !words.includes('A stranger typed'))
  const other = await signedIn('+919800003011')
  assert.deepEqual([await other.get('/api/my-talks'), await other.get('/api/my-shops'), (await other.get('/api/my-address')).ship], [[], [], null])
  for (const path of ['my-talks', 'my-shops', 'my-address', 'my-data', 'my-data/file']) assert.equal(await app.visitor('buyer').no('GET', `/api/${path}`), 'LOGIN_NEEDED')
})

test('the driver sees where, when and the code, and nothing about the buyer or the price', async () => {
  const b = app.visitor('buyer'), at = await order(b, cakes, { phone: '+919800003020', handover: 'buyer_cab' })
  assert.equal(await b.no('POST', `${at}/driver`), 'BAD_ORDER_STEP')          // not paid yet, so no address
  await paid(b, cakes, at)
  const link = (await b.post(`${at}/driver`)).link as string, door = `/api${new URL(link).pathname}`, driver = app.visitor('buyer')
  assert.match(door, /^\/api\/d\//)
  const early = await driver.get(door)
  assert.deepEqual([early.ready, early.code, early.address.address, early.open], [false, null, '12 Lake Road, Hyderabad', ['10:00', '19:00']])
  assert.ok(!/Riya|9800003020|aise|Asha/.test(JSON.stringify(early)))
  const token = door.split('/').at(-1)
  for (const path of [`/api/o/${token}`, `/api/c/${token}`, `/api/d/${at.split('/').at(-1)}`]) assert.equal(await driver.no('GET', path), 'LINK_NOT_FOUND')
  const id = await idOf(app, at)
  for (const to of ['in_progress', 'ready']) await cakes.seller.post(`${cakes.at}/orders/${id}/step`, { to })
  assert.deepEqual([(await driver.get(door)).ready, (await driver.get(door)).code], [true, null])       // the rest is not paid
  const { leftPaise } = (await b.get(at)).money
  await cakes.seller.post(`${cakes.at}/orders/${id}/cash`, { paise: leftPaise, leftPaise })
  const { code } = await driver.get(door)
  assert.equal(code, (await b.get(at)).code)
  await cakes.seller.post(`${cakes.at}/orders/${id}/hand-over`, { code })
  const { at: when, ...over } = await driver.get(door)
  assert.deepEqual([over, Date.now() - Date.parse(when) < 60_000], [{ shop: 'Crumb Studio', ref: early.ref, over: 'collected' }, true])
  const pickup = await order(b, cakes, { phone: '+919800003021', day: soon(6) })
  await paid(b, cakes, pickup)
  assert.equal(await b.no('POST', `${pickup}/driver`), 'BAD_ORDER_STEP')
})

test('deleting waits for open orders and for money that still goes back', async () => {
  const phone = '+919800003030', me = await signedIn(phone), at = await order(me, cakes, { phone, day: soon(7) })
  const why = async () => (await me.get('/api/my-data')).waits.map((w: any) => w.why)
  assert.deepEqual(await why(), ['unpaid'])
  assert.equal(await me.no('POST', '/api/my-data/code'), 'ORDER_STILL_OPEN')
  await paid(me, cakes, at)
  assert.deepEqual(await why(), ['running'])
  await me.post(`${at}/cancel`)
  assert.deepEqual(await why(), ['back'])
  assert.equal(await me.no('POST', '/api/my-data/delete', {}), 'ORDER_STILL_OPEN')
  const [refund] = await app.owner('select r.id from refunds r join payments p on p.id = r.payment_id where p.order_id = $1', [await idOf(app, at)])
  await cakes.seller.post(`${cakes.at}/refunds/${refund!.id}/sent`)
  assert.deepEqual(await why(), [])
  // The database says no by itself, also when an order came after we looked.
  const late = await order(me, cakes, { phone, day: soon(8) }), [who] = await app.owner('select id from users where phone = $1', [phone])
  await assert.rejects(app.inShop((await app.owner(`select id from stores where handle = 'crumbstudio'`))[0]!.id, db => db.query('select forget_in_shop($1)', [who!.id])), /ORDER_STILL_OPEN/)
  await me.post(`${late}/cancel`)
  assert.equal(await forget(me, phone), '200')
})

test('deleting: over all shops, only with my own fresh code, and the bills stay as they were', async () => {
  const phone = '+919800003040', friend = '+919800003041', me = await signedIn(phone), them = await signedIn(friend)
  await me.put('/api/me', { name: 'Riya Sharma' })
  await me.post('/api/saved', { items: [cakes.item.id] })
  const cake = await order(me, cakes, { phone, day: soon(9), notes: 'Ring twice please' }), theirs = await order(them, cakes, { phone: friend, name: 'Meera Nair', day: soon(9), notes: 'For Meera' })
  const mug = await order(me, mugs, { phone, day: soon(9), handover: 'courier', hour: undefined, shipTo: SHIP, items: [{ sizeId: mugs.size, answers: { words: 'For Asha' } }] })
  for (const [shop, at, who] of [[cakes, cake, me], [cakes, theirs, them], [mugs, mug, me]] as const) await paid(who, shop, at)
  const cakeId = await done(cakes, cake, me)
  const mugId = await idOf(app, mug)
  await app.owner('update orders set design_ok_at = now() where id = $1', [mugId])
  for (const to of ['in_progress', 'ready']) await mugs.seller.post(`${mugs.at}/orders/${mugId}/step`, { to })
  const { leftPaise } = (await me.get(mug)).money
  if (leftPaise) await mugs.seller.post(`${mugs.at}/orders/${mugId}/cash`, { paise: leftPaise, leftPaise })
  await mugs.seller.post(`${mugs.at}/orders/${mugId}/hand-over`, { tracking: 'TRACK77' })
  await me.post(`${cake}/review`, { stars: 5, words: 'Asha loved it' })
  await me.post(`${cake}/report`, { text: 'The box was wet' })
  const talk = await write(me, cakes, phone, 'Secret words of mine'), other = await write(them, cakes, friend, 'Words of a friend')
  await me.post('/api/shop/crumbstudio/prices', { screenKey: randomUUID(), name: 'Riya Sharma', phone, day: soon(20), wish: 'A cake like a boat' })
  const [pic] = await app.owner(`insert into media (id, store_id, purpose, content_type, bytes, is_private) select gen_random_uuid(), store_id, 'chat', 'image/jpeg', 10, true from orders where id = $1 returning id`, [cakeId])
  await app.owner(`update messages set photo = $1 where body = 'Secret words of mine'`, [pic!.id])
  const bills = () => app.owner(`select o.ref, o.state, o.total_paise, o.paid_paise, o.cash_paise, o.due_at, i.title, i.price_paise, p.paise, p.status, p.bank_ref from orders o join order_items i on i.order_id = o.id join payments p on p.order_id = o.id where o.id = any($1) order by o.ref, p.opened_at`, [[cakeId, mugId]])
  const before = await bills(), second = await signedIn(phone)

  // The code of somebody else, a code for signing in, and a wrong one do nothing.
  const stranger = await signedIn('+919800003042'), { ask } = await stranger.post('/api/my-data/code'), asked = await me.post('/api/my-data/code')
  assert.equal(await me.no('POST', '/api/my-data/delete', { ask, code: app.phones.codes.get('+919800003042') }), 'CODE_ENDED')
  assert.equal(await me.no('POST', '/api/my-data/delete', { ask: asked.ask, code: app.phones.codes.get(phone) === '000000' ? '111111' : '000000' }), 'WRONG_CODE')
  const enter = await app.visitor('buyer').post('/api/sign-in/code', { phone })
  assert.equal(await me.no('POST', '/api/my-data/delete', { ask: enter.ask, code: app.phones.codes.get(phone) }), 'CODE_ENDED')
  assert.equal(await app.visitor('buyer').no('POST', '/api/my-data/delete', asked), 'LOGIN_NEEDED')
  assert.equal(await count('customers where phone = $1', [phone]), 2)

  // Two taps at once: one code works once. And a new order at the same moment belongs to a new buyer or comes first, never to nobody.
  const fresh = await me.post('/api/my-data/code'), body = { ask: fresh.ask, code: app.phones.codes.get(phone) }
  const said = await Promise.all([me.no('POST', '/api/my-data/delete', body), second.no('POST', '/api/my-data/delete', body)])
  assert.equal(said.filter(s => s === '200').length, 1, said.join())

  assert.deepEqual(await bills(), before)
  assert.deepEqual(await app.owner(`select name, phone, gone_at is not null gone from customers where id in (select customer_id from orders where id = any($1))`, [[cakeId, mugId]]), Array(2).fill({ name: 'A buyer (deleted)', phone: null, gone: true }))
  const rest = JSON.stringify(await app.owner(`select to_jsonb(o) o, (select jsonb_agg(to_jsonb(i)) from order_items i where i.order_id = o.id) i, (select jsonb_agg(to_jsonb(e)) from order_events e where e.order_id = o.id) e from orders o where o.id = any($1)`, [[cakeId, mugId]]))
  for (const word of ['Riya', 'Asha', 'Ring twice', 'Hill Street', '411001', 'box was wet', 'TRACK77', phone]) assert.ok(!rest.includes(word), word)
  for (const [table, where] of [['messages', `body = 'Secret words of mine'`], ['quotes', `wish like '%boat%'`], ['reviews', `words = 'Asha loved it'`], ['users', `phone = '${phone}'`], ['sign_in_codes', `phone = '${phone}'`]] as const) assert.equal(await count(`${table} where ${where}`), 0, table)
  assert.equal(await count('media where id = $1 and delete_after <= now()', [pic!.id]), 1)
  for (const path of [cake, mug, `/api${talk}`]) assert.equal(await app.visitor('buyer').no('GET', path), 'LINK_NOT_FOUND')
  for (const v of [me, second]) assert.equal(await v.no('GET', '/api/me'), 'LOGIN_NEEDED')
  assert.equal((await cakes.seller.get(`${cakes.at}/orders/${cakeId}`)).buyer.name, 'A buyer (deleted)')

  // The friend has everything still, and the story of an order stays closed for everybody else.
  assert.equal((await them.get(theirs)).notes, 'For Meera')
  assert.equal((await them.get(`/api${other}`)).messages.at(-1).body, 'Words of a friend')
  await assert.rejects(app.owner(`update order_events set data = '{}' where order_id = $1`, [cakeId]))

  // The same number again is somebody new, and sees nothing old.
  const again = await signedIn(phone)
  assert.deepEqual([await again.get('/api/my-orders'), await again.get('/api/my-talks'), (await again.get('/api/me')).name], [[], [], null])
  assert.match(await order(again, cakes, { phone, day: soon(10) }), /^\/api\/o\//)
})

test('an order at the same moment is never lost and never without a buyer', async () => {
  const phone = '+919800003050', me = await signedIn(phone)
  await write(me, cakes, phone, 'Hello')
  const { ask } = await me.post('/api/my-data/code')
  const [gone, made] = await Promise.all([me.no('POST', '/api/my-data/delete', { ask, code: app.phones.codes.get(phone) }), app.visitor('buyer').ask('POST', '/api/shop/crumbstudio/orders', bag(cakes, { phone, day: soon(11) }))])
  assert.equal(made.status, 200)
  assert.ok(['200', 'ORDER_STILL_OPEN'].includes(gone), gone)
  assert.equal(await count('orders o join customers c on c.id = o.customer_id where c.phone = $1', [phone]), 1)
})

const shopId = async (shop: Shop) => (await app.owner('select id from stores where handle = $1', [shop.handle]))[0]!.id as string
const userId = async (phone: string) => (await app.owner('select id from users where phone = $1', [phone]))[0]!.id as string
const customerId = async (phone: string) => (await app.owner('select id from customers where phone = $1', [phone]))[0]!.id as string
const forgetIn = (shop: string, user: string) => app.inShop(shop, db => db.query('select forget_in_shop($1)', [user]))
const wait = (ms: number) => new Promise(done => setTimeout(done, ms))

test('deleting takes what the seller and the helper wrote about the order too, and nothing about others', async () => {
  const phone = '+919800003060', friend = '+919800003061', me = await signedIn(phone), them = await signedIn(friend)
  const mine = await order(me, cakes, { phone, name: 'Zoya Khan', day: soon(12) }), theirs = await order(them, cakes, { phone: friend, name: 'Meera Nair', day: soon(12) })
  await me.post(`${mine}/cancel`)
  const ids = [await idOf(app, mine), await idOf(app, theirs)], [owner] = await app.owner('select id from users where phone = $1', [OWNER])
  for (const id of ids) await cakes.seller.post(`${cakes.at}/tasks`, { title: 'Call about the box', note: 'Lives at the corner', order: id })
  const job = (summary: string, input: object) => app.owner(`insert into helper_jobs (store_id, user_id, tool, summary, shown, input) select id, $1, 'reply', $2, '{"from": "", "to": "Your box"}', $3 from stores where handle = 'crumbstudio'`, [owner!.id, summary, JSON.stringify(input)])
  await job('To Z', { order: ids[0], words: 'Your box' })
  await job('To M', { order: ids[1], words: 'Your box' })
  const talk = (asked: string, answer: object) => app.owner(`insert into helper_talk (store_id, user_id, asked, answer) select id, $1, $2, $3 from stores where handle = 'crumbstudio'`, [owner!.id, asked, JSON.stringify(answer)])
  await talk('What is open?', { parts: [{ say: '', lists: [{ rows: ['Sunday, Zoya Khan: Chocolate cake'] }] }] })
  await talk('And then?', { parts: [{ say: '', lists: [{ rows: ['Sunday, Zoya Khanna: Chocolate cake'] }] }] })
  // WhatsApp's number of a message has the phone number inside. The line itself is counted for the month.
  for (const id of ids) await app.owner(`with n as (insert into notices (store_id, for_role, event, about_id, order_id) select store_id, 'buyer', 'booked', gen_random_uuid(), id from orders where id = $1 returning id, store_id) insert into alerts (store_id, notice_id, event, status, provider_id) select store_id, id, 'booked', 'sent', 'wamid.' || $1 from n`, [id])
  assert.equal(await forget(me, phone), '200')
  assert.deepEqual([await count('tasks where order_id = $1', [ids[0]]), await count('tasks where order_id = $1', [ids[1]])], [0, 1])
  assert.deepEqual((await app.owner(`select provider_id from alerts where event = 'booked' order by provider_id nulls last`)).map(a => a.provider_id), [`wamid.${ids[1]}`, null])
  assert.deepEqual((await app.owner('select summary from helper_jobs')).map(j => j.summary), ['To M'])
  assert.deepEqual((await app.owner('select asked from helper_talk')).map(t => t.asked), ['And then?'])
})

test('after the delete no table knows the person, and the page of their driver is gone', async () => {
  const phone = '+919800003062', me = await signedIn(phone)
  await me.put('/api/me', { name: 'Yamini Rao' })
  await me.put('/api/my-address', { ...SHIP, address: '9 Quiet Lane' })
  await me.post('/api/saved', { items: [cakes.item.id] })
  const at = await order(me, cakes, { phone, name: 'Yamini Rao', day: soon(15), handover: 'buyer_cab', notes: 'Quiet Lane side', items: [{ sizeId: cakes.size, answers: { choice_1: 'With egg', words: 'Quiet Lane party' } }] })
  await paid(me, cakes, at)
  const door = `/api${new URL((await me.post(`${at}/driver`)).link).pathname}`, driver = app.visitor('buyer'), id = await idOf(app, at)
  await me.post(`${at}/change`, { field: 'words', text: 'Quiet Lane again' })
  await me.post(`${at}/change`, { field: 'other', text: 'Quiet Lane other' })
  await me.post(`${at}/cancel`, { reason: 'Quiet Lane is closed' })
  const over = await driver.get(door)
  assert.deepEqual([over.over, over.address, over.code], ['cancelled', undefined, undefined])
  await write(me, cakes, phone, 'Quiet Lane talk')
  await write(app.visitor('buyer'), cakes, phone, 'Quiet Lane typed')
  await me.post('/api/shop/crumbstudio/prices', { screenKey: randomUUID(), name: 'Yamini Rao', phone, day: soon(20), wish: 'Quiet Lane wish' })
  const [refund] = await app.owner('select r.id from refunds r join payments p on p.id = r.payment_id where p.order_id = $1', [id]), user = await userId(phone)
  await cakes.seller.post(`${cakes.at}/refunds/${refund!.id}/sent`)
  const found = async () => {
    const all = await app.owner(`select c.relname t from pg_class c where c.relnamespace = 'public'::regnamespace and c.relkind = 'r'`), out: string[] = []
    for (const { t } of all) if (await count(`${t} x where to_jsonb(x)::text ~ $1`, [`Yamini|Quiet Lane|${phone.slice(3)}|${user}`])) out.push(t)
    return out.sort()
  }
  const held = await found()
  for (const t of ['customers', 'messages', 'order_changes', 'order_items', 'orders', 'quotes', 'saved_items', 'sessions', 'users']) assert.ok(held.includes(t), t)      // so the search itself works
  assert.equal(await forget(me, phone), '200')
  assert.deepEqual(await found(), [])
  assert.equal(await driver.no('GET', door), 'LINK_NOT_FOUND')
})

test('cash that goes back holds the delete, also when the seller wrote the task in other words', async () => {
  const phone = '+919800003065', me = await signedIn(phone), at = await order(me, cakes, { phone, day: soon(13) })
  await paid(me, cakes, at)
  const id = await idOf(app, at)
  const { leftPaise } = (await me.get(at)).money
  await cakes.seller.post(`${cakes.at}/orders/${id}/cash`, { paise: leftPaise, leftPaise })
  await cakes.seller.post(`${cakes.at}/orders/${id}/cancel`, { reason: 'The oven is broken' })
  const [refund] = await app.owner('select r.id from refunds r join payments p on p.id = r.payment_id where p.order_id = $1', [id])
  await cakes.seller.post(`${cakes.at}/refunds/${refund!.id}/sent`)
  const [task] = await app.owner('select id from tasks where order_id = $1', [id])
  await cakes.seller.put(`${cakes.at}/tasks/${task!.id}`, { title: 'Money for the cake', order: id })
  assert.equal(await me.no('POST', '/api/my-data/code'), 'ORDER_STILL_OPEN')
  await cakes.seller.post(`${cakes.at}/tasks/${task!.id}/done`)
  assert.equal(await forget(me, phone), '200')
})

test('a message at the same moment goes too, and does not stop the delete', async () => {
  const phone = '+919800003070', me = await signedIn(phone), shop = await shopId(cakes), user = await userId(phone)
  await write(me, cakes, phone, 'The first one')
  const [chat] = await app.owner('select id from chats where customer_id = $1', [await customerId(phone)])
  let gone: Promise<unknown> | undefined
  await app.inShop(shop, async db => {
    await db.query(`select post_message($1, 'buyer', null, $2, 'The second one', null)`, [chat!.id, randomUUID()])
    gone = forgetIn(shop, user).then(() => 'gone', err => err)
    await wait(300)
  })
  assert.equal(await gone, 'gone')
  assert.equal(await count('messages where chat_id = $1', [chat!.id]), 0)
  // Written after this shop was done and before the sign-in went: the sign-in stays until that is gone too.
  await write(me, cakes, phone, 'The third one')
  assert.equal((await app.pool.query('select forget_person($1) done', [user])).rows[0].done, false)
  assert.equal(await forget(me, phone), '200')
  assert.equal(await count('customers where phone = $1', [phone]), 0)
})

test('somebody who books a price at the same moment: both wait in the same order', async () => {
  const phone = '+919800003075', me = await signedIn(phone), shop = await shopId(cakes), user = await userId(phone)
  await me.post('/api/shop/crumbstudio/prices', { screenKey: randomUUID(), name: 'Riya Sharma', phone, day: soon(20), wish: 'A cake like a boat' })
  const who = await customerId(phone)
  let gone: Promise<unknown> | undefined
  await app.inShop(shop, async db => {                       // the locks of a "yes" to a price, as quotes.ts and place.ts take them
    await db.query('select from quotes where customer_id = $1 for update', [who])
    gone = forgetIn(shop, user).then(() => 'gone', err => err)
    await wait(300)
    await db.query('select from customers where id = $1 for update', [who])
  })
  assert.equal(await gone, 'gone')
})

test('money that arrives after the delete goes back, and wakes no order without a buyer', async () => {
  const phone = '+919800003080', me = await signedIn(phone), shop = await shopId(cakes), at = await order(me, cakes, { phone, day: soon(14) })
  const bill = await me.post(`${at}/bill`), id = await idOf(app, at)
  await app.owner(`update orders set state = 'expired' where id = $1`, [id])
  assert.equal(await forget(me, phone), '200')
  const said = await app.inShop(shop, db => db.query(`select money_arrived($1, 'late-one') result`, [bill.id]))
  assert.equal(said.rows[0].result, 'given_back')
  assert.equal((await app.owner('select state from orders where id = $1', [id]))[0]!.state, 'expired')
})

test('somebody who works in a shop keeps the shop, and loses only what they had as a buyer', async () => {
  const me = await signedIn(OTHER)
  await write(me, cakes, OTHER, 'Hello from next door')
  assert.equal((await me.get('/api/my-data')).works, true)
  assert.equal(await forget(me, OTHER), '200')
  assert.equal(await me.no('GET', '/api/me'), 'LOGIN_NEEDED')
  assert.equal((await mugs.seller.get(`${mugs.at}/today`)).error, undefined)
  assert.equal(await count('customers where phone = $1', [OTHER]), 0)
})

test('pages: ours are never the name of a shop, and a seller domain leads back to ours', async () => {
  const v = app.visitor('buyer')
  for (const path of ['/saved', '/account/data', '/account/messages', '/delete-data', '/d/abc']) assert.equal((await v.ask('GET', path)).status, 200, path)
  await app.owner(`insert into store_domains (store_id, domain, way, state, code) select id, 'shop.crumbstudio.in', 'front', 'on', 'abcdefabcdef' from stores where handle = 'crumbstudio'`)
  const own = app.visitor('buyer', 'shop.crumbstudio.in')
  assert.equal((await own.ask('GET', '/saved')).status, 200)
  for (const path of ['/account/data', '/delete-data', '/d/abc']) {
    const r = await own.ask('GET', path)
    assert.deepEqual([r.status, new URL(r.headers.location).pathname], [302, path])
  }
  assert.equal((await own.get(`/api/saved?items=${cakes.item.id}`)).shops[0].items.length, 1)
  assert.equal(await own.no('GET', '/api/my-data'), 'NOT_FOUND')
})

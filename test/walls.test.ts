// One shop never sees another one, and every address of the seller's side checks who is asking.
import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import { after, before, test } from 'node:test'
import { type App, startApp } from './app.ts'
import { addDays, today } from '../src/core/time.ts'
import { HELPER, idOf, openShop, order, OTHER, OWNER, paid, type Shop } from './world.ts'

let app: App, mine: Shop, other: Shop, orderId: string
before(async () => {
  app = await startApp('thezeroapp_test_walls')
  mine = await openShop(app, OWNER, 'crumbstudio', 'bakery')
  other = await openShop(app, OTHER, 'giftcorner', 'gifts')
  const b = app.visitor('buyer'), at = await order(b, mine)
  await paid(b, mine, at)
  orderId = await idOf(app, at)
})
after(() => app.stop())

const shopId = async (handle: string) => (await app.owner('select id from stores where handle = $1', [handle]))[0]!.id as string

test('the database itself: without a shop there is nothing, and inside one there is only that one', async () => {
  const tables = (await app.owner(`select c.relname name from pg_class c join pg_attribute a on a.attrelid = c.oid and a.attname = 'store_id' and not a.attisdropped where c.relnamespace = 'public'::regnamespace and c.relkind = 'r'`)).map(r => r.name)
  assert.ok(tables.length > 20)
  const a = await shopId('crumbstudio')
  for (const t of [...tables, 'stores']) {
    const count = (db: { query: (sql: string) => Promise<{ rows: any[] }> }) => db.query(`select count(*) n from ${t}${t === 'stores' ? ` where id <> '${a}'` : ` where store_id <> '${a}'`}`).then(r => r.rows[0].n, err => { assert.equal(err.code, '42501', `${t}: ${err.message}`); return 0 })
    assert.equal(await app.pool.query(`select count(*) n from ${t}`).then(r => r.rows[0].n, err => err.code === '42501' ? 0 : assert.fail(err)), 0, t)
    assert.equal(await app.inShop(a, count as any), 0, t)
  }
  // Writing into another shop does not work either.
  await assert.rejects(app.inShop(a, async db => db.query(`insert into tasks (store_id, title) values ($1, 'x')`, [await shopId('giftcorner')])), /row-level security/)
  await assert.rejects(app.inShop(a, db => db.query(`update stores set status = 'live', approved_at = null`).then(() => db.query('delete from orders'))), /permission denied|violates/)
  for (const t of ['pickup_places', 'limits', 'kept_names']) await assert.rejects(app.pool.query(`select * from ${t}`), /permission denied/)
})

test('every address of a shop: signed in, in this shop, with the right, and never with an id of another shop', async () => {
  const { routes } = await import('../src/http/router.ts'), { may } = await import('../src/rules/rights.ts')
  const nobody = app.visitor('seller'), helper = app.visitor('seller')
  await mine.seller.post(`${mine.at}/helpers`, { phone: HELPER, name: 'Ravi' })
  await helper.signIn(HELPER)
  const notes = JSON.stringify(await mine.seller.get(`${mine.at}/orders/${orderId}`)), workId = JSON.parse(notes).work[0].id, paymentId = JSON.parse(notes).money.payments[0].id
  await app.visitor('buyer').post('/api/shop/crumbstudio/chat', { name: 'Tara Iyer', phone: '+919800000991', text: 'Is anybody there?', key: randomUUID() })
  const chatId = (await mine.seller.get(`${mine.at}/chats`)).find((c: any) => c.last === 'Is anybody there?').id
  // A reply of ours that waits has a plain number. Its account is off, so nothing sends it.
  const waits = String((await app.owner(`with a as (insert into channel_accounts (store_id, channel, external_id, name, state) select store_id, 'instagram', 'walls', 'walls', 'off' from chats where id = $1 returning id, store_id),
      l as (insert into lanes (account_id, store_id, lane) select id, store_id, 'talk' from a returning account_id, store_id, lane)
    insert into outbox (store_id, account_id, lane, chat_id, auto, body, once) select store_id, account_id, lane, $1, 'flow', 'x', 'walls' from l returning id`, [chatId]))[0]!.id)
  let checked = 0
  for (const r of routes) {
    if (r.who.kind !== 'member') {
      assert.ok(!r.path.startsWith('/api/shops/:shop'), `${r.path} is not a member address`)
      continue
    }
    const fill = (shop: string, id: string) => r.path.replace(':shop', shop).replace(':id', id).replace(':day', '2030-01-01'), ask = (v: typeof nobody, path: string) => v.no(r.method, path, r.method === 'GET' ? undefined : {})
    assert.equal(await ask(nobody, fill('crumbstudio', randomUUID())), 'LOGIN_NEEDED', r.path)
    assert.equal(await ask(other.seller, fill('crumbstudio', randomUUID())), 'NOT_YOUR_SHOP', r.path)
    if (!may('helper', r.who.right)) assert.equal(await ask(helper, fill('crumbstudio', randomUUID())), 'OWNER_ONLY', r.path)
    // The other shop sends our ids to its own address, with everything a real page would send, so the id itself has to stop it.
    const sent = (id: string) => ['ready', addDays(today(), 3)].map(to => ({ to, day: addDays(today(), 3), hour: '12:00', plan: 0, moves: [{ work: id, to }], there: true, done: true, on: true, yes: true, question: id, paise: 1000,
      leftPaise: 60_000, totalPaise: 90_000, title: 'Mine now', reason: 'x', reply: 'x', text: 'Hello', key: randomUUID(), code: '1234', add: 1, sizes: [{ id, pricePaise: 1000 }], answer: 'yes',
      name: 'Mine', kind: 'percent', value: 10, from: today(), until: addDays(today(), 3), where: 'public', no: 1, upTo: 1 }))
    if (r.path.includes(':id')) for (const id of r.path.includes('/by-itself/') ? [waits] : [orderId, workId, paymentId, mine.item.id, mine.size, chatId]) {
      const said: string[] = []
      for (const body of r.method === 'GET' ? [undefined] : sent(id)) said.push(await other.seller.no(r.method, fill('giftcorner', id), body))
      for (const s of said) assert.match(s, /^(.*_NOT_FOUND|NOT_FOUND|WORK_DONE|QUESTION_CLOSED|NOTHING_TO_DECIDE|QUOTE_FROZEN|BAD_INPUT)$/, `${r.method} ${r.path}`)
      assert.ok(said.some(s => s !== 'BAD_INPUT'), `${r.method} ${r.path}: the id was never looked at`)
    }
    checked++
  }
  assert.ok(checked > 40)
  assert.equal((await app.owner('select state from outbox where id = $1', [waits]))[0]!.state, 'waiting')
  assert.equal(JSON.stringify(await mine.seller.get(`${mine.at}/orders/${orderId}`)), notes)      // and nothing changed
})

test('private links: made up, of another kind, or with a letter changed, they open nothing', async () => {
  const b = app.visitor('buyer'), at = await order(b, mine, { phone: '+919800000990' }), link = at.split('/').at(-1)!
  for (const bad of [link.slice(0, -1) + (link.endsWith('A') ? 'B' : 'A'), 'x'.repeat(32), "' or 1=1"]) assert.equal(await b.no('GET', `/api/o/${encodeURIComponent(bad)}`), 'LINK_NOT_FOUND')
  for (const kind of ['q', 'c']) assert.equal(await b.no('GET', `/api/${kind}/${link}`), 'LINK_NOT_FOUND')
  await app.owner(`update links set ends_at = now() - interval '1 minute' where token_hash = encode(sha256(convert_to($1, 'UTF8')), 'hex')`, [link])
  assert.equal(await b.no('GET', `/api/o/${link}`), 'LINK_ENDED')
})

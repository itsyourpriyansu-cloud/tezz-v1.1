// The sign-in link for a tester: once, for a day, for one person on one side, and only a tap uses it up. With the real limits.
import assert from 'node:assert/strict'
import { after, before, test } from 'node:test'
import { type App, type Side, startApp } from './app.ts'

process.env.LIMIT_TIMES = '1'
const TESTER = '+919800003001', FOUNDER = '+919800003002', OVER = 'FIRST_LINK_OVER', AT = '/api/sign-in/link'
let app: App, secret: string
const db = { query: async (text: string, values: unknown[]) => ({ rows: await app.owner(text, values) }) }
const make = async (phone: string, side: string) => (await import('../ops/server/first-link.ts')).firstLink(db, phone, side)
const keyOf = (link: string) => link.split('#first=')[1]!
const use = (side: Side, link: string) => app.visitor(side).no('POST', AT, { link })
const count = async (table: string) => Number((await app.owner(`select count(*) n from ${table}`))[0]!.n)
/** Each test has its twenty tries again. */
const freshTries = () => app.owner('delete from limits')

before(async () => {
  app = await startApp('thezeroapp_test_first_link')
  secret = await (await import('../ops/server/desk-person.ts')).deskPerson(db, FOUNDER, 'act')
})
after(() => app.stop())

test('a seller comes in with one tap, and with the same session as after a code', async () => {
  const link = await make(TESTER, 'seller'), v = app.visitor('seller')
  assert.match(link, /^http:\/\/seller\.localhost:8787\/sign-in#first=[\w-]{32}$/)
  const r = await v.ask('POST', AT, { link: keyOf(link) })
  assert.equal(r.status, 200)
  assert.match(r.headers['set-cookie'][0], /^__Host-session=[\w-]{32}; Path=\/; HttpOnly; Secure; SameSite=Lax; Max-Age=7776000$/)
  assert.deepEqual(await v.get('/api/me'), { name: null, phoneEnds: '3001' })
  const normal = await app.visitor('seller').signIn(TESTER)
  assert.equal((await normal.get('/api/me')).phoneEnds, '3001')
  const same = await app.owner('select distinct user_id, side, app_code_ok, date_trunc(\'hour\', ends_at - created_at) lasts from sessions')
  assert.equal(same.length, 1, 'both sign-ins are alike')
  assert.equal(await use('seller', keyOf(link)), OVER, 'a second time')
})

test('opening the page, as WhatsApp does for its preview, uses nothing up', async () => {
  await freshTries()
  const link = await make(TESTER, 'seller'), v = app.visitor('seller')
  for (let i = 0; i < 3; i++) assert.equal((await v.ask('GET', '/sign-in')).status, 200)
  assert.equal(await v.no('GET', AT), 'NOT_FOUND')
  assert.equal(await use('seller', keyOf(link)), '200')
})

test('ten taps at the same moment are one sign-in', async () => {
  await freshTries()
  const link = keyOf(await make(TESTER, 'seller')), before = await count('sessions')
  const got = await Promise.all(Array.from({ length: 10 }, () => use('seller', link)))
  assert.deepEqual(got.sort(), ['200', ...Array(9).fill(OVER)])
  assert.equal(await count('sessions'), before + 1)
})

test('ended, on the wrong side, with a letter changed, or older than a newer one: the same words, and nobody is in', async () => {
  await freshTries()
  const before = await count('sessions'), ended = keyOf(await make(TESTER, 'seller'))
  const [{ hours }] = await app.owner(`select round(extract(epoch from ends_at - now()) / 3600) hours from first_links where side = 'seller'`) as any
  assert.equal(Number(hours), 24)
  await app.owner(`update first_links set ends_at = now() - interval '1 second'`)
  const said = [await app.visitor('seller').ask('POST', AT, { link: ended })]
  const older = keyOf(await make(TESTER, 'seller')), desk = keyOf(await make(FOUNDER, 'desk')), newer = keyOf(await make(TESTER, 'seller'))
  for (const [side, link] of [['seller', older], ['seller', desk], ['desk', newer], ['seller', (newer[0] === 'A' ? 'B' : 'A') + newer.slice(1)], ['seller', ''], ['seller', null]] as const)
    said.push(await app.visitor(side).ask('POST', AT, { link }))
  for (const r of said) assert.deepEqual([r.status, r.data, r.headers['set-cookie']], [410, said[0]!.data, undefined])
  assert.equal(said[0]!.data.error, OVER)
  assert.equal(await app.visitor('buyer').no('POST', AT, { link: newer }), 'NOT_FOUND')
  assert.equal(await count('sessions'), before)
  assert.deepEqual([await use('seller', newer), await use('desk', desk)], ['200', '200'], 'the wrong tries used up neither')
})

test('at the desk the second code is still needed, and only people of the desk get a link', async () => {
  await freshTries()
  await assert.rejects(make('+919800003009', 'desk'), /not let in to the desk/)
  for (const [phone, side] of [[TESTER, 'buyer'], ['12345', 'seller'], ['+447700900123', 'seller']] as const) await assert.rejects(make(phone, side), /Say a number/)
  const v = app.visitor('desk')
  await v.post(AT, { link: keyOf(await make(FOUNDER, 'desk')) })
  assert.equal(await v.no('GET', '/api/home'), 'APP_CODE_NEEDED')
  const { appCode } = await import('../src/modules/people/app-code.ts')
  await v.post('/api/app-code', { code: appCode(secret, Math.floor(Date.now() / 30_000)) })
  assert.equal(await v.no('GET', '/api/home'), '200')
  const late = keyOf(await make(FOUNDER, 'desk'))
  await app.owner('delete from desk_people')
  assert.equal(await use('desk', late), OVER, 'somebody who left the desk')
})

test('too many tries: after twenty in an hour even the right link waits, and it is not used up', async () => {
  await freshTries()
  const link = keyOf(await make(TESTER, 'seller'))
  for (let i = 0; i < 20; i++) assert.equal(await use('seller', 'x'.repeat(32)), OVER)
  assert.equal(await use('seller', link), 'TOO_MANY_TRIES')
  await freshTries()
  assert.equal(await use('seller', link), '200')
})

test('only the fingerprint is saved, the app itself can make no link, and a number that changed ends it', async () => {
  const link = keyOf(await make(TESTER, 'seller')), saved = JSON.stringify(await app.owner('select * from first_links'))
  assert.ok(!saved.includes(link) && !saved.includes(TESTER.slice(3)))
  for (const sql of [`insert into first_links select user_id, 'desk', 'x', now() from first_links`, `update first_links set ends_at = now()`]) await assert.rejects(app.pool.query(sql), /permission denied/)
  await app.owner('update users set phone = $2 where phone = $1', [TESTER, '+919800003008'])
  assert.equal(await count(`first_links where side = 'seller'`), 0)
})

test('neither the link nor the number is written into the log', async () => {
  await freshTries()
  const link = keyOf(await make(TESTER, 'seller')), lines: string[] = [], log = console.log
  console.log = (...words) => { lines.push(words.join(' ')) }
  try {
    await app.owner('alter table sessions rename to sessions_away')          // the sign-in breaks in the middle
    assert.equal(await use('seller', link), 'SOMETHING_BROKE')
  } finally { await app.owner('alter table sessions_away rename to sessions'); console.log = log }
  assert.ok(lines.some(l => l.includes('request_failed')))
  assert.ok(!lines.join().includes(link) && !lines.join().includes(TESTER.slice(3)))
  assert.equal(await use('seller', link), '200', 'the broken try did not use it up')
})

test('the page: one button, then in. A link that is over leaves its words and the usual sign-in', async () => {
  const link = '#first=' + 'a'.repeat(32), place = { hash: link, pathname: '/sign-in', search: '' }, sent: unknown[] = []
  let answer = { ok: true, status: 200, json: async (): Promise<unknown> => ({ name: null }) }
  Object.assign(globalThis, { document: { querySelector: () => null, addEventListener() {} }, location: place, history: { state: null, replaceState: () => { place.hash = '' } },
    fetch: async (path: string, { body }: { body: string }) => { sent.push([path, JSON.parse(body)]); return answer } })
  // @ts-expect-error: a page has no types
  const { signInCard, signInTaps } = await import('../web/shared/sign-in.js')
  let inside = 0, drawn = 0
  const c = { ui: {} as Record<string, unknown>, draw: () => { drawn++ } }, { useLink } = signInTaps(() => { inside++ }), card = () => String(signInCard(c))
  assert.equal(card().match(/<button/g)?.length, 1)
  assert.match(card(), /data-do="useLink"[\s\S]*Sign in/)
  assert.equal(sent.length, 0, 'drawing it sends nothing')
  await useLink(c)
  assert.deepEqual([sent, inside, place.hash], [[[AT, { link: 'a'.repeat(32) }]], 1, ''])

  place.hash = link
  answer = { ok: false, status: 410, json: async () => ({ error: OVER, words: 'It is over.' }) }
  await assert.rejects(useLink(c))
  assert.deepEqual([inside, drawn], [1, 1])
  assert.match(card(), /It is over\.[\s\S]*Your WhatsApp number/)
})

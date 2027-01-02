// Facebook and WhatsApp in the one inbox: connecting, hearing, sending, and forgetting somebody.
import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import { after, before, test } from 'node:test'
import { type App, startApp, type Visitor } from './app.ts'
import { askDeletion } from './pretend/instagram.ts'
import { typed } from './pretend/typed.ts'
import { BUYER, HELPER, openShop, order, OTHER, OWNER, type Shop } from './world.ts'

Object.assign(process.env, { META_APP_ID: '1', META_APP_SECRET: 'only-for-tests', META_FACEBOOK_LOGIN: '2', META_WHATSAPP_LOGIN: '3' })
let app: App, shop: Shop, other: Shop, helper: Visitor
const AT = '/api/shops/crumbstudio', fb = () => app.facebook, wa = () => app.whatsapp
type Letter = [Buffer, Record<string, string>]
const meta = ([raw, headers]: Letter) => app.visitor('buyer').ask('POST', '/api/meta', raw, headers)
const go = async () => { for (let i = 0; i < 2; i++) { await app.owner(`update lanes set free_at = '-infinity'`); await app.work() } }
const act = async (...letters: Letter[]) => { for (const l of letters) assert.equal((await meta(l)).status, 200); await go() }
const again = () => app.owner('update meta_news set run_at = now() where done_at is null')
const inbox = (channel: string): Promise<any[]> => shop.seller.get(`${AT}/chats`).then((l: any[]) => l.filter(t => t.channel === channel))
const talk = async (channel: string, buyer: string) => { const t = (await inbox(channel)).find(t => t.buyer === buyer); assert.ok(t, `${buyer} on ${channel}`); return shop.seller.get(`${AT}/chats/${t.id}`).then((d: any) => ({ ...d, id: t.id })) }
const write = (id: string, text: string, key = randomUUID()) => shop.seller.post(`${AT}/chats/${id}`, { text, key })
const RIYA = { user: 'IN.riya1', phone: BUYER, name: 'Riya' }, HIDDEN = { user: 'IN.hidden1', name: 'Mystery' }

before(async () => {
  app = await startApp('thezeroapp_test_channels')
  shop = await openShop(app, OWNER, 'crumbstudio', 'bakery')
  other = await openShop(app, OTHER, 'giftcorner', 'gifts')
  await shop.seller.post(`${AT}/helpers`, { phone: HELPER, name: 'Meena' })
  helper = await app.visitor('seller').signIn(HELPER)
  app.instagram.feed = [{ id: 'p1', words: 'Chocolate cake', at: new Date(Date.now() - 86_400_000) }]
  fb().feed = [{ id: '100_1', words: 'Lemon tart today', at: new Date(Date.now() - 86_400_000) }]
})
after(() => app.stop())

test('all three stand on one page, only the owner connects, and one account belongs to one shop', async () => {
  assert.deepEqual((await helper.get(`${AT}/channels`)).map((c: any) => [c.channel, c.ready, c.account]), [['instagram', true, null], ['facebook', true, null], ['whatsapp', true, null]])
  for (const ch of ['facebook', 'whatsapp']) {
    assert.equal(await helper.no('POST', `${AT}/${ch}`, { code: 'x' }), 'OWNER_ONLY')
    assert.equal(await helper.no('DELETE', `${AT}/${ch}`), 'OWNER_ONLY')
    assert.equal(await other.seller.no('POST', `${AT}/${ch}`, { code: 'x' }), 'NOT_YOUR_SHOP')
    assert.equal(await shop.seller.no('POST', `${AT}/${ch}`, { code: 'bad' }), 'INSTAGRAM_NO')
    assert.match((await shop.seller.get(`${AT}/${ch}?state=abcdefgh`)).url, /state=abcdefgh/)
    await Promise.all([1, 2].map(() => shop.seller.ask('POST', `${AT}/${ch}`, { code: 'good' })))       // two taps
    assert.equal(await other.seller.no('POST', `/api/shops/giftcorner/${ch}`, { code: 'good' }), 'ACCOUNT_TAKEN')
  }
  await shop.seller.post(`${AT}/instagram`, { code: 'good' })
  const rows = await app.owner(`select key_locked from channel_accounts where state = 'on'`)
  assert.equal(rows.length, 3)
  assert.ok(rows.every(r => r.key_locked && !r.key_locked.includes('key-of')))
})

test('a letter that Meta did not sign is refused, and a repeated one counts once', async () => {
  const [raw, headers] = fb().message('fm1', 'farah', 'Hello')
  assert.equal((await meta([raw, { ...headers, 'x-hub-signature-256': `sha256=${'0'.repeat(64)}` }])).data.error, 'BAD_SIGNATURE')
  fb().names.set('farah', 'Farah Ali')
  await act([raw, headers], [raw, headers])
  assert.deepEqual((await talk('facebook', 'Farah Ali')).messages.map((m: any) => m.body), ['Hello'])
  assert.deepEqual(await other.seller.get('/api/shops/giftcorner/chats'), [])
})

test('Messenger: an answer goes out once, a change and a deletion arrive, and after 24 hours nobody can write', async () => {
  const { id } = await talk('facebook', 'Farah Ali'), key = randomUUID()
  await Promise.all([write(id, 'Good morning', key), write(id, 'Good morning', key)])
  await go()
  assert.deepEqual(fb().sent.filter(s => s.way === 'talk').map(s => [s.to, s.text]), [['farah', 'Good morning']])
  await act(fb().edited('fm1', 'farah', 'Hello, is it eggless?'))
  assert.deepEqual((await talk('facebook', 'Farah Ali')).messages.slice(0, 1).map((m: any) => [m.body, m.changed]), [['Hello, is it eggless?', 'edited']])
  await act(fb().deleted('fm1', 'farah'))
  assert.equal((await talk('facebook', 'Farah Ali')).messages[0].changed, 'deleted')
  // Two answers right after each other do not wait half a minute for each other.
  await write(id, 'One'); await write(id, 'Two')
  await app.owner(`update lanes set free_at = '-infinity'`); await app.work()
  assert.deepEqual(fb().sent.slice(-2).map(s => s.text), ['One', 'Two'])
  await app.owner(`update messages set at = at - interval '25 hours' where who = 'buyer' and chat_id = $1`, [id])
  assert.equal(await shop.seller.no('POST', `${AT}/chats/${id}`, { text: 'Hi', key: randomUUID() }), 'TALK_CLOSED')
})

test('Facebook comments: the same replies as on Instagram, changed and deleted ones too', async () => {
  const heard = await shop.seller.post(`${AT}/flows/listen`, { said: 'When someone comments price on my latest Facebook post, send the chocolate cake link' })
  assert.deepEqual([heard.flow.place, heard.flow.post, heard.faults], ['facebook', '100_1', []])
  const { id } = await shop.seller.post(`${AT}/flows`, { flow: heard.flow })
  await act(fb().comment('100_1_0', '100_1', 'early', 'Price?'))
  assert.equal(fb().sent.filter(s => s.way === 'private').length, 0)                 // nobody has approved it yet
  await shop.seller.post(`${AT}/flows/${id}/on`, { no: 1 })
  const c = fb().comment('100_1_1', '100_1', 'nitin', 'Price?')
  await act(c, c)
  assert.equal(fb().sent.filter(s => s.to === '100_1_1' && s.way === 'private').length, 1)
  assert.equal(app.instagram.sent.length, 0)
  await act(fb().comment('100_1_2', '100_1', 'usha', 'Do you deliver to Kondapur?'))
  let mine = await shop.seller.get(`${AT}/comments`)
  assert.ok(mine.some((k: any) => k.channel === 'facebook' && k.text.includes('Kondapur')))
  await act(fb().commentEdited('100_1_2', '100_1', 'usha', 'Do you deliver to Madhapur?'))
  mine = await shop.seller.get(`${AT}/comments`)
  assert.ok(mine.some((k: any) => k.text.includes('Madhapur')))
  await act(fb().commentGone('100_1_2', '100_1'))
  assert.ok(!(await shop.seller.get(`${AT}/comments`)).some((k: any) => k.text.includes('Madhapur')))
})

test('a flow for Facebook stays off Instagram, and leaving Facebook turns only its own off', async () => {
  const { flow } = await shop.seller.post(`${AT}/flows/listen`, { said: 'When someone comments price on my latest Instagram post, send the chocolate cake link' })
  assert.deepEqual([flow.place, flow.post], ['instagram', 'p1'])
  const { id } = await shop.seller.post(`${AT}/flows`, { flow })
  await shop.seller.post(`${AT}/flows/${id}/on`, { no: 1 })
  await shop.seller.delete(`${AT}/facebook`)
  assert.equal(fb().left, 1)
  const on = (await shop.seller.get(`${AT}/flows`)).flows.filter((f: any) => f.on)
  assert.deepEqual(on.map((f: any) => f.id), [id])
  await shop.seller.post(`${AT}/facebook`, { code: 'again' })
})

test('WhatsApp: a phone number that is certain joins the buyer we know, a name never does', async () => {
  await order(app.visitor('buyer'), shop)
  await act(wa().message('w1', RIYA, 'Is my cake ready?'), wa().message('w2', { user: 'IN.twin', phone: '+919800000099', name: 'Riya Sharma' }, 'Hello'))
  const people = await app.owner('select phone, whatsapp_id from customers where whatsapp_id is not null order by phone')
  assert.deepEqual(people, [{ phone: BUYER, whatsapp_id: 'IN.riya1' }, { phone: '+919800000099', whatsapp_id: 'IN.twin' }])
  const t = await talk('whatsapp', 'Riya Sharma')
  assert.equal(t.there.channel, 'whatsapp')
  // No phone number: its own person, until Meta tells the number.
  await act(wa().message('w3', HIDDEN, 'Do you make eggless?'))
  const h = await talk('whatsapp', 'Mystery')
  await write(h.id, 'Yes'); await go()
  assert.equal(wa().sent.at(-1)!.to, 'IN.hidden1')
  await act(wa().message('w4', { ...HIDDEN, phone: '+919800000055' }, 'Thank you'))
  await write((await talk('whatsapp', 'Mystery')).id, 'Welcome'); await go()
  assert.equal(wa().sent.at(-1)!.to, '919800000055')
})

test('WhatsApp: arrived, read, refused; also when that news comes before we have written our own down', async () => {
  const { id } = await talk('whatsapp', 'Mystery'), last = async () => (await talk('whatsapp', 'Mystery'))
  await write(id, 'See you'); await go()
  const mid = wa().sent.at(-1)!.id
  await act(wa().state(mid, 'delivered'))
  let t = await last()
  assert.deepEqual([t.messages.at(-1).sent.arrived, t.seen >= t.messages.at(-1).seq], [true, false])
  await act(wa().state(mid, 'read'))
  t = await last()
  assert.ok(t.seen >= t.messages.at(-1).seq)
  await write(id, 'And one more'); await go()
  await act(wa().state(wa().sent.at(-1)!.id, 'failed', 131026))
  assert.equal((await last()).messages.at(-1).sent.state, 'refused')
  // About a message we never had: it waits a little, and then it is done.
  await act(wa().state('wamid.nobody', 'read'))
  for (let i = 0; i < 4; i++) { await again(); await go() }
  assert.equal((await app.owner('select count(*)::int n from meta_news where done_at is null'))[0]!.n, 0)
})

test('WhatsApp: too many waits, silence never goes twice, the 24 hours are said clearly', async () => {
  const { id } = await talk('whatsapp', 'Mystery'), count = () => wa().sent.length, before = count()
  wa().answers = ['later']
  await write(id, 'Later'); await app.owner(`update lanes set free_at = '-infinity'`); await app.work()
  assert.equal(count(), before)
  await app.owner('update outbox set run_at = now()').catch(() => {}); await go()
  assert.equal(count(), before + 1)
  wa().answers = ['silence']
  await write(id, 'Lost'); await go(); await go()
  assert.equal(count(), before + 1)
  assert.equal((await talk('whatsapp', 'Mystery')).messages.at(-1).sent.state, 'unknown')
})

test('WhatsApp: what the seller types in the app stands here, in any order, and a changed message too', async () => {
  const late = wa().messages({ id: 'c1', from: RIYA, more: { type: 'revoke', revoke: { original_message_id: 'w9' } } })
  await act(late)                                             // the deletion comes first
  await act(wa().message('w9', RIYA, 'Wrong chat, sorry'))
  await again(); await go()
  assert.equal((await talk('whatsapp', 'Riya Sharma')).messages.at(-1).changed, 'deleted')
  const own = wa().own('o1', RIYA, 'It is ready at four')
  await act(own, own)
  const t = await talk('whatsapp', 'Riya Sharma')
  assert.deepEqual(t.messages.filter((m: any) => m.who === 'shop').map((m: any) => m.body), ['It is ready at four'])
  await act(wa().messages({ id: 'c2', from: RIYA, more: { type: 'edit', edit: { original_message_id: 'w1', message: { type: 'text', text: { body: 'Is my cake done?' } } } } }))
  assert.deepEqual((await talk('whatsapp', 'Riya Sharma')).messages.filter((m: any) => m.changed === 'edited').map((m: any) => m.body), ['Is my cake done?'])
  await act(wa().messages({ id: 'p1', from: RIYA, more: { type: 'image', image: { id: 'x' } } }))
  assert.match((await talk('whatsapp', 'Riya Sharma')).messages.at(-1).body, /look in WhatsApp/)
  await act(wa().message('d1', RIYA, 'I want to die'))
  assert.ok((await shop.seller.get(`${AT}/chats`)).some((x: any) => x.id === t.id && x.danger))
})

test('ended in the WhatsApp app: the owner hears it, and messages wait', async () => {
  await act(wa().ended())
  assert.ok((await shop.seller.get(`${AT}/notices`)).some((n: any) => n.event === 'whatsapp_ended'))
  assert.equal((await shop.seller.get(`${AT}/channels`)).find((c: any) => c.channel === 'whatsapp').account.on, false)
  await shop.seller.post(`${AT}/whatsapp`, { code: 'again' })
  assert.ok(!(await shop.seller.get(`${AT}/notices`)).some((n: any) => n.event === 'whatsapp_ended' && !n.done))
})

test('forgetting one buyer takes their talks, comments and waiting news, and nobody else\'s', async () => {
  const { forgetCustomer } = await import('../src/modules/talks/index.ts'), storeId = (await app.owner(`select id from stores where handle = 'crumbstudio'`))[0]!.id
  const who = (await app.owner('select id from customers where phone = $1', [BUYER]))[0]!.id
  await meta(wa().messages({ id: 'z1', from: RIYA, more: { type: 'text', text: { body: 'secret one' } } }, { id: 'z2', from: { user: 'IN.twin', phone: '+919800000099' }, more: { type: 'text', text: { body: 'stays' } } }))
  const elsewhere = (await app.owner(`select id from stores where handle = 'giftcorner'`))[0]!.id
  await app.inShop(elsewhere, db => forgetCustomer(db, who)).catch(() => {})
  assert.ok((await app.owner('select from chats where customer_id = $1', [who])).length)           // another shop can not do it
  await app.inShop(storeId, db => forgetCustomer(db, who))
  assert.equal((await app.owner('select from chats where customer_id = $1', [who])).length, 0)
  assert.equal((await app.owner(`select count(*)::int n from orders where customer_id = $1`, [who]))[0]!.n, 1)
  await go()
  assert.equal((await app.owner(`select count(*)::int n from messages where body = 'secret one'`))[0]!.n, 0)
  assert.equal((await app.owner(`select count(*)::int n from messages where body = 'stays'`))[0]!.n, 1)
})

test('a greeting that goes out by itself answers nobody, and never ends a danger', async () => {
  const LATA = { user: 'IN.lata1', phone: '+919800006601', name: 'Lata' }, now = () => talk('whatsapp', 'Lata'), row = async () => (await inbox('whatsapp')).find(t => t.buyer === 'Lata')
  await act(wa().message('g1', LATA, 'I want to die'), wa().own('g2', LATA, 'Thanks for your message', 1))
  assert.ok((await row()).danger && (await row()).waitingSince)
  assert.equal((await now()).messages.at(-1).auto, 'app')
  await act(wa().own('g3', LATA, 'Shall I call you?', 90, { to_user_id: undefined }))      // a person, and only the phone number is there
  assert.equal((await now()).messages.at(-1).body, 'Shall I call you?')
  assert.ok((await row()).danger && !(await row()).waitingSince)
  await write((await row()).id, 'I am calling you now'); await go()
  assert.ok(!(await row()).danger)
})

test('too many to one person: their talk rests, in its order, and the others go on', async () => {
  const ASHA = { user: 'IN.asha1', phone: '+919800006602', name: 'Asha' }, BELA = { user: 'IN.bela1', phone: '+919800006603', name: 'Bela' }
  await act(wa().message('a1', ASHA, 'Hello'), wa().message('b1', BELA, 'Hello'))
  const a = (await talk('whatsapp', 'Asha')).id, b = (await talk('whatsapp', 'Bela')).id, before = wa().sent.length, said = () => wa().sent.slice(before).map((m: any) => m.text)
  wa().answers = ['one person']
  await write(a, 'First'); await write(a, 'Second'); await write(b, 'For Bela')
  await app.work()
  assert.deepEqual(said(), ['For Bela'])
  await app.owner('update outbox set not_before = now() where not_before is not null'); await go()
  assert.deepEqual(said(), ['For Bela', 'First', 'Second'])
})

test('two lines of one person on WhatsApp become one, and a delete finds the older line too', async () => {
  const { inShop } = await import('../src/core/db.ts'), number = '+919800007777', [store] = await app.owner(`select id from stores where handle = 'crumbstudio'`)
  await inShop(store.id, async db => {
    const line = async (...who: (string | null)[]) => (await db.query('select customer_on_whatsapp($1, $2, $3) id', who)).rows[0].id
    await line('IN.old', null, 'Secret Name')
    const known = await line('IN.new', number, 'Zoya')
    assert.equal(await line('IN.old', number, 'Secret Name'), known)
  })
  const left = () => app.owner(`select name from customers where name in ('Secret Name', 'Zoya') or whatsapp_id like 'joined:%' order by name`)
  assert.deepEqual((await left()).map((x: any) => x.name), ['A buyer', 'Zoya'])
  await app.visitor('buyer').signIn(number)
  const [me] = await app.owner('select id from users where phone = $1', [number])
  await inShop(store.id, db => db.query('select forget_in_shop($1)', [me.id]))
  assert.deepEqual(await left(), [])
})

test('Meta asks us to delete somebody: only with its signature, and the address it gets shows that it is done', async () => {
  const ask = (raw: Buffer) => app.visitor('buyer').ask('POST', '/api/meta/delete', raw, { 'content-type': 'application/x-www-form-urlencoded' })
  assert.notEqual((await ask(askDeletion('farah', 'wrong'))).status, 200)
  assert.ok((await inbox('facebook')).length)
  const { status, data } = await ask(askDeletion('farah'))
  assert.equal(status, 200)
  assert.ok(data.url.endsWith(`/delete-data/${data.confirmation_code}`))
  assert.ok(!(await inbox('facebook')).some(t => t.buyer === 'Farah Ali'))
  assert.match((await app.visitor('buyer').get(`/api/meta/deleted/${data.confirmation_code}`)).day, /^\d{4}-/)
  assert.equal(await app.visitor('buyer').no('GET', '/api/meta/deleted/2027-01-01-abc'), 'NOT_FOUND')
  // Somebody who only wrote under a post is found too.
  await act(fb().comment('only-1', '100_1', 'onlycomment', 'How much is it?'))
  const left = () => app.owner(`select from comments where from_id = 'onlycomment'`)
  assert.equal((await left()).length, 1)
  await ask(askDeletion('onlycomment'))
  assert.equal((await left()).length, 0)
  // The owner of the page asks: then the connection ends.
  await ask(askDeletion('by-whatsapp'))
  assert.equal((await shop.seller.get(`${AT}/channels`)).find((c: any) => c.channel === 'whatsapp').account, null)
})

test('the real ways ask Meta as its documents say', async () => {
  const asked: { url: URL; init: any }[] = [], answers: Record<string, unknown>[] = [], real = globalThis.fetch
  let status = 200
  globalThis.fetch = (async (url: string, init: any) => { asked.push({ url: new URL(url), init }); return new Response(JSON.stringify(answers.shift() ?? {}), { status }) }) as typeof fetch
  try {
    const f = app.real.facebook!, w = app.real.whatsapp!, a = { id: '55', key: 'k' }
    answers.push({ access_token: 'short', expires_in: 3600 }, { access_token: 'long' }, { id: 'me' }, { data: [{ id: '9', name: 'Page', access_token: 'page-key' }] }, {})
    assert.deepEqual(await f.connect('c'), { id: '9', by: 'me', name: 'Page', key: 'page-key' })
    answers.push({ access_token: 'long' }, { id: 'me' }, { data: [{ id: '9' }, { id: '10' }] })
    await assert.rejects(f.connect('c'), { code: 'ONE_PAGE' })
    answers.push({ access_token: 'k' }, { data: { user_id: '7', granular_scopes: [{ scope: 'whatsapp_business_management', target_ids: ['77'] }] } }, { data: [{ id: '8', display_phone_number: '+91 1', is_on_biz_app: true }, { id: '6', platform_type: 'ON_PREMISE' }] }, {})
    assert.deepEqual(await w.connect('c'), { id: '8', home: '77', by: '7', name: '+91 1', key: 'k' })
    assert.ok(asked.at(-1)!.url.pathname.endsWith('/77/subscribed_apps'))
    answers.push({ message_id: 'm1', recipient_id: 'r1' }, { messages: [{ id: 'wamid.1' }] }, {})
    assert.deepEqual(await f.toCommenter(a, 'c9', 'Hi'), { result: 'sent', id: 'm1', person: 'r1' })
    assert.deepEqual(JSON.parse(asked.at(-1)!.init.body), { recipient: { comment_id: 'c9' }, messaging_type: 'RESPONSE', message: { text: 'Hi' } })
    assert.equal((await w.toPerson(a, '919800000001', 'Hi')).id, 'wamid.1')
    assert.equal(JSON.parse(asked.at(-1)!.init.body).to, '919800000001')
    await w.toPerson(a, 'IN.1', 'Hi')
    assert.equal(JSON.parse(asked.at(-1)!.init.body).recipient, 'IN.1')
    status = 400
    for (const [code, result] of [[131047, 'no'], [130429, 'later'], [190, 'ended'], [551, 'no']] as const) { answers.push({ error: { code } }); assert.equal((await w.toPerson(a, '91', 'x')).result, result) }
    status = 500
    answers.push({ error: { code: 2 } })
    await assert.rejects(w.toPerson(a, '91', 'x'), /NO_CLEAR_ANSWER/)
  } finally { globalThis.fetch = real }
})

test('a line typed in the try-out is signed like news from Meta, and anything else is no news', () => {
  const places = { instagram: app.instagram, facebook: fb(), whatsapp: wa() }
  for (const no of ['hello there', 'comment kiran', 'insta']) assert.equal(typed(no, places), undefined)
  app.instagram.feed = [{ id: 'p1', words: 'Cake', at: new Date() }]
  for (const [line, side] of [['comment kiran Price?', app.instagram], ['insta kiran Price?', app.instagram], ['facebook farah Open?', fb()], ['whatsapp lata Hello', wa()]] as const) {
    assert.equal(side.read(...typed(line, places)!)?.length, 1, line)
  }
})

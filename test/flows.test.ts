// Automatic replies on Instagram: what one sentence makes, what may never go out alone, and the way of a comment from Meta to the answer and the order.
import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import { after, before, test } from 'node:test'
import { check, checkText, type Flow, newFlow, remindAt, reminder } from '../src/rules/flow.ts'
import { type Heard, listen } from '../src/rules/flow-words.ts'
import { moment } from '../src/core/time.ts'
import { type App, startApp, type Visitor } from './app.ts'
import { bag, HELPER, idOf, openShop, OTHER, OWNER, paid, type Shop } from './world.ts'

// ── one sentence ──
const items = [{ id: 'chocolate-cake', title: 'Chocolate cake' }, { id: 'diwali-hamper', title: 'Diwali hamper' }, { id: 'truffle-box', title: 'Truffle box of 12' }]
const posts = [{ id: 'p1', title: 'Chocolate cake for Riya' }, { id: 'p2', title: 'Diwali hampers are open' }, { id: 'p3', title: 'How we make truffles' }]
const hear = (said: string, old?: Flow) => listen(said, old, { posts, items, today: '2027-01-07' })
const flowOf = (h: Heard): Flow => { assert.ok('flow' in h, JSON.stringify(h)); return h.flow }

test('one sentence becomes a whole flow, and nothing is guessed', () => {
  const whole: [string, Flow['posts'], string | null, string, Flow['match'], string[]][] = [
    ['When someone comments price on my new reel, send them the chocolate cake link', 'next', null, 'chocolate-cake', 'meaning', ['price']],
    ['Reply to everyone who comments link on my last post with the hamper link', 'chosen', 'p1', 'diwali-hamper', 'meaning', ['link']],
    ['If anyone comments "CAKE" on my latest reel send the chocolate cake link', 'chosen', 'p1', 'chocolate-cake', 'words', ['cake']],
    ['Auto reply on my Diwali post', 'chosen', 'p2', 'diwali-hamper', 'meaning', []],
    ['Set up comment to DM for the truffles video', 'chosen', 'p3', 'truffle-box', 'meaning', []],
    ['Answer every comment on all my posts with the chocolate cake link', 'all', null, 'chocolate-cake', 'every', []],
    ['Send the truffle box link to whoever comments price or link under my next post', 'next', null, 'truffle-box', 'meaning', ['price', 'link']],
    ['Jo bhi price likhe uske DM me chocolate cake ka link bhejo, naye reel par', 'next', null, 'chocolate-cake', 'meaning', ['price']],
    ['Naa kotha reel lo price ani comment chesina vallaki truffle box link pampu', 'next', null, 'truffle-box', 'meaning', ['price']],
    ['Only on Instagram: when people comment hamper on the Diwali post, send the hamper link', 'chosen', 'p2', 'diwali-hamper', 'words', ['hamper']],
    ['Create a flow for my latest post', 'chosen', 'p1', 'chocolate-cake', 'meaning', []],
    ['Comments on the truffles reel should get the truffle box price until Sunday', 'chosen', 'p3', 'truffle-box', 'meaning', []],
  ]
  for (const [said, where, post, item, match, words] of whole) {
    const h = hear(said), f = flowOf(h)
    assert.deepEqual([f.posts, f.post, f.item, f.match, f.words], [where, post, item, match, words], said)
    assert.ok(!('ask' in h && h.ask), said)
  }
  assert.equal(flowOf(hear(whole[11]![0])).until, '2027-01-10')
  const asks = (said: string) => { const h = hear(said); return 'ask' in h && h.ask?.what }
  assert.equal(asks('Send the chocolate cake link to people who comment price'), 'post')
  assert.equal(asks('Reply by itself to comments on my next reel'), 'item')
  for (const t of ['What is my income this month?', 'Hide the red velvet cake', 'Good morning']) assert.ok('unsure' in hear(t), t)
})

test('the next sentence changes the same flow, and what Instagram forbids is refused', () => {
  let f = flowOf(hear('When someone comments price on my new reel, send them the chocolate cake link'))
  for (const t of ['If they ask about eggless, say Yes, free of charge', 'Remind them after 4 hours if they did not order', 'Stop it on Sunday', 'Agar delivery pooche to bolo Haan, Kondapur mein ₹80']) f = flowOf(hear(t, f))
  assert.deepEqual(f.ways, [{ when: 'ask', about: 'eggless', text: 'Yes, free of charge' }, reminder(4), { when: 'ask', about: 'delivery', text: 'Haan, Kondapur mein ₹80' }])
  assert.equal(f.until, '2027-01-10')
  const no = (t: string, words: RegExp) => { const h = hear(t, f); assert.match('no' in h ? h.no : JSON.stringify(h), words, t) }
  no('If they ask about sizes, say half kg and 1 kg', /already 3/)
  no('Only send the link if they follow me first', /forbidden/)
  const other = hear('Only send the link if they follow me first', f), line = 'line' in other ? other.line : undefined
  assert.ok(line && !checkText(`${f.message}\n${line}.`, { hasItem: true, first: true }).some(x => x.stop), 'the line that is offered instead may go out')
  no('If they ask about nuts, say it is safe', /allerg/i)
  no('Remind them after 2 days', /24 hours/)
  assert.equal(flowOf(hear('If they ask about eggless, say Yes, ₹50 more', f)).ways.length, 3)
  assert.deepEqual(flowOf(hear('No public reply please', f)).lines, [])
  assert.ok('off' in hear('Stop it', f) && 'on' in hear('Turn it on', f))
})

test('words that may never go out alone', () => {
  const says = (text: string) => checkText(text, { hasItem: true, first: true }).filter(x => x.stop).map(x => x.say).join()
  for (const t of ['Follow us first, then you get the link {link}', 'Like and share to get the price', 'If you follow us I send the link']) assert.match(says(t), /forbidden/, t)
  assert.match(says('Buy here: bit.ly/x www.other.com'), /own page/)
  for (const t of ['Nut free, safe for kids', 'No problem for allergies', 'एलर्जी की चिंता नहीं']) assert.match(says(t), /Allerg/, t)
  assert.match(says('Hi {nmae}'), /cannot stand/)
  assert.match(says(' '), /missing/)
  assert.match(says('క'.repeat(400)), /too long/)
  assert.equal(says('Hi {name}! {item} is {price}: {link}\nFollow us for new cakes.'), '')
  const good: Flow = { ...newFlow(), posts: 'next', item: 'x' }, item = { live: true, priced: true, soldOut: false }, faults = (f: Partial<Flow>, more = {}) => check({ ...good, ...f }, { item, today: '2027-01-07', ...more }).map(x => x.say).join()
  assert.equal(faults({}), '')
  assert.match(faults({ posts: null }), /Choose the post/)
  assert.match(faults({ item: null }, { item: undefined }), /Choose the item/)
  assert.match(faults({ until: '2027-01-01' }), /already over/)
  assert.match(faults({}, { item: { ...item, soldOut: true } }), /sold out/)
  assert.match(faults({ ways: [{ when: 'ask', about: 'nuts', text: 'Yes' }] }), /allergies/)
})

test('a reminder never comes at night, and never after Instagram has closed the talk', () => {
  const at = (day: string, hour: string, hours: number) => remindAt(moment(day, hour), hours)
  assert.deepEqual(at('2027-01-07', '10:00', 4), moment('2027-01-07', '14:00'))
  assert.deepEqual(at('2027-01-07', '19:00', 4), moment('2027-01-08', '08:00'))
  assert.deepEqual(at('2027-01-07', '23:30', 4), moment('2027-01-08', '08:00'))
  assert.equal(at('2027-01-07', '07:30', 20), undefined)      // 3:30 at night, and at 8 the talk is closed already
})

// ── the whole way, with an Instagram that exists only here ──
let app: App, shop: Shop, other: Shop, helper: Visitor, flowId: string
const ig = () => app.instagram, AT = '/api/shops/crumbstudio'
const meta = async ([raw, headers]: [Buffer, Record<string, string>], work = true) => { const r = await app.visitor('buyer').ask('POST', '/api/meta', raw, headers); if (work) await app.work(); return r }
const sentTo = (to: string) => ig().sent.filter(s => s.to === to)
/** So the next message does not wait for its five seconds. */
const free = () => app.owner(`update lanes set free_at = '-infinity'`)
const act = async (news: [Buffer, Record<string, string>]) => { await free(); await meta(news); await free(); await app.work() }
before(async () => {
  app = await startApp('thezeroapp_test_flows')
  shop = await openShop(app, OWNER, 'crumbstudio', 'bakery')
  other = await openShop(app, OTHER, 'giftcorner', 'gifts')
  await shop.seller.post(`${AT}/helpers`, { phone: HELPER, name: 'Meena' })
  helper = await app.visitor('seller').signIn(HELPER)
  ig().feed = [{ id: 'p1', words: 'Chocolate cake for Riya\nFresh today', at: new Date(Date.now() - 86_400_000) }]
})
after(() => app.stop())

test('connecting: only the owner, one account for one shop, and the key is never kept open', async () => {
  assert.match((await shop.seller.get(`${AT}/instagram?state=abcdefgh`)).url, /state=abcdefgh/)
  assert.equal(await helper.no('POST', `${AT}/instagram`, { code: 'x' }), 'OWNER_ONLY')
  assert.equal(await shop.seller.no('POST', `${AT}/instagram`, { code: 'bad' }), 'INSTAGRAM_NO')
  await shop.seller.post(`${AT}/instagram`, { code: 'good' })
  assert.equal(await other.seller.no('POST', '/api/shops/giftcorner/instagram', { code: 'good' }), 'ACCOUNT_TAKEN')
  const [row] = await app.owner('select key_locked from channel_accounts')
  assert.ok(row!.key_locked && !row!.key_locked.includes('key-of'))
  assert.deepEqual((await shop.seller.get(`${AT}/flows`)).instagram, { name: 'crumbstudio', on: true })
})

test('a helper prepares, and only the owner turns on exactly the words that were shown', async () => {
  const heard = await helper.post(`${AT}/flows/listen`, { said: 'When someone comments price on my latest post, send the chocolate cake link' })
  assert.deepEqual(heard.faults, [])
  assert.equal(heard.flow.post, 'p1')
  flowId = (await helper.post(`${AT}/flows`, { flow: heard.flow })).id
  assert.equal(await helper.no('POST', `${AT}/flows/${flowId}/on`, { no: 1 }), 'OWNER_ONLY')
  await helper.post(`${AT}/flows/${flowId}/ask`)
  assert.ok((await shop.seller.get(`${AT}/notices`)).some((n: any) => n.event === 'flow_ready' && n.about === flowId))
  const flow = { ...heard.flow, ways: [{ when: 'ask', about: 'eggless', text: 'Yes, ₹100 more.' }, { when: 'quiet', hours: 4, text: 'Hi {name}, do you still want {item}? {link}' }] }
  await helper.put(`${AT}/flows/${flowId}`, { no: 1, flow })
  assert.equal(await helper.no('PUT', `${AT}/flows/${flowId}`, { no: 1, flow }), 'FLOW_CHANGED')
  assert.equal(await shop.seller.no('POST', `${AT}/flows/${flowId}/on`, { no: 1 }), 'FLOW_CHANGED')
  // Nothing goes out before the owner says yes.
  await act(ig().comment('c0', 'p1', 'early', 'Price?'))
  assert.equal(ig().sent.length, 0)
  await shop.seller.post(`${AT}/flows/${flowId}/on`, { no: 2 })
  await assert.rejects(app.owner('update flow_versions set version = 9'), /never changes/)
  const twin = (await shop.seller.post(`${AT}/flows`, { flow })).id
  assert.match(JSON.stringify((await shop.seller.get(`${AT}/flows/${twin}`)).faults), /already/)
  assert.equal(await shop.seller.no('POST', `${AT}/flows/${twin}/on`, { no: 1 }), 'POST_TAKEN')
  const gate = (await shop.seller.post(`${AT}/flows`, { flow: { ...flow, posts: 'next', post: null, message: 'Follow us first, then you get {link}' } })).id
  assert.equal(await shop.seller.no('POST', `${AT}/flows/${gate}/on`, { no: 1 }), 'FLOW_NOT_READY')
  for (const id of [twin, gate]) await shop.seller.delete(`${AT}/flows/${id}`)
})

test('a comment: one private message with today\'s price, then one line under the post, and never twice', async () => {
  const [raw, headers] = ig().comment('c1', 'p1', 'riya', 'Price?')
  assert.equal((await meta([raw, { ...headers, 'x-hub-signature-256': 'sha256=00' }])).data.error, 'BAD_SIGNATURE')
  await act([raw, headers])
  await act([raw, headers])
  const [mine, ...more] = sentTo('c1')
  assert.match(mine!.text, /^Hi there! Chocolate cake is from ₹300\. Choose your day here: http:\/\/buyer\.localhost:\d+\/crumbstudio\/item\/[\w-]+\?from=[\w-]+\nThis is an automatic message\./)
  assert.deepEqual(more.map(m => m.way), ['public'])
  // The same person again under the same post: nothing more.
  await act(ig().comment('c2', 'p1', 'riya', 'price please'))
  assert.equal(sentTo('c2').length, 0)
  // Praise needs nothing. A complaint and an allergy wait for the seller, and danger rings.
  for (const [id, text] of [['c3', 'So beautiful'], ['c4', 'Price? My last cake was stale and nobody answers'], ['c5', 'price? my son is allergic to nuts'], ['c6', 'price? I want to kill myself']] as const) await act(ig().comment(id, 'p1', `p-${id}`, text))
  assert.equal(ig().sent.filter(s => ['c3', 'c4', 'c5', 'c6'].includes(s.to)).length, 0)
  const waiting = await helper.get(`${AT}/comments`)
  assert.deepEqual(waiting.map((k: any) => k.text.slice(0, 12)).sort(), ['Price?', 'Price? My la', 'price? I wan', 'price? my so'])
  assert.ok(waiting[0].danger && waiting[0].text.includes('kill'))
  const alone = await helper.get(`${AT}/comments/alone`)
  assert.equal(alone.yours, 4)
  assert.ok(alone.alone >= 1 && alone.list.length === alone.alone && alone.list.some((k: any) => /riya/.test(k.name)))
  assert.ok((await shop.seller.get(`${AT}/notices`)).some((n: any) => n.event === 'hurt' && n.comment))
  // A shop's own comment, and one under a post without a flow, start nothing.
  await act(ig().comment('c7', 'p1', ig().account, 'price'))
  await act(ig().comment('c8', 'p9', 'dev', 'price'))
  assert.equal(sentTo('c7').length + sentTo('c8').length, 0)
})

test('the talk: the approved answer, everything else to the seller, and quiet once a person has written', async () => {
  ig().names.set('riya', 'Riya Sharma')
  await act(ig().message('m1', 'riya', 'eggless milega?'))
  assert.equal(sentTo('riya').at(-1)!.text, 'Yes, ₹100 more.')
  const [row] = await shop.seller.get(`${AT}/chats`), at = `${AT}/chats/${row.id}`, talk = await shop.seller.get(at)
  assert.ok(row.channel === 'instagram' && row.waitingSince)                // it went out by itself, so the seller still sees it as new
  assert.deepEqual(talk.messages.map((m: any) => [m.who, m.auto]), [['shop', 'flow'], ['buyer', null], ['shop', 'answer']])
  assert.equal(talk.buyer.phone, null)
  await act(ig().message('m2', 'riya', 'Can I come at 5?'))
  assert.equal(sentTo('riya').length, 1)
  // A person writes. It goes once, also with two taps.
  const key = randomUUID()
  await shop.seller.post(at, { text: 'Yes, 5 is fine.', key })
  await shop.seller.post(at, { text: 'Yes, 5 is fine.', key })
  await free()
  await app.work()
  assert.deepEqual(sentTo('riya').map(s => s.text), ['Yes, ₹100 more.', 'Yes, 5 is fine.'])
  assert.equal((await shop.seller.get(at)).messages.at(-1).sent.state, 'sent')
  await act(ig().message('m3', 'riya', 'eggless?'))
  assert.equal(sentTo('riya').length, 2)                      // a person is here, so the robot is quiet
  // The seller lets it speak again, without waiting for a day.
  assert.ok((await shop.seller.get(at)).quietUntil)
  await shop.seller.post(`${at}/robot`)
  assert.equal((await shop.seller.get(at)).quietUntil, null)
  await act(ig().message('m3b', 'riya', 'eggless hai?'))
  assert.equal(sentTo('riya').length, 3)
  // After 24 hours Instagram lets nobody write.
  await app.owner(`update messages set at = at - interval '25 hours'`)
  assert.equal(await shop.seller.no('POST', at, { text: 'Hello?', key: randomUUID() }), 'TALK_CLOSED')
  assert.equal(await shop.seller.no('POST', at, { text: 'x'.repeat(1001), key: randomUUID() }), 'BAD_INPUT')
})

test('written in Instagram itself: it stands in the talk, counts as a person, and our own message does not come twice', async () => {
  const count = async () => (await app.owner('select count(*)::int n from messages'))[0]!.n, [via] = await app.owner(`select via from outbox where lane = 'talk' and state = 'sent' limit 1`), n = await count()
  await act(ig().own(via!.via, 'riya', 'Yes, ₹100 more.'))
  assert.equal(await count(), n)
  await act(ig().own('typed-there', 'riya', 'See you soon'))
  assert.equal(await count(), n + 1)
})

test('one reminder after the quiet hours, not when they ordered, and the order is counted', async () => {
  const soon = () => app.owner(`update jobs set run_at = now() where kind = 'auto' and done_at is null`), reminders = (who: string) => sentTo(who).filter(s => /still want/.test(s.text)).length
  const clock = new Date(Date.now() + 19_800_000).getUTCHours(), day = clock >= 8 && clock < 21      // at night none goes, also in this test
  for (const who of ['arjun', 'sana']) { await act(ig().comment(`k-${who}`, 'p1', who, 'price')); await act(ig().message(`t-${who}`, who, 'thank you')) }
  const link = /from=([\w-]+)/.exec(sentTo('k-sana')[0]!.text)![1], buyer = app.visitor('buyer')
  const { link: made } = await buyer.post('/api/shop/crumbstudio/orders', { ...bag(shop), from: link }), order = `/api${new URL(made).pathname}`
  await paid(buyer, shop, order)
  await soon(); await free(); await app.work(); await free(); await app.work()
  assert.equal(reminders('arjun'), day ? 1 : 0)
  assert.equal(reminders('sana'), 0)
  const { counts } = await shop.seller.get(`${AT}/flows/${flowId}`)
  assert.equal(counts.orders, 1)
  assert.equal(counts.waits, 0)
  assert.equal((await app.owner('select run_id from orders where id = $1', [await idOf(app, order)]))[0]!.run_id, link)
})

test('Instagram says "too many", nothing, or no: it waits, never goes twice, and comes back to the seller', async () => {
  ig().answers = ['later']
  await act(ig().comment('b1', 'p1', 'busy', 'price'))
  // `act` frees the lane, so the second round sends it.
  assert.equal(sentTo('b1').filter(s => s.way === 'private').length, 1)
  ig().answers = ['silence']
  await act(ig().comment('b2', 'p1', 'silent', 'price'))
  await free(); await app.work()
  assert.equal(sentTo('b2').length, 0)
  assert.equal((await app.owner(`select o.state from outbox o join comments k on k.id = o.comment_id where k.external_id = 'b2'`))[0]!.state, 'unknown')
  ig().answers = ['no']
  await act(ig().comment('b3', 'p1', 'closed', 'price'))
  const back = (await shop.seller.get(`${AT}/comments`)).find((k: any) => k.name === 'user.closed')
  assert.equal(back.failed, '10')
  assert.equal(sentTo('b3').length, 0)                        // and no line that says "look in your messages"
  await helper.post(`${AT}/comments/${back.id}`, { where: 'public', text: 'From ₹300. Our page is in the bio.', key: randomUUID() })
  await free(); await app.work()
  assert.deepEqual(sentTo('b3').map(s => s.way), ['public'])
  assert.equal(await helper.no('POST', `${AT}/comments/${back.id}`, { where: 'public', text: 'Again', key: randomUUID() }), 'WORK_DONE')
})

test('what waits can be held back, and what did not arrive is listed with its words', async () => {
  await app.owner(`update lanes set free_at = now() + interval '1 hour', slowed = 1`)
  for (const who of ['w1', 'w2', 'w3']) await meta(ig().comment(who, 'p1', who, 'price'))
  const now = await helper.get(`${AT}/by-itself`), [a] = now.waiting
  assert.deepEqual(now.waiting.map((w: any) => [w.name, w.text, w.turn]), [['user.w1', 'price', 1], ['user.w2', 'price', 2], ['user.w3', 'price', 3]])
  assert.ok(a.rests && now.same && /^Hi user\.w1|^Hi there/.test(now.words) && !/[{}]/.test(now.words) && now.sent > 0)
  assert.equal(await other.seller.no('POST', `/api/shops/giftcorner/by-itself/${a.id}/stop`), 'WORK_DONE')
  assert.deepEqual(await helper.post(`${AT}/by-itself/${a.id}/stop`), { stopped: 1 })
  assert.equal(await helper.no('POST', `${AT}/by-itself/${a.id}/stop`), 'WORK_DONE')
  assert.deepEqual(await helper.post(`${AT}/by-itself/stop`), { stopped: 2 })
  await free(); await app.work()
  assert.equal(['w1', 'w2', 'w3'].flatMap(sentTo).length, 0)
  const after = await shop.seller.get(`${AT}/by-itself`)
  assert.deepEqual([after.waiting.length, after.words, after.went[0].why], [0, null, 'HELD_BACK'])
  assert.ok((await shop.seller.get(`${AT}/comments`)).some((k: any) => k.name === 'user.w1'))             // they wait for a person now
  const { failed } = await shop.seller.get(`${AT}/went-out?show=failed`), no = failed.find((x: any) => x.buyer === 'user.closed')
  assert.ok(no.why === '10' && no.asked === 'price' && failed.every((x: any) => x.why !== 'HELD_BACK'))
})

test('sold out, "stop" from three people, and off: nothing more goes', async () => {
  const on = async () => (await shop.seller.get(`${AT}/flows/${flowId}`))
  await app.owner(`update offering_variants set stock = 0`)
  await act(ig().comment('s1', 'p1', 'late', 'price'))
  assert.equal(sentTo('s1').length, 0)
  assert.deepEqual([(await on()).on, (await on()).why], [false, 'item'])
  assert.ok((await helper.get(`${AT}/notices`)).some((n: any) => n.event === 'flow_paused'))
  await app.owner(`update offering_variants set stock = null`)
  await shop.seller.post(`${AT}/flows/${flowId}/on`, { no: (await on()).no })
  for (const who of ['one', 'two', 'three']) { await act(ig().comment(`x-${who}`, 'p1', who, 'price')); await act(ig().message(`y-${who}`, who, 'STOP')) }
  assert.deepEqual([(await on()).on, (await on()).why], [false, 'stops'])
  await shop.seller.post(`${AT}/flows/${flowId}/on`, { no: (await on()).no })
  await meta(ig().comment('z1', 'p1', 'waits', 'price'), false)
  await helper.post(`${AT}/flows/${flowId}/off`)
  await free(); await app.work()
  assert.equal(sentTo('z1').length, 0)
  // Our own switch stops all shops at once.
  await shop.seller.post(`${AT}/flows/${flowId}/on`, { no: (await on()).no })
  await app.owner(`update switches set is_on = false where name = 'automatic_replies'`)
  await act(ig().comment('z2', 'p1', 'quiet', 'price'))
  assert.equal(sentTo('z2').length, 0)
  await app.owner(`update switches set is_on = true where name = 'automatic_replies'`)
})

test('"my next post" waits for a post made after it was turned on, and then belongs to it', async () => {
  const { flow } = await shop.seller.get(`${AT}/flows/${flowId}`), { id } = await shop.seller.post(`${AT}/flows`, { flow: { ...flow, posts: 'next', post: null } })
  await shop.seller.post(`${AT}/flows/${id}/on`, { no: 1 })
  ig().feed.push({ id: 'p0', words: 'An old one', at: new Date(Date.now() - 2 * 86_400_000) })
  await act(ig().comment('n0', 'p0', 'nina', 'price'))
  assert.equal(sentTo('n0').length, 0)
  ig().feed.push({ id: 'p2', words: 'Lemon week', at: new Date(Date.now() + 1000) })
  await act(ig().comment('n1', 'p2', 'nina', 'price'))
  assert.ok(sentTo('n1').length)
  const now = await shop.seller.get(`${AT}/flows/${id}`)
  assert.deepEqual([now.flow.posts, now.flow.post, now.changed], ['chosen', 'p2', false])
})

test('the three short texts: only the owner, only when on, and "I answer soon" only once', async () => {
  const set = (recipe: string, text: string, on = true) => ({ recipe, text, on })
  assert.equal(await helper.no('PUT', `${AT}/fixed-replies`, set('welcome', 'Hi')), 'OWNER_ONLY')
  assert.equal(await shop.seller.no('PUT', `${AT}/fixed-replies`, set('welcome', 'Follow us first to get an answer')), 'FLOW_NOT_READY')
  await act(ig().message('w0', 'quietone', 'Hello'))
  assert.equal(sentTo('quietone').length, 0)
  await shop.seller.put(`${AT}/fixed-replies`, set('welcome', 'Hi {name}! I answer soon. Orders are on our page.'))
  await shop.seller.put(`${AT}/fixed-replies`, set('story', 'Thank you for the story!'))
  await shop.seller.put(`${AT}/fixed-replies`, set('away', 'I am baking. I answer this evening.'))
  ig().names.set('tara', 'Tara Iyer')
  await act(ig().message('w1', 'tara', 'Hello'))
  assert.equal(sentTo('tara')[0]!.text, 'Hi Tara! I answer soon. Orders are on our page.')
  for (const n of [1, 2]) { await act(ig().message(`w2-${n}`, 'quietone', 'Are you open on Sunday?')); await app.owner(`update jobs set run_at = now() where kind = 'auto' and done_at is null`); await free(); await app.work(); await free(); await app.work() }
  assert.deepEqual(sentTo('quietone').map(s => s.text), ['I am baking. I answer this evening.'])
  await act(ig().message('w3', 'storyfan', '', { attachments: [{ type: 'story_mention', payload: { url: 'x' } }] }))
  assert.equal(sentTo('storyfan')[0]!.text, 'Thank you for the story!')
  await act(ig().message('w4', 'hurt', 'I want to die'))
  assert.equal(sentTo('hurt').length, 0)
})

test('the key ends: messages wait, the owner hears it, and after connecting again they go', async () => {
  ig().answers = ['ended']
  await shop.seller.post(`${AT}/flows/${flowId}/on`, { no: (await shop.seller.get(`${AT}/flows/${flowId}`)).no })
  await act(ig().comment('e1', 'p1', 'eva', 'price'))
  assert.equal(sentTo('e1').length, 0)
  assert.ok((await shop.seller.get(`${AT}/notices`)).some((n: any) => n.event === 'instagram_ended'))
  await shop.seller.post(`${AT}/instagram`, { code: 'again' })
  await free(); await app.work()
  assert.ok(sentTo('e1').length)
  await app.owner(`update channel_accounts set key_ends_at = now() + interval '5 days'`)
  await (await import('../src/modules/instagram/index.ts')).renewKeys()
  assert.equal(ig().renewed, 1)
  await shop.seller.delete(`${AT}/instagram`)
  assert.deepEqual([(await shop.seller.get(`${AT}/flows`)).instagram, ig().left], [null, 1])
  await act(ig().comment('e2', 'p1', 'eva2', 'price'))
  assert.equal(sentTo('e2').length, 0)
})

test('an unhappy comment gets no automatic price, even with the word price in it', async () => {
  const { onComment } = await import('../src/modules/flows/decide.ts'), f = { match: 'meaning', words: [], ways: [] } as unknown as Flow
  for (const text of ['Price? My last cake came late', 'How much? You never replied to my DM', 'price? order abhi tak nahi aaya', 'entha? naa order inka raledu', 'price? Wedding cake collapsed before we cut it',
    'price? Everyone says you take money and vanish', 'Price? I did not receive my order yet']) assert.equal(await onComment(f, text), 'yours', text)
  for (const text of ['Price please?', 'kitne ka hai?', 'entha idi?', 'cost for 1 kg?', 'how much for two boxes', 'Nice! price?']) assert.equal(await onComment(f, text), 'send', text)
})

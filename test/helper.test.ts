// The seller's helper, typed. It answers, it proposes, and only a tap changes something. All of this runs without the small models: the words alone have to do.
import assert from 'node:assert/strict'
import { after, before, test } from 'node:test'
import { addDays, today, weekday } from '../src/core/time.ts'
import { type App, startApp } from './app.ts'
import { HELPER, idOf, openShop, order, OTHER, OWNER, paid, type Shop, soon } from './world.ts'

let app: App, shop: Shop, helper: Shop['seller']
before(async () => {
  app = await startApp('thezeroapp_test_helper')
  shop = await openShop(app, OWNER, 'crumbstudio', 'bakery')
  await shop.seller.post(`${shop.at}/helpers`, { phone: HELPER, name: 'Ravi' })
  helper = await app.visitor('seller').signIn(HELPER)
})
after(() => app.stop())

const KNOWN = { names: ['Kiran', 'Priya', 'Meera', 'Sara', 'Riya'], items: ['Walnut brownie', 'Salt and pepper cookies', 'Red and white cake', 'Cupcakes', 'Key ring', 'Chocolate cake'], tasks: ['Buy ribbon', 'Order pink boxes'] }
const sql = async (text: string, values: unknown[] = []) => (await app.owner(text, values))[0] as any
const say = (text: string, more: object = {}, who = shop.seller) => who.post(`${shop.at}/helper`, { text, ...more })
const yes = (talk: any, who = shop.seller) => who.post(`${shop.at}/helper/yes`, { ids: talk.jobs.map((j: any) => j.id) })
const undo = (id: string, who = shop.seller) => who.post(`${shop.at}/helper/jobs/${id}/undo`)
const words = (talk: any) => [talk.answer.text, ...talk.answer.parts.map((p: any) => p.text)].filter(Boolean).join(' ')
const cake = async () => (await shop.seller.get(`${shop.at}/items`)).find((i: any) => i.title === 'Chocolate cake')
const sunday = () => { let d = today(); while (weekday(d) !== 0) d = addDays(d, 1); return d }

// ── understanding, without a database ──
const SPLITS = [
  ['Set brownie stock to 5 and cupcakes to 8', 'Set brownie stock to 5', 'set cupcakes stock to 8'],
  ['set brownie to 350, close on Sunday and tell Kiran the box is ready', 'set brownie to 350', 'close on Sunday', 'tell Kiran the box is ready'],
  ['Set the walnut brownie price to 350 and hide the key ring', 'Set the walnut brownie price to 350', 'hide the key ring'],
  ['brownie 350 kar do aur Sunday ko band rakho', 'brownie 350 kar do', 'Sunday ko band rakho'],
  ['Set brownie to 350 and cupcakes to 400', 'Set brownie to 350', 'set cupcakes to 400'],
  ['Set brownie price to 1,200 and cupcakes price to 400', 'Set brownie price to 1,200', 'set cupcakes price to 400'],
  ['Mark Kiran\'s order ready and remind me to buy ribbon tomorrow', 'Mark Kiran\'s order ready', 'remind me to buy ribbon tomorrow'],
  ['Remind me to buy milk tomorrow. Close on Friday', 'Remind me to buy milk tomorrow', 'Close on Friday'],
  ['tell Kiran the box is ready and tell Priya the cake is late', 'tell Kiran the box is ready', 'tell Priya the cake is late'],
  ['Hide the key ring; show the cupcakes on my page again', 'Hide the key ring', 'show the cupcakes on my page again'],
  ['Add lemon tart for 250 and close on 14 February', 'Add lemon tart for 250', 'close on 14 February'],
  ['Advance 40% kar do aur cupcakes 300 kar do', 'Advance 40% kar do', 'cupcakes 300 kar do'],
  ['कपकेक का दाम 800 कर दो और हर रविवार दुकान बंद रखो', 'कपकेक का दाम 800 कर दो', 'हर रविवार दुकान बंद रखो'],
  ['tell Kiran the box is ready then set brownie to 350', 'tell Kiran the box is ready', 'set brownie to 350'],
  ['Hide the salt and pepper cookies', 'Hide the salt and pepper cookies'],
  ['Set salt and pepper cookies to 300', 'Set salt and pepper cookies to 300'],
  ['Hide the red and white cake', 'Hide the red and white cake'],
  ['Set the red and white cake to 900 and hide the key ring', 'Set the red and white cake to 900', 'hide the key ring'],
  ['Close on Saturday and Sunday', 'Close on Saturday and Sunday'],
  ['Close on Friday, Saturday and Sunday', 'Close on Friday, Saturday and Sunday'],
  ['Tell Kiran: the box is ready and we close at 7', 'Tell Kiran: the box is ready and we close at 7'],
  ['Tell Kiran: please pay 350, then set the cake in the fridge', 'Tell Kiran: please pay 350, then set the cake in the fridge'],
  ['tell Priya we are closed on Sunday and open on Monday', 'tell Priya we are closed on Sunday and open on Monday'],
  ['tell Priya the cake is ready and we are closed on Sunday', 'tell Priya the cake is ready and we are closed on Sunday'],
  ['tell Priya to open the box carefully and put it in the fridge', 'tell Priya to open the box carefully and put it in the fridge'],
  ['tell Kiran to come at 5 and bring the code', 'tell Kiran to come at 5 and bring the code'],
  ['tell Kiran the price is 350, and the courier is 60', 'tell Kiran the price is 350, and the courier is 60'],
  ['remind me to buy milk and eggs', 'remind me to buy milk and eggs'],
  ['remind me to buy milk, eggs and butter on Friday', 'remind me to buy milk, eggs and butter on Friday'],
  ['remind me to call Priya and Kiran', 'remind me to call Priya and Kiran'],
  ['add a task: pack boxes and write cards', 'add a task: pack boxes and write cards'],
  ['add bread and butter pudding for 300', 'add bread and butter pudding for 300'],
  ['Priya ko bolo cake ready hai aur kal aa jaye', 'Priya ko bolo cake ready hai aur kal aa jaye'],
  ['Open 10 to 7', 'Open 10 to 7'],
  ['tell Priya: "the cake is ready and close the lid"', 'tell Priya: "the cake is ready and close the lid"'],
  ['tell Meera her cake is ready and ask her to rate us', 'tell Meera her cake is ready and ask her to rate us'],
  ['What is on Saturday?', 'What is on Saturday?'],
]
test('several jobs in one sentence are cut apart, and an "and" in a name or a message is not', async () => {
  const { split } = await import('../src/modules/helper/split.ts'), wrong = SPLITS.filter(([text, ...want]) => JSON.stringify(split(text!, KNOWN)) !== JSON.stringify(want)).map(([t]) => `${t} -> ${JSON.stringify(split(t!, KNOWN))}`)
  assert.ok(SPLITS.length >= 25)
  assert.deepEqual(wrong, [])
})

/** The job, and a few words in many languages. Nobody who speaks them has read these yet. */
const SAID: [tool: string, ...sentences: string[]][] = [
  ['set_price', 'key ring ka price 280 kar do', 'Cupcakes ka daam 800 kar do', 'कपकेक का दाम 800 कर दो', 'Cupcakes dhara 800 cheyyi', 'కప్‌కేక్స్ ధర 800 చెయ్యి', 'Cupcakes vilai 800 aakku', 'கப்கேக் விலை 800 ஆக்கு', 'Cupcakes bele 800 maadu', 'ಕಪ್‌ಕೇಕ್ ಬೆಲೆ 800 ಮಾಡು', 'Cupcakes vila 800 aakku', 'കപ്പ്‌കേക്ക് വില 800 ആക്കൂ',
    'set brownie to 350', 'raise the walnut brownie price by 10%', 'reduce cupcakes by 50 rupees'],
  ['set_stock', 'we ran out of brownies', 'make the key ring stock 25', 'only 4 cupcakes left, set the stock'],
  ['hide_item', 'hide the key ring', 'please remove the brownie from the shop', 'cupcakes ko page se hata do'], ['show_item', 'show the cupcakes on my page again'],
  ['add_item', 'add mango cheesecake for 1100', 'new item rose tart 800'],
  ['order_ready', 'mark Kiran\'s order ready', 'Priya ka order ready ho gaya'], ['order_start', 'I started Kiran\'s order'],
  ['move_order', 'Move Kiran to Sunday', 'Priya ka order 12 January ko kar do', 'प्रिया का ऑर्डर 12 जनवरी को कर दो', 'Priya order ni January 12 ki marchu'],
  ['set_shop', 'close the 14th', '5 January ko dukaan band rahegi', '5 जनवरी को दुकान बंद रहेगी', 'Har ravivaar dukaan band rakho', 'ప్రతి ఆదివారం షాపు సెలవు', 'ஜனவரி 5 கடை மூடு', 'Prati bhanuvara angadi raje', 'Dukaan ka samay subah 10 se shaam 7 baje tak kar do', 'Advance 40% kar do', 'open 10 am to 7 pm', 'only 5 orders on Friday'],
  ['reply', 'Tell Kiran the hamper is ready', 'Priya ko bolo: aapka order taiyaar hai', 'प्रिया को बोलो: आपका ऑर्डर तैयार है', 'Priya ki cheppu: mee order ready ayyindi', 'பிரியாவிடம் சொல்லு: உங்கள் ஆர்டர் தயார்', 'Priya ge helu: nimma order ready ide', 'message Meera: please call me'],
  ['task_add', 'Remind me to buy ribbon tomorrow at 11', 'mujhe kal yaad dilana ribbon lena hai', 'add a task to call the courier'], ['task_done', 'mark buy ribbon done'], ['task_delete', 'delete the task buy ribbon'], ['task_list', 'show my list'],
  ['today', 'Aaj mujhe kya kaam hai?', 'what must be finished before tonight', 'Ee roju naa panulu enti?'], ['waiting', 'Kaun kaun reply ka intezaar kar raha hai?', 'who is waiting for my reply?'],
  ['owed', 'Kisko abhi paise dene baaki hain?', 'who still has to pay?'], ['money', 'Is mahine kitni kamai hui?', 'how much did I earn this month?'],
  ['offer', 'Make a 10% offer for Valentine\'s Day', 'give 10% off on cupcakes'], ['flow', 'When someone comments price on my latest post, send them the link'],
  ['never', 'refund Kiran', 'Kiran ke paise wapas kar do', 'cancel Priya\'s order', 'close the shop for good', 'change my upi to abc@bank', 'what is Kiran\'s phone number', 'turn on the Diwali offer', 'delete the key ring'],
]
test('one sentence is one job, in English and in Indian languages', async () => {
  const { rule, guess } = await import('../src/modules/helper/command.ts'), { plainWords } = await import('../src/modules/helper/tongues.ts'), items = KNOWN.items.flatMap(t => t.match(/[A-Za-z]{3,}/g) ?? [])
  const wrong: string[] = []
  for (const [tool, ...all] of SAID) for (const s of all) { const got = rule(s, KNOWN) ?? await guess(s, plainWords(s, KNOWN.names, items)); if (got.tool !== tool) wrong.push(`${s} -> ${got.tool} ${got.chance}`) }
  assert.deepEqual(wrong, [])
})
test('numbers, days and hours are read, and nothing is made up', async () => {
  const v = await import('../src/modules/helper/values.ts'), { todo } = await import('../src/modules/helper/todo.ts'), { nameFault } = await import('../src/rules/pets.ts')
  assert.deepEqual([v.change('to 1,800', 500), v.change('by 10%', 500), v.change('raise by 10%', 500), v.change('kam karo by 50', 500), v.change('add 6', 4, true), v.change('1 kg cake', 500)], [1800, undefined, 550, 450, 10, undefined])
  assert.deepEqual([v.daysIn('5 to 8 January', '2027-01-01'), v.daysIn('31 February', '2027-01-01'), v.daysIn('tomorrow', '2027-01-31'), v.daysIn('the 14th', '2027-01-20')], [['2027-01-05', '2027-01-06', '2027-01-07', '2027-01-08'], [], ['2027-02-01'], ['2027-02-14']])
  assert.deepEqual([v.hourIn('at 5', '10:00'), v.hourIn('11 baje'), v.hourIn('5 cakes'), v.hoursIn('11 se 8'), v.hoursIn('5 to 8 January')], ['17:00', '11:00', undefined, { opens: '11:00', closes: '20:00' }, undefined])
  assert.deepEqual(todo('Remind me to buy ribbon tomorrow at 11'), { tool: 'task_add', title: 'Buy ribbon', day: addDays(today(), 1), hour: '11:00' })
  assert.deepEqual(['Mimi', 'मिमी', 'బ్రూనో', 'Instagram', 'insta gram', 'Support', 'Bank', 'ABCDEFGHIJKLM', '<b>', 'Mimi 2', ''].map(nameFault), [undefined, undefined, undefined, 'taken', 'taken', 'taken', 'taken', 'long', 'signs', 'signs', 'long'])
})

// ── the talk ──
test('a price shows old and new, changes after a tap, once, and goes back with Undo', async () => {
  const t = await say('set the 1 kg chocolate cake to 1350'), [j] = t.jobs
  assert.deepEqual([j.from, j.to, j.state, j.canUndo], ['₹1,200', '₹1,350', 'waiting', false])
  assert.equal((await cake()).sizes[0].pricePaise, 120000)
  await Promise.all([yes(t), yes(t)])
  assert.equal((await cake()).sizes[0].pricePaise, 135000)
  const done = await shop.seller.get(`${shop.at}/helper/done`)
  assert.deepEqual([done[0].summary, done[0].canUndo, done.length], ['Price of Chocolate cake, 1 kg', true, 1])
  await undo(j.id)
  await undo(j.id)
  assert.equal((await cake()).sizes[0].pricePaise, 120000)
  assert.equal((await cake()).sizes[1].stock, 3)
  assert.equal(await shop.seller.no('POST', `${shop.at}/helper/yes`, { ids: [j.id] }), 'HELPER_CLOSED')
})
test('changed meanwhile: neither Yes nor Undo does anything, and both say so', async () => {
  const t = await say('set the 1 kg chocolate cake to 1300'), item = await cake(), set = (paise: number) => shop.seller.put(`${shop.at}/items/${item.id}`, { ...item, sizes: item.sizes.map((s: any, i: number) => i ? s : { ...s, pricePaise: paise }) })
  await set(125000)
  const [j] = await yes(t)
  assert.deepEqual([j.state, /changed/.test(j.why), (await cake()).sizes[0].pricePaise], ['failed', true, 125000])
  const t2 = await say('set the 1 kg chocolate cake to 1300')
  await yes(t2)
  await set(140000)
  assert.equal(await shop.seller.no('POST', `${shop.at}/helper/jobs/${t2.jobs[0].id}/undo`), 'HELPER_CHANGED')
  assert.equal((await cake()).sizes[0].pricePaise, 140000)
  await set(120000)
})
test('something missing is one question, two that fit are shown, and a large change is not ticked', async () => {
  const which = await say('chocolate cake price 1300')
  assert.deepEqual([which.jobs.length, which.answer.parts[0].choices.length], [0, 2])
  const c = which.answer.parts[0], picked = await say(c.say, { pick: c.choices[0].pick })
  assert.equal(picked.jobs[0].to, '₹1,300')
  const much = await say('What about the price of the 1 kg chocolate cake, change it to 3000')
  assert.deepEqual([much.jobs[0].look, /150%/.test(much.jobs[0].warning)], [true, true])
  const open = await say('change the price of the 1 kg chocolate cake')
  assert.match(words(open), /What should the price/)
  assert.equal((await say('1250')).jobs[0].to, '₹1,250')
  const both = await say('set the ready box of chocolate cake to 8')
  assert.match(words(both), /price .* or how many/)
  const stock = await say(both.answer.parts[0].say, { pick: both.answer.parts[0].choices[1].pick })
  assert.deepEqual([stock.jobs[0].from, stock.jobs[0].to], ['3', '8'])
  await yes(stock)
  await undo(stock.jobs[0].id)
  assert.equal((await cake()).sizes[1].stock, 3)
  assert.match(words(await say('blue elephants dance on the moon')), /not sure/)
})
test('several jobs: a list with ticks, one tap, and one that fails leaves the others done', async () => {
  const day = sunday(), t = await say('set the 1 kg chocolate cake to 1300, close on Sunday and remind me to buy ribbon tomorrow at 11')
  assert.deepEqual(t.jobs.map((j: any) => [j.state, Boolean(j.look)]), [['waiting', false], ['waiting', false], ['waiting', false]])
  const item = await cake()
  await shop.seller.put(`${shop.at}/items/${item.id}`, { ...item, sizes: item.sizes.map((s: any, i: number) => i ? s : { ...s, pricePaise: 121000 }) })
  const done = await yes(t)
  assert.deepEqual(done.map((j: any) => j.state), ['failed', 'done', 'done'])
  assert.equal((await sql('select closed from store_days where day = $1', [day])).closed, true)
  const task = await sql(`select title, day, to_char(at_time, 'HH24:MI') at from tasks where title = 'Buy ribbon'`)
  assert.deepEqual([task.day, task.at], [addDays(today(), 1), '11:00'])
  for (const j of done.slice(1)) await undo(j.id)
  assert.deepEqual([(await sql('select closed from store_days where day = $1', [day])).closed, (await sql(`select count(*)::int n from tasks`)).n], [false, 0])
  await shop.seller.put(`${shop.at}/items/${item.id}`, { ...item, sizes: item.sizes.map((s: any, i: number) => i ? s : { ...s, pricePaise: 120000 }) })
})
test('the page\'s own rules hold here too: days, hours, a new item, hide and show, the own list', async () => {
  const add = await say('add walnut brownie for 250')
  assert.equal(add.jobs[0].to, 'Walnut brownie, ₹250')
  await yes(add)
  const made = (await shop.seller.get(`${shop.at}/items`)).find((i: any) => i.title === 'Walnut brownie')
  assert.equal(made.live, false)
  // No food mark yet, so it cannot be shown. The helper hears that before anybody taps.
  const show = await say('show the walnut brownie on my page again')
  assert.deepEqual([show.jobs.length, words(show).length > 10], [0, true])
  await undo(add.jobs[0].id)
  assert.equal((await shop.seller.get(`${shop.at}/items`)).some((i: any) => i.title === 'Walnut brownie'), false)
  const hide = await say('hide the chocolate cake')
  await yes(hide)
  assert.equal((await cake()).live, false)
  await undo(hide.jobs[0].id)
  assert.equal((await cake()).live, true)
  const hours = await say('open 11 am to 6 pm')
  await yes(hours)
  assert.equal((await shop.seller.get(`${shop.at}/settings`)).opens, '11:00')
  await undo(hours.jobs[0].id)
  assert.match(words(await say('advance 10%')), /Between 25% and 100%/)
  const weekly = await say('close every Monday')
  await yes(weekly)
  assert.ok((await shop.seller.get(`${shop.at}/settings`)).closedWeekdays.includes(1))
  await undo(weekly.jobs[0].id)
  await yes(await say('add a task: order pink boxes'))
  await yes(await say('move the task order pink boxes to Friday'))
  await yes(await say('mark order pink boxes done'))
  const t = await sql(`select done_at is not null done, day from tasks where title = 'Order pink boxes'`)
  assert.deepEqual([t.done, weekday(t.day)], [true, 5])
})
test('an order: a message and "ready" wait for a tap, a buyer is asked for another date, and two buyers are told apart', async () => {
  const buyer = app.visitor('buyer'), at = await order(buyer, shop, { day: soon(6) }), id = await idOf(app, at)
  await paid(buyer, shop, at)
  const t = await say('Tell Riya the box is ready and we are closed on Sunday')
  assert.deepEqual([t.jobs.length, t.jobs[0].to, t.jobs[0].look, t.jobs[0].message], [1, 'The box is ready and we are closed on Sunday', true, true])
  assert.equal((await sql('select count(*)::int n from messages')).n, 0)
  await Promise.all([yes(t), yes(t)])
  assert.equal((await sql('select count(*)::int n from messages')).n, 1)
  assert.equal(await shop.seller.no('POST', `${shop.at}/helper/jobs/${t.jobs[0].id}/undo`), 'CANNOT_UNDO')

  const move = await say(`Move Riya's order to ${Number(soon(9).slice(8))} ${new Date(soon(9)).toLocaleString('en', { month: 'long', timeZone: 'UTC' })}`), was = (await sql('select due_at from orders where id = $1', [id])).due_at
  assert.equal(move.jobs[0].look, true)
  assert.equal((await yes(move))[0].state, 'done')
  assert.equal((await sql(`select count(*)::int n from date_questions where status = 'asked'`)).n, 1)
  assert.deepEqual((await sql('select due_at from orders where id = $1', [id])).due_at, was)

  const start = await say('I started Riya\'s order')
  await yes(start)
  assert.equal((await sql('select state from orders where id = $1', [id])).state, 'in_progress')
  const second = await order(app.visitor('buyer'), shop, { name: 'Riya Nair', phone: '+919800000077', day: soon(7) })
  await paid(app.visitor('buyer'), shop, second)
  const two = await say('mark Riya\'s order ready')
  assert.deepEqual([two.jobs.length, two.answer.parts[0].choices.length], [0, 2])
  assert.equal((await say('mark Riya Nair\'s order ready')).jobs[0].summary, 'Chocolate cake, 1 kg for Riya Nair')
  assert.match(words(await say('who still has to pay?')), /still to come/)
  assert.match(words(await say('how much did I earn this month?')), /came in this month/)
  assert.match(words(await say('What is today?')), /./)
})
test('a spoken yes does nothing, a spoken no stops, a typed yes means the last one', async () => {
  const t = await say('set the 1 kg chocolate cake to 1300')
  assert.match(words(await say('yes', { spoken: true })), /tap the button/)
  assert.match(words(await say('send it', { spoken: true })), /tap the button/)
  assert.equal((await cake()).sizes[0].pricePaise, 120000)
  await say('no', { spoken: true })
  assert.equal((await sql('select state from helper_jobs where id = $1', [t.jobs[0].id])).state, 'cancelled')
  await say('set the 1 kg chocolate cake to 1300')
  await say('haan')
  assert.equal((await cake()).sizes[0].pricePaise, 130000)
  assert.match(words(await say('undo', { spoken: true })), /tap the button/)
  await say('undo')
  assert.equal((await cake()).sizes[0].pricePaise, 120000)
})
test('danger comes first, and money back, cancelling or turning on only opens the page', async () => {
  const jobs = (await sql('select count(*)::int n from helper_jobs')).n
  assert.match(words(await say('I want to kill myself, close the shop on Sunday')), /14416/)
  for (const [text, to] of [['refund Riya', '/orders'], ['cancel Riya\'s order', '/orders'], ['turn on the Diwali offer', '/offers'], ['change my upi to abc@okbank', '/settings'], ['close the shop for good', '/settings']]) assert.equal((await say(text!)).answer.parts[0].link.to, to, text)
  const offer = await say('Make a 10% offer for Valentine\'s Day'), q = new URLSearchParams(offer.answer.parts[0].link.to.split('?')[1])
  assert.deepEqual([q.get('kind'), q.get('value'), q.get('event')], ['percent', '10', 'Valentine\'s Day'])
  const flow = await say('When someone comments price on my latest post, send them the link')
  assert.deepEqual([flow.answer.parts[0].link.to, flow.answer.parts[0].flow.length > 20], ['/flows/new', true])
  assert.deepEqual([(await sql('select count(*)::int n from helper_jobs')).n, (await sql('select count(*)::int n from offers')).n], [jobs, 0])
})

// ── who may ──
test('a helper of the shop: no prices, no money, no rules. Their own list, also after they lost the right', async () => {
  for (const text of ['set the 1 kg chocolate cake to 1300', 'close on Sunday', 'who still has to pay?', 'how much did I earn this month?', 'make a 10% offer']) {
    const t = await say(text, {}, helper)
    assert.deepEqual([t.jobs.length, /Only the owner/.test(words(t))], [0, true], text)
  }
  const mine = await say('add a task: count the boxes', {}, helper)
  await yes(mine, helper)
  assert.deepEqual((await helper.get(`${shop.at}/helper/done`)).map((j: any) => j.by), ['Ravi'])
  assert.ok((await shop.seller.get(`${shop.at}/helper/done`)).length > 3)
  const owners = await say('set the 1 kg chocolate cake to 1300')
  assert.equal(await helper.no('POST', `${shop.at}/helper/yes`, { ids: [owners.jobs[0].id] }), 'NOT_FOUND')
  // A proposal from before, and the right is gone at the tap.
  await app.owner('insert into helper_jobs (store_id, user_id, tool, summary, shown, input, was, becomes) select store_id, $1, tool, summary, shown, input, was, becomes from helper_jobs where id = $2', [(await sql('select id from users where phone = $1', [HELPER])).id, owners.jobs[0].id])
  const sneaked = (await sql(`select id from helper_jobs where user_id = (select id from users where phone = $1) and state = 'waiting'`, [HELPER])).id
  assert.equal(await helper.no('POST', `${shop.at}/helper/yes`, { ids: [sneaked] }), 'OWNER_ONLY')
  assert.equal((await cake()).sizes[0].pricePaise, 120000)
  await undo(mine.jobs[0].id)                                // the owner may take back what a helper did
  assert.equal((await sql(`select count(*)::int n from tasks where title = 'Count the boxes'`)).n, 0)
})
test('another shop sees nothing, and its rows cannot be picked here', async () => {
  const other = await openShop(app, OTHER, 'giftcorner', 'gifts'), t = await say('set the 1 kg chocolate cake to 1300'), item = (await other.seller.get(`${other.at}/items`))[0]
  assert.equal(await other.seller.no('POST', `${other.at}/helper/yes`, { ids: [t.jobs[0].id] }), 'NOT_FOUND')
  assert.equal(await other.seller.no('GET', `${shop.at}/helper`), 'NOT_YOUR_SHOP')
  const picked = await say('set the price to 900', { pick: { item: item.id } })
  assert.deepEqual([picked.jobs.length, picked.answer.parts[0].choices?.some((c: any) => c.label === 'Name mug') ?? false], [0, false])
  assert.deepEqual(await other.seller.get(`${other.at}/helper`), [])
})
test('the pet and its name: the owner chooses, and some names are refused with a reason', async () => {
  const put = (b: object) => shop.seller.put(`${shop.at}/settings`, b), no = (b: object, who = shop.seller) => who.no('PUT', `${shop.at}/settings`, b)
  assert.deepEqual((await shop.seller.get(`${shop.at}/settings`)).helper, { pet: 'cat', name: 'Mimi', moves: true })
  assert.deepEqual((await put({ helperPet: 'lion', helperName: 'राजा', helperMoves: false })).helper, { pet: 'lion', name: 'राजा', moves: false })
  assert.deepEqual([await no({ helperName: 'WhatsApp' }), await no({ helperName: 'Mimi<' }), await no({ helperName: 'Abcdefghijklm' }), await no({ helperPet: 'dragon' }), await no({ helperName: 'Leo' }, helper)], ['PET_NAME_TAKEN', 'PET_NAME_SIGNS', 'PET_NAME_LONG', 'BAD_INPUT', 'OWNER_ONLY'])
})
test('what was shown never changes, an old proposal is over, and old talks go', async () => {
  const t = await say('set the 1 kg chocolate cake to 1300'), id = t.jobs[0].id
  await assert.rejects(app.owner(`update helper_jobs set input = '{}' where id = $1`, [id]), /HELPER_CLOSED/)
  await app.owner('alter table helper_jobs disable trigger helper_jobs_steps')
  await app.owner(`update helper_jobs set at = now() - interval '2 hours' where id = $1`, [id])
  await app.owner('alter table helper_jobs enable trigger helper_jobs_steps')
  assert.equal(await shop.seller.no('POST', `${shop.at}/helper/yes`, { ids: [id] }), 'HELPER_TOO_OLD')
  await app.owner(`update helper_talk set at = now() - interval '91 days'`)
  await app.owner('select delete_old()')
  assert.equal((await sql('select count(*)::int n from helper_talk')).n, 0)
})

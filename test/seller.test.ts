// The seller's pages: own tasks that come again, the kitchen's list, other hours, one buyer, every payment, and what the clock says.
import assert from 'node:assert/strict'
import { after, before, test } from 'node:test'
import { addDays, today, weekday } from '../src/core/time.ts'
import { eggOf, isAllergy } from '../src/rules/egg.ts'
import { makeRoom } from '../src/rules/make-room.ts'
import { isMuted, NEWS, NEWS_KINDS } from '../src/rules/news.ts'
import { comesOn, newestDay, nextDay, type Repeat } from '../src/rules/repeat.ts'
import type { Work } from '../src/rules/who-waits.ts'
import { type App, startApp, type Visitor } from './app.ts'
import { bag, HELPER, idOf, openShop, order, OTHER, OWNER, paid, type Shop, soon } from './world.ts'

let app: App, cakes: Shop, mugs: Shop, helper: Visitor
before(async () => {
  app = await startApp('thezeroapp_test_seller')
  cakes = await openShop(app, OWNER, 'crumbstudio', 'bakery')
  mugs = await openShop(app, OTHER, 'giftcorner', 'gifts')
  await cakes.seller.post(`${cakes.at}/helpers`, { phone: HELPER, name: 'Asha' })
  helper = await app.visitor('seller').signIn(HELPER)
})
after(() => app.stop())
let n = 100
const phone = () => `+91980000${1000 + n++}`
/** A paid order, and its id. */
const booked = async (s: Shop, more: object = {}) => { const b = app.visitor('buyer'), at = await order(b, s, { phone: phone(), ...more }); await paid(b, s, at); return { b, at, id: (await idOf(app, at)) as string } }
const plan = (who: Visitor, from: string, days = 1) => who.get(`${cakes.at}/plan?from=${from}&days=${days}`)
const events = async (who: Visitor) => (await who.get(`${cakes.at}/notices`)).map((x: { event: string }) => x.event)

test('the days of a task that repeats: the 31st, chosen weekdays, days left out, and a forgotten week', () => {
  const month: Repeat = { repeats: 'month', first: '2027-01-31', weekdays: [] }
  assert.deepEqual([nextDay(month, '2027-02-01'), nextDay(month, '2027-03-01'), nextDay(month, '2027-04-01')], ['2027-02-28', '2027-03-31', '2027-04-30'])
  const week: Repeat = { repeats: 'week', first: '2027-01-04', weekdays: [1, 4] }
  assert.deepEqual([nextDay(week, '2027-01-05'), nextDay(week, '2027-01-05', ['2027-01-07'])], ['2027-01-07', '2027-01-11'])
  assert.equal(comesOn(week, '2027-01-01'), false)
  assert.equal(newestDay({ repeats: 'day', first: '2027-01-01', weekdays: [] }, '2027-01-02', '2027-01-09'), '2027-01-09')
})
test('egg: what is not clear stays open, and an allergy to egg is no wish for egg', () => {
  assert.equal(eggOf({ 'With or without egg': 'Without egg' }, 'egg'), 'without')
  assert.equal(eggOf({ Kind: 'Eggless' }, 'egg'), 'without')
  assert.equal(eggOf({ 'Eggless?': 'Yes' }, 'egg'), 'without')
  assert.equal(eggOf({ 'With egg?': 'No' }, 'egg'), 'without')
  assert.equal(eggOf({ 'With egg?': 'maybe' }, 'egg'), null)
  assert.equal(eggOf({}, 'veg'), 'without')
  assert.equal(eggOf({}, null), null)
  assert.deepEqual(['No', 'none.', '-', undefined].map(isAllergy), [false, false, false, false])
  assert.equal(isAllergy('No nuts please'), true)
})
test('a closed day: work finds another day, never past its last one, never a pinned one', () => {
  const w = (id: string, more: Partial<Work> = {}): Work => ({ id, order: id, step: 1, day: '2027-01-05', first: '2027-01-03', last: '2027-01-05', size: 2, fixed: false, started: false, ...more })
  const r = makeRoom([w('a'), w('b', { fixed: true }), w('c', { first: '2027-01-05' })], '2027-01-05', 0, '2027-01-01', () => 4)
  assert.deepEqual(r, { moves: [{ work: 'a', from: '2027-01-05', to: '2027-01-04' }], left: ['b', 'c'] })
  assert.deepEqual(makeRoom([w('a'), w('b')], '2027-01-05', 2, '2027-01-01', () => 4).moves.length, 1)
})
test('own tasks: every day, ticked twice, one day left out, one day changed, and back again', async () => {
  const now = today(), list = async (on: string) => (await plan(helper, on)).tasks.filter((t: { day: string }) => t.day === on)
  const { id } = await helper.post(`${cakes.at}/tasks`, { title: 'Clean the oven', day: now, time: '18:00', repeats: 'day', remindBefore: 30 })
  assert.equal((await plan(helper, now, 7)).tasks.length, 7)
  await helper.post(`${cakes.at}/tasks/${id}/done`, { day: now })
  await helper.post(`${cakes.at}/tasks/${id}/done`, { day: now })
  await helper.post(`${cakes.at}/tasks/${id}/done`)                                     // the next one is not due yet, so this does nothing
  assert.deepEqual([(await list(now)).length, (await list(addDays(now, 1))).length], [0, 1])
  await helper.post(`${cakes.at}/tasks/${id}/done`, { done: false, day: now })
  assert.equal((await list(now)).length, 1)
  await helper.delete(`${cakes.at}/tasks/${id}?day=${addDays(now, 2)}`)
  await helper.put(`${cakes.at}/tasks/${id}`, { title: 'Clean it well', day: addDays(now, 3), only: addDays(now, 3) })
  assert.deepEqual((await list(addDays(now, 2))).length, 0)
  assert.deepEqual((await list(addDays(now, 3))).map((t: { title: string; repeats: string | null }) => [t.title, t.repeats]), [['Clean it well', null]])
  assert.equal((await list(addDays(now, 4)))[0].title, 'Clean the oven')
  assert.equal(await mugs.seller.no('PUT', `${mugs.at}/tasks/${id}`, { title: 'x' }), 'NOT_FOUND')
  assert.equal(await helper.no('POST', `${cakes.at}/tasks`, { title: 'x', time: '10:00' }), 'BAD_INPUT')
  await helper.delete(`${cakes.at}/tasks/${id}`)
  assert.equal(await helper.no('POST', `${cakes.at}/tasks/${id}/done`, {}), 'NOT_FOUND')
})
test('two people tick the same task at the same moment: one day is done, not two', async () => {
  const now = today(), { id } = await helper.post(`${cakes.at}/tasks`, { title: 'Order boxes', day: now, repeats: 'day' })
  await Promise.all([helper, cakes.seller].map(w => w.post(`${cakes.at}/tasks/${id}/done`, { day: now })))
  assert.equal((await app.owner('select day from tasks where id = $1', [id]))[0].day, addDays(now, 1))
  await helper.delete(`${cakes.at}/tasks/${id}`)
})
test('a task rings once, and the notice ends with the task', async () => {
  const { id } = await helper.post(`${cakes.at}/tasks`, { title: 'Call the farm', day: addDays(today(), 1), time: '10:00', remindBefore: 0 })
  await app.work()
  assert.equal((await events(helper)).includes('task_due'), false)
  await app.owner(`update tasks set remind_at = now() - interval '1 minute' where id = $1`, [id])
  await app.work(); await app.work()
  const mine = (await helper.get(`${cakes.at}/notices`)).filter((x: { event: string }) => x.event === 'task_due')
  assert.deepEqual(mine.map((x: { title: string; task: string }) => [x.title, x.task]), [['Call the farm', id]])
  await helper.post(`${cakes.at}/tasks/${id}/done`)
  assert.equal((await events(helper)).includes('task_due'), false)
})
test('the kitchen: added up, egg, words and allergies, and no money in it', async () => {
  const item = { sizeId: cakes.size, answers: { choice_1: 'Without egg', words: 'Happy birthday Asha', allergy: 'Nuts' } }, day = soon(6)
  const a = await booked(cakes, { day, items: [item] }), b = await booked(cakes, { day, items: [{ ...item, quantity: 2 }] })
  const on = (await app.owner('select work_on from order_work where order_id = $1 order by step desc limit 1', [a.id]))[0].work_on
  await app.owner('update order_work set work_on = $1 where order_id = any($2)', [on, [a.id, b.id]])
  const k = await helper.get(`${cakes.at}/kitchen?day=${on}`), line = k.lines.find((l: { order: string }) => l.order === a.id)
  assert.ok(k.sums.some((s: { quantity: number; egg: string }) => s.quantity === 3 && s.egg === 'without'))
  assert.deepEqual([line.items[0].words, line.items[0].allergy, line.items[0].egg, line.items[0].clash], ['Happy birthday Asha', 'Nuts', 'without', false])
  assert.doesNotMatch(JSON.stringify(k), /paise/i)
  assert.doesNotMatch(JSON.stringify(await plan(helper, on)), /Nuts|Happy birthday/)      // an allergy stands here and not in the calendar
  // A task of the order goes where the work goes.
  const { id } = await helper.post(`${cakes.at}/tasks`, { title: 'Buy the ribbon', day: on, order: a.id })
  assert.equal(await mugs.seller.no('POST', `${mugs.at}/tasks`, { title: 'x', day: on, order: a.id }) === '200', false)
  const { lines: _, ...d } = k
  assert.equal(d.day, on)
  const work = (await app.owner('select id, first_on from order_work where order_id = $1 order by step limit 1', [a.id]))[0], to = addDays(on, -1)
  if (work.first_on <= to) {
    const found = await helper.post(`${cakes.at}/plan/${work.id}/try`, { to })
    await helper.post(`${cakes.at}/plan/${work.id}/move`, { to, plan: found.plan, moves: found.moves.map((m: { work: string; to: string }) => ({ work: m.work, to: m.to })) })
    assert.equal((await app.owner('select day from tasks where id = $1', [id]))[0].day, to)
    await helper.post(`${cakes.at}/plan/undo`)
    assert.equal((await app.owner('select day from tasks where id = $1', [id]))[0].day, on)
  }
})
test('a day is closed: the page shows where the work goes, and only the owner does it', async () => {
  const o = await booked(cakes, { day: soon(9) }), on = (await app.owner('select work_on from order_work where order_id = $1 order by step desc limit 1', [o.id]))[0].work_on
  assert.equal(await helper.no('POST', `${cakes.at}/days/${on}/try`, { holds: 0 }), 'OWNER_ONLY')
  const found = await cakes.seller.post(`${cakes.at}/days/${on}/try`, { holds: 0 }), moves = found.moves.map((m: { work: string; to: string }) => ({ work: m.work, to: m.to }))
  assert.ok(found.moves.length + found.left.length >= 1)
  assert.equal(await cakes.seller.no('PUT', `${cakes.at}/days/${on}`, { closed: true, holds: 0, plan: found.plan, moves: [...moves, { work: o.id, to: on }] }), 'PLAN_CHANGED')
  await cakes.seller.put(`${cakes.at}/days/${on}`, { closed: true, holds: 0, plan: found.plan, moves })
  const d = (await plan(cakes.seller, on)).days[0]
  assert.deepEqual([d.closed, d.work.length], [true, found.left.length])
  await cakes.seller.put(`${cakes.at}/days/${on}`, { closed: false, holds: null })
})
test('other hours: on a weekday, on one day, a break, and more notice before a festival', async () => {
  const on = soon(12), buyer = app.visitor('buyer'), tries = (hour: string, day = on) => buyer.no('POST', `/api/shop/crumbstudio/orders`, bag(cakes, { day, hour, phone: phone() }))
  await cakes.seller.put(`${cakes.at}/settings`, { otherHours: { [weekday(on)]: ['10:00', '14:00'] }, breakFrom: '12:00', breakUntil: '13:00' })
  assert.deepEqual([await tries('16:00'), await tries('12:00'), await tries('13:00')], ['OUTSIDE_HOURS', 'OUTSIDE_HOURS', '200'])
  await cakes.seller.put(`${cakes.at}/days/${on}`, { opens: '15:00', closes: '18:00' })
  assert.deepEqual([await tries('13:00'), await tries('16:00')], ['OUTSIDE_HOURS', '200'])
  assert.equal(await cakes.seller.no('PUT', `${cakes.at}/settings`, { otherHours: { 9: ['10:00', '14:00'] } }), 'BAD_INPUT')
  await cakes.seller.put(`${cakes.at}/settings`, { otherHours: {}, breakFrom: null })
  const far = soon(20)
  assert.equal(await helper.no('PUT', `${cakes.at}/busy-days`, { from: far, until: far }), 'OWNER_ONLY')
  assert.equal(await cakes.seller.no('PUT', `${cakes.at}/busy-days`, { from: far, until: addDays(far, 14) }), 'BAD_INPUT')
  await cakes.seller.put(`${cakes.at}/busy-days`, { from: far, until: addDays(far, 2), holds: 20, noticeHours: 2160 })
  assert.equal(await tries('16:00', far), 'TOO_SOON')
  const month = await helper.get(`${cakes.at}/plan/month?from=${far}&days=3`)
  assert.deepEqual(month.days.map((d: { noticeHours: number }) => d.noticeHours), [2160, 2160, 2160])
})
test('one buyer: money only for the owner, a note, everything first, and no other shop', async () => {
  const number = phone(), o = await booked(cakes, { phone: number, day: soon(14) }), id = (await helper.get(`${cakes.at}/orders/${o.id}`)).buyer.id as string
  await helper.put(`${cakes.at}/buyers/${id}/note`, { note: 'Likes dark chocolate' })
  const seen = await helper.get(`${cakes.at}/buyers/${id}`), all = await cakes.seller.get(`${cakes.at}/buyers/${id}`)
  assert.deepEqual([seen.note, seen.orders, 'paidPaise' in seen, all.paidPaise > 0], ['Likes dark chocolate', 1, false, true])
  assert.equal(await helper.no('PUT', `${cakes.at}/buyers/${id}/all-first`, { on: true }), 'OWNER_ONLY')
  await cakes.seller.put(`${cakes.at}/buyers/${id}/all-first`, { on: true })
  const b = app.visitor('buyer'), next = await order(b, cakes, { phone: number, day: soon(15) })
  const r = (await app.owner('select total_paise, advance_paise from orders where id = $1', [await idOf(app, next)]))[0]
  assert.equal(r.advance_paise, r.total_paise)
  for (const [how, path] of [['GET', ''], ['PUT', '/note'], ['PUT', '/all-first']] as const) assert.equal(await mugs.seller.no(how, `${mugs.at}/buyers/${id}${path}`, how === 'GET' ? undefined : { on: true }), 'NOT_FOUND')
})
test('payments, the file and the numbers: right sums, and never for a helper', async () => {
  for (const path of ['payments', 'payments/file', 'numbers', 'money']) assert.equal(await helper.no('GET', `${cakes.at}/${path}`), 'OWNER_ONLY')
  const p = await cakes.seller.get(`${cakes.at}/payments?show=in`), sum = (await app.owner(`select sum(paise)::bigint n from payments where status = 'paid' and store_id = (select id from stores where handle = 'crumbstudio')`))[0].n
  assert.equal(p.month.inPaise, sum)
  assert.equal((await mugs.seller.get(`${mugs.at}/payments`)).lines.length, 0)
  const x = await cakes.seller.get(`${cakes.at}/numbers`)
  assert.ok(x.paid.orders >= 4 && x.from.length === 1)
  const { toCome } = await cakes.seller.get(`${cakes.at}/money`)
  assert.ok(toCome.length > 0 && toCome.every((o: any) => /^\+91\d{10}$/.test(o.phone)))         // for the reminder that the owner sends by hand
})
test('nobody came: a word after an hour, the owner decides after a day, and a part goes back once', async () => {
  const o = await booked(cakes, { day: soon(16) })
  for (const to of ['in_progress', 'ready']) await cakes.seller.post(`${cakes.at}/orders/${o.id}/step`, { to })
  await app.owner(`update orders set due_at = now() - interval '3 hours', due_to = now() - interval '2 hours' where id = $1`, [o.id])
  await app.work(); await app.work()
  assert.deepEqual([(await events(helper)).filter((e: string) => e === 'not_collected').length, (await events(helper)).includes('nobody_came')], [1, false])
  await app.owner(`update orders set due_at = now() - interval '26 hours', due_to = now() - interval '25 hours' where id = $1`, [o.id])
  await app.work()
  assert.deepEqual([(await events(helper)).includes('nobody_came'), (await events(cakes.seller)).includes('nobody_came')], [false, true])
  const at = `${cakes.at}/orders/${o.id}/not-collected`
  assert.equal(await helper.no('POST', at, {}), 'OWNER_ONLY')
  assert.equal(await cakes.seller.no('POST', at, { backPaise: 99_999_900, reason: 'x' }), 'MORE_THAN_PAID')
  const both = await Promise.all([1, 2].map(() => cakes.seller.no('POST', at, { backPaise: 10_000, reason: 'You called us' })))
  assert.equal(both.filter(x => x === '200').length, 1)
  assert.deepEqual((await app.owner('select r.paise from refunds r join payments p on p.id = r.payment_id where p.order_id = $1', [o.id])).map(r => r.paise), [10_000])
  assert.equal((await events(cakes.seller)).includes('nobody_came'), false)
})
test('the food licence: told before it ends, and on the day after nobody can order until there is a new one', async () => {
  const ends = (days: number) => app.owner(`update stores set fssai_ends_on = $1 where handle = 'crumbstudio'`, [addDays(today(), days)]), licence = async () => (await events(cakes.seller)).filter((e: string) => e.startsWith('licence'))
  const said = async () => (await app.owner(`select count(*) n from notices where event like 'licence%'`))[0].n
  for (const [days, told] of [[31, 0], [30, 1], [7, 2], [1, 3]] as const) { await ends(days); await app.work(); await app.work(); assert.equal(await said(), told, `${days} days before`) }
  assert.deepEqual(await licence(), ['licence_ends'])
  const o = await booked(cakes, { day: soon(18) })
  await ends(-1); await app.work()
  assert.deepEqual(await licence(), ['licence_over'])
  const b = app.visitor('buyer')
  assert.equal(await b.no('POST', '/api/shop/crumbstudio/orders', bag(cakes, { phone: phone() })) === '200', false)
  assert.equal((await b.get('/api/shop/crumbstudio')).takingOrders, false)
  await cakes.seller.post(`${cakes.at}/orders/${o.id}/step`, { to: 'in_progress' })       // what is booked goes on
  await cakes.seller.put(`${cakes.at}/settings`, { fssai: '12345678901234', fssaiEndsOn: addDays(today(), 300) })
  assert.deepEqual(await licence(), [])
  assert.equal(await b.no('POST', '/api/shop/crumbstudio/orders', bag(cakes, { phone: phone(), day: soon(19) })), '200')
})
test('what a person switched off waits behind the bell, and danger cannot be switched off', async () => {
  for (const e of ['hurt', 'claimed', 'give_back']) assert.ok(e in NEWS && !isMuted(e, NEWS_KINDS.map(k => k.key)), e)
  const quiet = { on: false, from: '21:00', until: '08:00' }
  assert.equal(await helper.no('PUT', `${cakes.at}/quiet`, { ...quiet, muted: ['danger'] }), 'BAD_INPUT')
  const sent = async () => (await app.owner(`select count(*) n from alerts where event = 'order_booked' and store_id = (select id from stores where handle = 'crumbstudio')`))[0].n as number
  await cakes.seller.put(`${cakes.at}/quiet`, quiet)
  await booked(cakes, { day: soon(24) }); await app.work()
  const before = await sent()
  await cakes.seller.put(`${cakes.at}/quiet`, { ...quiet, muted: ['orders'], sound: true })
  await booked(cakes, { day: soon(25) }); await app.work()
  assert.deepEqual([before > 0, await sent()], [true, before])
  const list = (await cakes.seller.get(`${cakes.at}/notices`)).filter((x: { event: string }) => x.event === 'order_booked')
  assert.ok(list.length > 0 && list.every((x: { muted: boolean }) => x.muted))
  assert.deepEqual((await helper.get(`${cakes.at}/settings`)).quiet.muted, [])
})
test('"I am not free" hides those hours from buyers only, and a question about a date can be taken back', async () => {
  const on = addDays(today(), 9), buyer = app.visitor('buyer'), free = async () => (await buyer.get(`/api/shop/${cakes.handle}/days?from=${on}&days=1&bag=`))[0]
  const before = (await free()).hours as string[], hour = before[1]!
  const { id } = await cakes.seller.post(`${cakes.at}/tasks`, { title: 'Doctor', day: on, time: hour, minutes: 60, hides: true })
  assert.deepEqual((await free()).hours, before.filter(h => h !== hour))
  assert.equal(await helper.no('POST', `${cakes.at}/tasks`, { title: 'Away', day: on, hides: true }), 'OWNER_ONLY')
  await cakes.seller.post(`${cakes.at}/tasks`, { title: 'Wedding', day: on, hides: true })
  assert.equal((await free()).why, 'closed')
  await cakes.seller.post(`${cakes.at}/tasks/${id}/done`, { done: true })
  const one = await booked(cakes), path = `${cakes.at}/orders/${one.id}`, to = addDays(today(), 20)
  const asked = await cakes.seller.post(`${path}/date`, { day: to, hour, reason: 'The oven broke' })
  assert.ok(asked.questions.date.endsAt)
  assert.equal((await cakes.seller.delete(`${path}/date`)).questions.date, null)
})

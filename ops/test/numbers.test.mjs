import assert from 'node:assert/strict'
import { test } from 'node:test'
import { health, long, page } from '../numbers/page.mjs'
import { count } from '../numbers/pipeline.mjs'
import { ALARMS, judge, readVisits } from '../numbers/watch.mjs'

const well = { up: true, worker: true, visits: 50, faults: 0, p95: 200, cpu: 20, memory: 50, diskFree: 20, messageWait: 0, newsWait: 0, replyWait: 0, money: 0, danger: 0, problems: 0, wrong: 0, ai: true, copyAge: 100, copyStuck: false, practiseAge: 100 }
/** Runs minutes one after the other, as the server does. */
function run(...changes) { const state = { count: {}, open: {} }, rows = [], news = []; changes.forEach((c, i) => { rows.push({ ...well, ...c, at: i * 60 }); news.push(...judge(rows, state)) }); return { state, news } }
const times = (n, c) => Array.from({ length: n }, () => c)

test('a good server wakes nobody', () => assert.deepEqual(run(...times(60, {})).news, []))
test('one bad look is not an alarm, two are, and it ends after five good ones', () => {
  assert.deepEqual(run({ up: false }, {}, { up: false }).news, [])
  const { news, state } = run(...times(2, { up: false }), ...times(4, {}), { up: false }, ...times(5, {}))
  assert.deepEqual(news.map(n => [n.id, !!n.ended]), [['open', false], ['open', true]]); assert.deepEqual(state.open, {})
})
test('every alarm can ring, and after exactly its minutes', () => {
  const bad = { open: { up: false }, worker: { worker: false }, slow: { p95: 1500 }, faults: { faults: 3 }, cpu: { cpu: 90 }, memory: { memory: 95 }, disk: { diskFree: 2 }, messages: { messageWait: 130 }, inbox: { newsWait: 130 }, replies: { replyWait: 400 }, money: { money: 1 }, danger: { danger: 1 }, problems: { problems: 1 }, ai: { ai: false }, wrong: { wrong: 3 }, copy: { copyAge: 27 * 3600 }, stream: { copyStuck: true }, practise: { practiseAge: 41 * 86400 } }
  for (const a of ALARMS) {
    assert.ok(bad[a.id], a.id)
    assert.ok(!run(...times(a.after - 1, bad[a.id])).news.some(n => n.id === a.id), `${a.id} too early`)
    assert.ok(run(...times(a.after, bad[a.id])).news.some(n => n.id === a.id), `${a.id} silent`)
  }
})
test('unknown numbers change nothing: a quiet night keeps an alarm open and starts none', () => {
  assert.deepEqual(run(...times(30, { p95: 5000, visits: 2 })).news, [])
  const nothing = { up: true, worker: true, messageWait: null, newsWait: null, replyWait: null, money: null, wrong: null, copyAge: null, copyStuck: null, practiseAge: null, visits: 0, p95: null, cpu: null }
  assert.deepEqual(run(...times(30, nothing)).news, [])
  assert.ok(run(...times(10, { money: 1 }), ...times(20, { money: null })).state.open.money !== undefined)
})
test('visits: 95 of 100, faults, and a half written line', () => {
  const lines = Array.from({ length: 100 }, (_, i) => JSON.stringify({ status: i < 2 ? 502 : 200, duration: (i + 1) / 1000 }))
  assert.deepEqual(readVisits([...lines, '{"status":20', ''].join('\n')), { visits: 100, faults: 2, p95: 95 })
  assert.deepEqual(readVisits(''), { visits: 0, faults: 0, p95: null })
})

const DAY = 86400, now = 100 * DAY, r = (daysAgo, more = {}) => ({ version: 'v1.0.0', endedAt: now - daysAgo * DAY, committedAt: now - (daysAgo + 1) * DAY, kind: 'planned', result: 'well', brokenSeconds: 0, why: 'x', ...more })
test('healthy way of working: the five numbers', () => {
  const five = health([r(40), r(20), r(15, { result: 'back', brokenSeconds: 120 }), r(10), r(9, { kind: 'repair' }), r(5), r(4, { result: 'stopped' })], [], now)
  assert.deepEqual(five.map(x => [x.value, x.ok]), [['4 in 30 days', true], ['24 hours', true], ['2 of 5', false], ['2 min', true], ['1', true]])
  assert.ok(health([], [], now).every(x => x.value === null && x.ok === null))
})
test('pipeline: green share and usual time, without cancelled runs', () => {
  const run = (name, conclusion, m) => ({ name, conclusion, startedAt: '2027-01-01T10:00:00Z', updatedAt: `2027-01-01T10:0${m}:00Z` })
  const n = count([run('Tests', 'success', 4), run('Tests', 'success', 6), run('Tests', 'failure', 7), run('Tests', 'cancelled', 1)])
  assert.deepEqual([n.tests.runs, n.tests.green, n.tests.minutes, n.tests.last.ok, n.releases.runs], [3, 2, 4, false, 0])
})
test('the page invents nothing, and shows no raw text from outside', () => {
  const empty = page({ now, minutes: [], open: {}, alarms: [], releases: [], copies: [] })
  assert.ok(empty.split('No numbers yet').length > 15); assert.ok(!/NaN|undefined|null|Infinity/.test(empty))
  const full = page({ now, minutes: Array.from({ length: 1440 }, (_, i) => ({ ...well, at: now - (1440 - i) * 60, orders: 3 })), open: { money: now - 600 }, names: { money: 'Money <b>' }, alarms: [{ id: 'cpu', say: 'x', began: now - 7200, ended: now - 3600 }], releases: [r(1, { why: '<script>' })], copies: [{ kind: 'night', at: now - 3600 }], pipeline: count([]) })
  assert.ok(!/NaN|undefined|Infinity|<script>|Money <b>/.test(full)); assert.match(full, /1 thing needs you/)
  assert.equal(long(7200), '2 hours')
})

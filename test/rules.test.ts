// The pure rules, without a server and without a database.
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { test } from 'node:test'
// @ts-expect-error: a page has no types
import { squaresOf as draw } from '../web/buyer/qr.js'
import { lock, unlock } from '../src/core/secret.ts'
import { addDays, clockOf, dayOf, moment, weekday } from '../src/core/time.ts'
import { appCode, stepOf } from '../src/modules/people/app-code.ts'
import { clean } from '../src/modules/photos/clean.ts'
import { advanceOf, upiLink } from '../src/rules/money.ts'
import { NEWS, type News, templateOf } from '../src/rules/news.ts'
import { type Work, whoWaits } from '../src/rules/who-waits.ts'
import { dayFor, stepsOf } from '../src/rules/work-days.ts'

const squaresOf = draw as (text: string) => (boolean | undefined)[][] | undefined
const A = '2030-03-04', B = '2030-03-05', C = '2030-03-06', D = '2030-03-07'
const work = (id: string, day: string, last: string, more: Partial<Work> = {}): Work => ({ id, order: id, step: 1, day, first: A, last, size: 2, fixed: false, started: false, ...more })

test('who can wait: the one with the most time, as few as possible, and never anybody late', () => {
  const room = () => 4
  assert.deepEqual(whoWaits([work('x', B, B), work('a', A, A)], 'x', A, A, room), [{ work: 'x', from: B, to: A }])
  const full = [work('x', D, D), work('soon', A, B), work('later', A, D)]
  assert.deepEqual(whoWaits(full, 'x', A, A, room)!.map(m => m.work), ['x', 'later'])
  assert.equal(whoWaits([work('x', D, D), work('a', A, A), work('b', A, A)], 'x', A, A, room), undefined)
  assert.equal(whoWaits([work('x', D, D), work('a', A, D, { fixed: true }), work('b', A, D, { started: true })], 'x', A, A, room), undefined)
  // A closed day takes nobody.
  const closed = (d: string) => d === B || d === C ? 0 : 4
  assert.equal(whoWaits([work('x', C, C), work('a', A, C), work('b', A, C)], 'x', A, A, closed), undefined)
  // The next day is full too, so one more moves there.
  const chain = whoWaits([work('x', D, D), work('a', A, B), work('b', A, A), work('c', B, C), work('d', B, B)], 'x', A, A, room)
  assert.deepEqual(chain?.map(m => [m.work, m.to]), [['x', A], ['a', B], ['c', C]])
  // Decorating never comes before baking.
  assert.equal(whoWaits([work('bake', B, C, { order: 'o' }), work('deco', C, D, { order: 'o', step: 2 })], 'deco', A, A, room), undefined)
  // 300 works on one day are answered at once, not after minutes.
  const many = Array.from({ length: 300 }, (_, i) => work(`w${i}`, A, D, { size: 1 })), begin = Date.now()
  whoWaits([work('x', D, D), ...many], 'x', A, A, () => 4)
  assert.ok(Date.now() - begin < 2_000)
})

test('when to work: food late and fresh, everything else early', () => {
  const cake = { today: A, dueDay: D, courier: false, freshDays: 2, points: 2, steps: ['Make it'], makes: 'late' as const }
  assert.deepEqual(stepsOf({ ...cake, dueHour: '16:00' }).map(s => [s.first, s.last]), [[B, D]])
  assert.deepEqual(stepsOf({ ...cake, dueHour: '10:00' }).map(s => s.last), [C])
  assert.deepEqual(stepsOf({ ...cake, dueHour: '10:00', dueDay: A }).map(s => [s.first, s.last]), [[A, A]])
  const [bake, deco] = stepsOf({ ...cake, dueHour: '16:00', steps: ['Bake', 'Decorate'] })
  assert.ok(bake!.last < deco!.last)
  const [step] = stepsOf({ ...cake, dueHour: '16:00' })
  assert.equal(dayFor(step!, 'late', A, d => d === D ? 0 : 4), C)
  assert.equal(dayFor(step!, 'early', A, () => 4), B)
  assert.equal(dayFor(step!, 'late', A, () => 0), D)
})

test('money, days and secrets', () => {
  assert.equal(advanceOf(120_000, 50), 60_000)
  for (const total of [100, 101, 99_999]) for (const p of [25, 50, 100]) { const a = advanceOf(total, p); assert.ok(Number.isInteger(a) && a > 0 && a <= total) }
  assert.match(upiLink({ upi: 'a@b', shop: 'Tea & Cake', paise: 100_050, ref: 'K7M2' }), /pn=Tea%20%26%20Cake&am=1000\.50/)
  assert.equal(moment('2030-03-04', '00:30').toISOString(), '2030-03-03T19:00:00.000Z')
  assert.equal(dayOf(new Date('2030-03-03T18:31:00Z')), '2030-03-04')
  assert.equal(clockOf(new Date('2030-03-03T18:31:00Z')), '00:01')
  assert.equal(addDays('2028-02-28', 1), '2028-02-29')
  assert.equal(weekday('2030-03-04'), 1)
  const box = lock('hello', 'me')
  assert.deepEqual([unlock(box, 'me'), unlock(box, 'you')], ['hello', undefined])
})

test('the second code is the one every authenticator app shows', () => {
  // The example from the standard (RFC 6238), which gives 94287082 at second 59. We use its last six digits.
  const secret = 'GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ'
  assert.equal(appCode(secret, 1), '287082')
  assert.equal(stepOf(secret, '287082', 0, 59_000), 1)
  assert.equal(stepOf(secret, '287082', 1, 59_000), undefined)
})

test('a photo loses its notes, keeps which way is up, and odd files are refused', () => {
  const notes = Buffer.concat([Buffer.from('Exif\0\0MM\0*\0\0\0\x08\0\x01\x01\x12\0\x03\0\0\0\x01\0\x06\0\0\0\0\0\0', 'latin1'), Buffer.from('GPS 17.38')])
  const part = (kind: number, body: Buffer) => Buffer.concat([Buffer.from([0xff, kind, (body.length + 2) >> 8, (body.length + 2) & 255]), body])
  const size = (w: number, h: number) => part(0xc0, Buffer.from([8, h >> 8, h & 255, w >> 8, w & 255, 1, 1, 0x11, 0]))
  const jpeg = (w: number, h: number) => Buffer.concat([Buffer.from([0xff, 0xd8]), part(0xe1, notes), part(0xfe, Buffer.from('my home')), size(w, h), part(0xda, Buffer.from([1, 1, 0, 0, 63, 0])), Buffer.from([1, 2, 0xff, 0, 3]), Buffer.from([0xff, 0xd9]), Buffer.from('hidden')])
  const out = clean(jpeg(10, 10)).body.toString('latin1')
  assert.doesNotMatch(out, /GPS|home|hidden/)
  assert.ok(out.includes('Exif\0\0MM'))
  assert.throws(() => clean(jpeg(60_000, 60_000)), /PHOTO_TOO_LARGE/)
  for (const bad of ['', 'GIF89a', '<svg>', '\xff\xd8\xff']) assert.throws(() => clean(Buffer.from(bad, 'latin1')), /NOT_A_PHOTO/)
})

test('every alert fits what Meta takes: no blank too many, none at the start or the end, and a button of at most 25 letters', () => {
  const facts = { name: 'Riya', shop: 'Crumb Studio', item: 'Truffle cake' }
  for (const [name, news] of Object.entries(NEWS) as [string, News][]) {
    if (!news.phone) continue
    const { text, blanks } = templateOf(news)
    assert.match(name, /^[a-z_]+$/)
    assert.doesNotMatch(text, /^\{\{|\}\}\W*$/, name)
    assert.ok(news.button && news.button.length <= 25, name)
    assert.equal(text.replace(/\{\{(\d)\}\}/g, (_, n) => facts[blanks[n - 1]!]), news.phone({ ...facts, ref: '' }), name)
  }
})

test('the code to scan: the same squares as another program draws for this link', () => {
  const squares = squaresOf('upi://pay?pa=crumb%40okaxis&pn=Crumb%20Studio&am=600.00&cu=INR&tn=3U8NHTW')!.map(row => row.map(on => on ? 1 : 0).join('')).join('\n')
  assert.equal(createHash('sha256').update(squares).digest('hex'), '2ac23c9682f3a44157d773906df44ba7ad2dc6fa556a040c19db7f45dd5a3305')
  assert.equal(squaresOf('x'.repeat(1274)), undefined)        // too long: the page shows the UPI name alone
})

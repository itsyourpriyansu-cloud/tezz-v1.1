// Speaking to the helper: what becomes words, what is refused, and that one slow recording cannot stop everybody else.
import assert from 'node:assert/strict'
import { after, before, beforeEach, test } from 'node:test'
import { type App, startApp, type Visitor } from './app.ts'
import { HELPER, openShop, order, OTHER, OWNER, type Shop } from './world.ts'
import type { Speech } from '../src/connections/speech.ts'

const MORE = ['+919000000004', '+919000000005']
let app: App, cakes: Shop, gifts: Shop, helper: Visitor, more: Visitor[], replace: (by: Speech, wait?: number) => void, heard: { wav: Buffer; seconds: number }[] = []
const says = (text: string) => replace({ hear: async (wav, seconds) => { heard.push({ wav, seconds }); return text } })
before(async () => {
  app = await startApp('thezeroapp_test_voice')
  replace = (await import('../src/connections/speech.ts')).replaceSpeech
  cakes = await openShop(app, OWNER, 'crumbstudio', 'bakery')
  gifts = await openShop(app, OTHER, 'giftcorner', 'gifts')
  await order(app.visitor('buyer'), cakes, { name: 'Fatima Khan' })
  await cakes.seller.post(`${cakes.at}/helpers`, { phone: HELPER, name: 'Ravi' })
  helper = await app.visitor('seller').signIn(HELPER)
  for (const phone of MORE) await gifts.seller.post(`${gifts.at}/helpers`, { phone, name: 'Asha' })
  more = await Promise.all(MORE.map(phone => app.visitor('seller').signIn(phone)))
})
after(() => app.stop())
beforeEach(() => { heard = [] })

/** A hum as our page would send it: `quiet` seconds, then `loud` ones, then quiet again. */
function wav(loud: number, { quiet = 0, high = 3_000, rate = 16_000 } = {}) {
  const before = Math.round(quiet * 16_000), middle = Math.round(loud * 16_000), b = Buffer.alloc(44 + (2 * before + middle) * 2)
  b.write('RIFF', 0); b.writeUInt32LE(b.length - 8, 4); b.write('WAVEfmt ', 8); b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(1, 22)
  b.writeUInt32LE(rate, 24); b.writeUInt32LE(rate * 2, 28); b.writeUInt16LE(2, 32); b.writeUInt16LE(16, 34); b.write('data', 36); b.writeUInt32LE(b.length - 44, 40)
  for (let i = 0; i < middle; i++) b.writeInt16LE(i % 2 ? high : -high, 44 + (before + i) * 2)
  return b
}
const send = (who: Visitor, at: string, sound: Buffer, type = 'audio/wav') => who.ask('POST', `${at}/helper/hear`, sound, { 'content-type': type })
const no = async (...given: Parameters<typeof send>) => (await send(...given)).data.error

test('a recording becomes words, for the owner and for a helper, and nothing of it is written down', async t => {
  const lines = t.mock.method(console, 'log', () => {})
  says(' Set the price of  cupcakes to 800 and 50. [BLANK_AUDIO]\n')
  for (const who of [cakes.seller, helper]) {
    const r = await send(who, cakes.at, wav(2))
    assert.deepEqual([r.status, r.data], [200, { text: 'Set the price of cupcakes to 850.' }])
  }
  assert.ok(!lines.mock.calls.some(c => /cupcake/i.test(String(c.arguments[0]))))
})

test('long quiet before and after the words is cut off, and the model still gets a whole WAV', async () => {
  says('hello')
  await send(cakes.seller, cakes.at, wav(1, { quiet: 5 }))
  const { wav: got, seconds } = heard[0]!
  assert.ok(seconds > 1.9 && seconds < 2.1, `${seconds}`)
  assert.deepEqual([got.readUInt32LE(40), got.readUInt32LE(4)], [got.length - 44, got.length - 8])
})

test('the shop\'s own spelling of items and buyers, and only in this shop', async () => {
  says('Phaatima ko bolo cake ready hai')
  assert.equal((await send(cakes.seller, cakes.at, wav(1))).data.text, 'Fatima ko bolo cake ready hai')
  assert.equal((await send(gifts.seller, gifts.at, wav(1))).data.text, 'Phaatima ko bolo cake ready hai')
  const { ownSpelling } = await import('../src/modules/voice/index.ts')
  assert.equal(ownSpelling('browni box', ['Brownie box']), 'Brownie box')
  assert.equal(ownSpelling('bolo Miira ko', ['Meera', 'Mira', 'meera']), 'bolo Miira ko', 'two buyers sound the same, so nobody guesses')
})

test('refused before it reaches the model: wrong person, wrong form, broken, too long, silence', async () => {
  says('hello')
  const good = wav(1), broken = (at: number, value: number) => { const b = Buffer.from(good); b.writeUInt16LE(value, at); return b }
  assert.equal(await no(app.visitor('seller'), cakes.at, good), 'LOGIN_NEEDED')
  assert.equal(await no(gifts.seller, cakes.at, good), 'NOT_YOUR_SHOP')
  for (const type of ['application/json', 'audio/webm']) assert.equal(await no(cakes.seller, cakes.at, good, type), 'NOT_A_SOUND')
  for (const bad of [Buffer.alloc(0), Buffer.from('not a sound at all, only some words that are long enough'), wav(1, { rate: 48_000 })]) assert.equal(await no(cakes.seller, cakes.at, bad), 'NOT_A_SOUND')
  for (const [at, value] of [[0, 1], [20, 3], [22, 2], [34, 8], [40, 7]] as const) assert.equal(await no(cakes.seller, cakes.at, broken(at, value)), 'NOT_A_SOUND', `byte ${at}`)
  assert.equal(await no(cakes.seller, cakes.at, wav(30.1)), 'TOO_BIG')
  assert.equal(await no(cakes.seller, cakes.at, wav(2, { high: 200 })), 'NOTHING_HEARD')
  assert.equal(heard.length, 0)
  assert.equal((await send(cakes.seller, cakes.at, wav(30))).status, 200, 'exactly 30 seconds are fine')
  says(' [BLANK_AUDIO] (music) ...')
  assert.equal(await no(cakes.seller, cakes.at, good), 'NOTHING_HEARD')
})

test('the speech program is down, or hangs: a kind no, and it goes on by itself afterwards', async () => {
  replace({ hear: async () => { throw new Error('ECONNREFUSED') } })
  const r = await send(cakes.seller, cakes.at, wav(1))
  assert.deepEqual([r.status, r.data.error], [503, 'VOICE_OFF'])
  replace({ hear: (_, __, until) => new Promise((_, fail) => until.addEventListener('abort', () => fail(until.reason))) }, 300)
  const both = await Promise.all([no(cakes.seller, cakes.at, wav(1)), no(gifts.seller, gifts.at, wav(1))])
  assert.ok(both.includes('VOICE_OFF') && both.every(b => b.startsWith('VOICE_')), both.join())
  says('hello')
  assert.equal((await send(cakes.seller, cakes.at, wav(1))).data.text, 'hello')
})

test('one recording at a time, three wait, and the next one hears a kind no at once', async () => {
  let now = 0, most = 0, go = () => {}
  const open = new Promise<void>(done => { go = done })
  replace({ hear: async () => { most = Math.max(most, ++now); await open; now--; return 'hello' } })
  const sent = [cakes.seller, helper].map(who => send(who, cakes.at, wav(1))).concat([gifts.seller, ...more].map(who => send(who, gifts.at, wav(1))))
  assert.equal((await Promise.race(sent)).data.error, 'VOICE_BUSY')
  go()
  assert.deepEqual((await Promise.all(sent)).map(r => r.status).sort(), [200, 200, 200, 200, 503])
  assert.equal(most, 1)
})

test('one person cannot fill the line: who sends again waits with the newest one only', async () => {
  const { hear } = await import('../src/connections/speech.ts'), word = (who: string) => hear(wav(1), 1, who).catch(err => err.code)
  let go = () => {}
  const open = new Promise<void>(done => { go = done })
  replace({ hear: async () => { await open; return 'hello' } })
  const begun = word('one')
  await new Promise(done => setTimeout(done, 20))
  const same = [begun, ...Array.from({ length: 3 }, () => word('one'))], other = word('two')
  go()
  assert.equal(await other, 'hello')
  assert.deepEqual(await Promise.all(same), ['hello', 'VOICE_BUSY', 'VOICE_BUSY', 'hello'])
})

test('who waited so long that no time was left hears "busy", and the speech program is not called broken', async () => {
  const { hear } = await import('../src/connections/speech.ts')
  let first = true
  replace({ hear: (_, __, until) => new Promise((done, fail) => {
    if (first) { first = false; setTimeout(done, 400, 'hello') } else until.addEventListener('abort', () => fail(until.reason))
  }) }, 600)
  const both = await Promise.allSettled([hear(wav(1), 1, 'one'), hear(wav(1), 1, 'two')])
  assert.deepEqual(both.map(b => b.status === 'fulfilled' ? b.value : b.reason.code), ['hello', 'VOICE_BUSY'])
})

test('recordings that break off on the way hold no place, and the next one is heard', async () => {
  says('hello')
  const { connect } = await import('node:net')
  await Promise.all(Array.from({ length: 8 }, () => new Promise<void>(done => {
    const line = connect(app.port, '127.0.0.1', () => {
      line.write(`POST ${cakes.at}/helper/hear HTTP/1.1\r\nhost: seller.localhost\r\ncookie: ${cakes.seller.cookie}\r\ncontent-type: audio/wav\r\ncontent-length: 64044\r\n\r\n`)
      line.write(wav(1)); setTimeout(() => line.destroy(), 100)
    })
    line.on('close', () => done()).on('error', () => {})
  })))
  await new Promise(done => setTimeout(done, 200))
  assert.equal((await send(cakes.seller, cakes.at, wav(1))).data.text, 'hello')
  assert.equal(heard.length, 1)
})

test('only the pages of a seller may ask for the microphone', async () => {
  const rights = async (side: 'buyer' | 'seller' | 'desk', path: string) => (await app.visitor(side).ask('GET', path)).headers['permissions-policy']
  assert.match(await rights('seller', '/crumbstudio/ask'), /microphone=\(self\), camera=\(\)/)
  for (const [side, path] of [['buyer', '/crumbstudio'], ['desk', '/']] as const) assert.match(await rights(side, path), /microphone=\(\), camera=\(\)/)
})

test('spoken numbers become digits, and everyday words stay words', async () => {
  const { digits } = await import('../src/modules/voice/numbers.ts')
  for (const [said, wanted] of [
    ['Set the price to three hundred fifty', 'Set the price to 350'], ['set to eight hundred and fifty', 'set to 850'], ['Set the price to 800 and 50.', 'Set the price to 850.'], ['five thousand two hundred', '5200'],
    ['twenty-five cakes', '25 cakes'], ['two cakes', '2 cakes'], ['Close the shop on twentieth January', 'Close the shop on 20 January'], ['twenty fifth of March', '25 of March'],
    ['Cupcake ka price aath sau pachaas kar do', 'Cupcake ka price 850 kar do'], ['Order baarah January ko kar do', 'Order 12 January ko kar do'], ['Advance chaalis percent', 'Advance 40 percent'], ['price sau kar do', 'price 100 kar do'],
    ['dhai sau rupaye karo', '250 rupaye karo'], ['dedh sau', '150'], ['sava sau', '125'], ['paune do sau', '175'], ['nau sau ninyanave', '999'], ['ek hazaar do sau', '1200'], ['do lakh pachaas hazaar', '250000'],
    ['saadhe paanch baje', '5:30 baje'], ['paune nau baje', '8:45 baje'], ['do baje band karo', '2 baje band karo'], ['price kar do sau rupaye', 'price kar do 100 rupaye'], ['saath rupaye', '60 rupaye'],
  ] as const) assert.equal(digits(said), wanted)
  for (const same of ['', 'Fatima ko bata do cake ready hai', 'mere saath raho', 'I am at the shop', 'wait for a second', 'the first order', 'order 4 and 5', 'TZ-AB12 ready', 'add 1,500', '200 and more', 'ek order dikhao']) assert.equal(digits(same), same)
})

test('the button: what it records arrives as a sound the server takes, the microphone goes off at once, and every fault has words', async () => {
  const shown: string[] = [], el: any = { childNodes: [], firstChild: null, dataset: {}, append() {}, remove() {}, querySelector: () => null, querySelectorAll: () => [], contains: () => true, setAttribute() {}, addEventListener() {}, showModal() {}, close() {}, replaceChildren() {} }
  const part = (): any => Object.defineProperty({ ...el, content: el, querySelector: () => part(), focus() {} }, 'innerHTML', { set: v => { shown.push(v) } })
  let tracks = 0, fault: Error | undefined, steps = new Float32Array(16_000).fill(.3), online = true, ignored = false
  const give = (more: Record<string, unknown>) => { for (const [k, value] of Object.entries(more)) Object.defineProperty(globalThis, k, { value, configurable: true, writable: true }) }
  const listeners: Record<string, () => void> = {}, page = { hidden: false, querySelector: part, createElement: part, body: el, documentElement: { classList: { toggle() {} } }, addEventListener: (n: string, f: () => void) => { listeners[n] = f }, removeEventListener: (n: string) => { delete listeners[n] } }
  class Room { createAnalyser() { return { fftSize: 8, getFloatTimeDomainData: (to: Float32Array) => to.fill(.1) } } createMediaStreamSource() { return { connect() {} } } async resume() {} async close() {} }
  class Tape {
    state = 'inactive'; mimeType = 'audio/webm'; ondataavailable = (_: unknown) => {}; onstop = () => {}
    start() { this.state = 'recording' }
    stop() { this.state = 'inactive'; queueMicrotask(() => { this.ondataavailable({ data: new Blob(['x']) }); this.onstop() }) }
  }
  give({ window: globalThis, document: page, history: { pushState() {}, back() {} }, location: new URL('http://seller.localhost/crumbstudio/ask'), addEventListener() {}, scrollTo() {}, scrollY: 0, matchMedia: () => ({ matches: false }), AudioContext: Room, MediaRecorder: Tape,
    OfflineAudioContext: class { async decodeAudioData() { return { getChannelData: () => steps } } },
    navigator: { get onLine() { return online }, mediaDevices: { getUserMedia: async () => { if (fault) throw fault; if (ignored) await new Promise(() => {}); tracks++; return { getTracks: () => [{ stop: () => { tracks = 0 } }] } } } },
    fetch: async (path: string, sent: { body: Blob; headers: Record<string, string> }) => {
      const r = await send(cakes.seller, path.replace('/helper/hear', ''), Buffer.from(await sent.body.arrayBuffer()), sent.headers['content-type'])
      return { ok: r.status === 200, status: r.status, json: async () => r.data }
    } })
  // @ts-expect-error: a page has no types
  const { micButton, micTaps } = await import('../web/shared/mic.js')
  // @ts-expect-error: a page has no types
  const { startApp: open } = await import('../web/shared/app.js')
  open({ name: 'Test', routes: [['/crumbstudio/ask', async () => ({ default: { view: () => '' } })]] })
  const words: string[] = [], c = { params: { shop: 'crumbstudio' }, el: { isConnected: true }, draw() {} }, { mic } = micTaps((_: unknown, text: string) => { words.push(text) })
  const until = async (ok: () => boolean) => { for (let i = 0; i < 100 && !ok(); i++) await new Promise(done => setTimeout(done, 20)); assert.ok(ok()) }
  const on = () => /aria-pressed="true"/.test(String(micButton())), rest = () => /aria-pressed="false" aria-disabled="false"(?![^]*spin)/.test(String(micButton()))
  says('three hundred fifty')

  mic(c); await until(on)
  assert.equal(tracks, 1)
  mic(c); await until(() => words.length === 1)
  assert.deepEqual([words, tracks, rest()], [['350'], 0, true])

  mic(c); await until(on); page.hidden = true; listeners.visibilitychange!()
  assert.equal(tracks, 0, 'another app in front')
  page.hidden = false; await until(rest)
  mic(c); await until(on); c.el.isConnected = false; await until(() => tracks === 0 && rest())
  c.el.isConnected = true
  assert.equal(words.length, 1, 'what was broken off is never sent')

  ignored = true; mic(c); assert.ok(!rest()); ignored = false
  mic(c); await until(on); mic(c); await until(() => words.length === 2)
  assert.ok(rest(), 'the question of the browser was overlooked, and the next tap asks again')
  let go = () => {}
  replace({ hear: async () => { await new Promise<void>(done => { go = done }); return 'late' } })
  mic(c); await until(on); mic(c); await until(() => /Writing down/.test(String(micButton())))
  c.el.isConnected = false
  assert.ok(rest(), 'on the next page the button does not wait for words that nobody wants')
  const gone = c.el
  c.el = { isConnected: true }; go(); await new Promise(done => setTimeout(done, 100))
  assert.deepEqual([gone.isConnected, words.length], [false, 2])

  const say = async (wanted: RegExp) => { shown.length = 0; mic(c); await until(() => shown.length > 0 || on()); if (on()) mic(c); await until(() => shown.some(s => wanted.test(s)) && rest()) }
  for (const [name, wanted] of [['NotFoundError', /No microphone was found/], ['NotReadableError', /Another app/], ['NotAllowedError', /Set Microphone to Allow/]] as const) { fault = Object.assign(new Error(), { name }); await say(wanted) }
  fault = undefined
  online = false; await say(/No internet/); online = true
  steps = new Float32Array(16_000); await say(/Nothing was heard/)
  steps = new Float32Array(0); await say(/Nothing was heard/)
  steps = new Float32Array(16_000).fill(.3); replace({ hear: async () => { throw new Error('OFF') } }); await say(/Listening does not work/)
  assert.equal(tracks, 0)
})

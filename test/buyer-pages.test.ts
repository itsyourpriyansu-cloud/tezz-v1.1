// The buyer's pages run here without a browser: what stays on a phone that several people use, and taps that did the wrong thing.
import assert from 'node:assert/strict'
import { beforeEach, test } from 'node:test'

type Answer = { status?: number; data: unknown } | 'lost'
const NOBODY = { status: 401, data: { error: 'LOGIN_NEEDED', words: 'Please sign in first.' } }
const ITEM = '11111111-1111-4111-8111-111111111111', OTHER = '22222222-2222-4222-8222-222222222222'
const kept = new Map<string, string>(), listeners: Record<string, (e: any) => unknown> = {}, shown: string[] = [], sent: { at: string; body: any }[] = []
let server: Record<string, (body: any) => Answer> = {}, backs = 0, reloads = 0
const el: any = { childNodes: [], firstChild: null, dataset: {}, classList: { toggle() {} }, querySelectorAll: () => [], contains: () => false, addEventListener() {}, setAttribute() {}, removeAttribute() {}, append() {}, remove() {}, replaceChildren() {}, showModal() {}, close() {}, focus() {}, scrollIntoView() {} }
const part = (): any => Object.defineProperty({ ...el, content: el, querySelector: () => part() }, 'innerHTML', { set: v => { shown.push(v) } })
const url = new URL('http://localhost/orders'), place: any = { origin: url.origin, hash: '', reload: () => { reloads++ }, assign: (to: string) => move(to), replace: (to: string) => move(to) }
const move = (to?: string) => { if (to) { const u = new URL(to, url.origin); Object.assign(place, { pathname: u.pathname, search: u.search, href: u.href }) } }
move('/orders')
const give = (more: Record<string, unknown>) => { for (const [k, value] of Object.entries(more)) Object.defineProperty(globalThis, k, { value, configurable: true, writable: true }) }
give({
  location: place, scrollTo() {}, scrollY: 0, matchMedia: () => ({ matches: false }), navigator: { onLine: true, userAgent: '' },
  addEventListener: (n: string, f: (e: any) => unknown) => { if (n !== 'input' && n !== 'change') listeners[n] = f },
  removeEventListener() {},
  history: { state: {}, pushState: (_: unknown, __: string, to?: string) => move(to), replaceState: (_: unknown, __: string, to?: string) => move(to), back: () => { backs++ } },
  document: { hidden: false, body: el, documentElement: el, createElement: part, addEventListener() {}, querySelector: (q: string) => /meta|#first|toast|h1/.test(q) ? null : part() },
  localStorage: { getItem: (k: string) => kept.get(k) ?? null, setItem: (k: string, v: string) => { kept.set(k, v) }, removeItem: (k: string) => { kept.delete(k) }, clear: () => kept.clear() },
  EventSource: class { close() {} }, requestAnimationFrame() {},
  FormData: class { form: any; constructor(form: any) { this.form = form } *[Symbol.iterator]() { yield* Object.entries(this.form.values) } },
  fetch: async (path: string, { method = 'GET', body }: { method?: string; body?: string }) => {
    const at = `${method} ${path.split('?')[0]}`, answer = server[at]?.(body && JSON.parse(body)) ?? { status: 404, data: { error: 'NOT_FOUND', words: `Nobody answers ${at}` } }
    sent.push({ at, body: body && JSON.parse(body) })
    if (answer === 'lost') throw new TypeError('Failed to fetch')
    return { ok: !answer.status, status: answer.status ?? 200, json: async () => structuredClone(answer.data) }
  },
})
// @ts-expect-error: a page has no types
await import('../web/buyer/main.js')
// @ts-expect-error: a page has no types
const { go, reload } = await import('../web/shared/app.js')
// @ts-expect-error: a page has no types
const store = await import('../web/buyer/store.js')
// @ts-expect-error: a page has no types
const wish = await import('../web/buyer/wish.js')

const rest = () => new Promise(done => setTimeout(done, 20))
const page = () => shown.findLast(s => /class="page/.test(s)) ?? ''
/** A tap on a button, or with `values` the sending of a form. */
async function tap(name: string, { set = {}, values }: { set?: Record<string, string>; values?: Record<string, unknown> } = {}) {
  const at: any = { ...el, dataset: { do: name, ...set }, nodeName: values ? 'FORM' : 'BUTTON', values, getAttribute: () => null, querySelector: () => null, closest: (q: string) => q.startsWith('a[') || (q === 'form' && !values) ? null : at }
  listeners[values ? 'submit' : 'click']!({ type: values ? 'submit' : 'click', target: at, preventDefault() {} })
  await rest()
}
const shopOfTest = { handle: 'crumbstudio', name: 'Crumb Studio', kindName: 'Bakery', takingOrders: true, advancePercent: 50, noticeHours: 24, handover: ['pickup'], offers: [], codes: true, answers: [], reviews: [], questions: [], closedWeekdays: [], stars: { count: 0 }, opens: '10:00', closes: '20:00', cancelRule: 'Free until the work starts.',
  items: [{ id: ITEM, title: 'Cake', photos: [], choices: [], details: {}, sizes: [{ id: 's1', label: 'Standard', pricePaise: 100_000, stock: null }] }, { id: OTHER, title: 'Wedding cake', photos: [], choices: [], details: {}, sizes: [] }] }
const signIn = async () => { await tap('askCode', { values: { phone: '98000 04002' } }); await tap('enter', { values: { code: '123456' } }) }
const posted = (at: string) => sent.filter(s => s.at === at).map(s => s.body)
beforeEach(() => {
  kept.clear(); sent.length = 0; shown.length = 0; backs = 0; reloads = 0
  server = {
    'POST /api/sign-in/code': () => ({ data: { sentTo: '4002', ask: 'a' } }), 'GET /api/my-orders': () => ({ data: [] }), 'GET /api/my-address': () => ({ data: { ship: null } }), 'GET /api/my-talks': () => ({ data: [] }), 'GET /api/my-shops': () => ({ data: [] }),
    'POST /api/sign-in': () => { server['GET /api/me'] = () => ({ data: { name: null, phoneEnds: '4002' } }); return { data: { name: null } } }, 'GET /api/me': () => NOBODY,
    'POST /api/saved': b => ({ data: { items: b.items } }), 'GET /api/shop/crumbstudio': () => ({ data: shopOfTest }),
  }
})
const firstPerson = () => { store.keepSignedIn(true); store.keepSaved([ITEM]); store.saveMe({ name: 'Tara Iyer', phone: '9800004001', ship: { address: '1 First Street' } }) }

test('a sign-in that is over takes everything of this person off the phone, and the next one starts empty', async () => {
  firstPerson()
  await go('/account')
  assert.deepEqual([store.savedHere(), store.me(), store.signedIn()], [[], {}, false])
  await signIn()
  assert.deepEqual(posted('POST /api/saved'), [{ items: [] }])
  assert.equal(store.signedIn(), true)
})

test('the sign-in card of an old tab does not give the hearts of the first person to the second', async () => {
  await go('/account')
  firstPerson()                                              // in another tab, after this one was opened
  await signIn()
  assert.deepEqual([posted('POST /api/saved'), store.me()], [[{ items: [] }], {}])
})

test('hearts of somebody who never signed in join them, but not the name and address of another number', async () => {
  store.keepSaved([ITEM]); store.saveMe({ name: 'Tara Iyer', phone: '9800004001' })
  await go('/account'); await signIn()
  assert.deepEqual([posted('POST /api/saved'), store.me(), store.savedHere()], [[{ items: [ITEM] }], {}, [ITEM]])
  store.forgetMe(); store.saveMe({ name: 'Mira Shah', phone: '98000 04002' }); server['GET /api/me'] = () => NOBODY
  await go('/account'); await signIn()
  assert.equal(store.me().name, 'Mira Shah')
})

test('hearts that got lost on a bad line right after signing in are sent again, not wiped', async () => {
  store.keepSaved([ITEM])
  const saves = server['POST /api/saved']!
  server['POST /api/saved'] = () => 'lost'
  let there: string[] = []
  server['GET /api/saved'] = () => ({ data: { signedIn: true, items: there, shops: [] } })
  await go('/account'); await signIn()
  server['POST /api/saved'] = b => { there = b.items; return saves(b) }
  await go('/saved')
  assert.deepEqual([there, store.savedHere()], [[ITEM], [ITEM]])
})

test('a heart after the sign-in is over stays alone on this phone', async () => {
  await go('/crumbstudio')
  firstPerson()
  server['POST /api/saved'] = () => NOBODY
  await tap('heart', { set: { id: OTHER } })
  assert.deepEqual([store.savedHere(), store.me()], [[OTHER], {}])
})

test('two hearts at once: the one that failed does not take the other one along', async () => {
  await go('/crumbstudio')
  store.keepSignedIn(true)
  server['POST /api/saved'] = b => b.items[0] === ITEM ? 'lost' : { data: {} }
  await Promise.all([tap('heart', { set: { id: ITEM } }), tap('heart', { set: { id: OTHER } })])
  assert.deepEqual(store.savedHere(), [OTHER])
})

test('signing out everywhere leaves the page at once, and no step back breaks that off', async () => {
  firstPerson(); server['GET /api/me'] = () => ({ data: { name: 'Tara Iyer', phoneEnds: '4001' } })
  server['POST /api/sign-out-everywhere'] = () => { server['GET /api/me'] = () => NOBODY; return { data: { ok: true } } }
  await go('/account'); await tap('outAll'); await tap('yes', { values: {} })
  assert.deepEqual([place.pathname, backs, kept.size], ['/orders', 0, 0])
  assert.match(page(), /Find my order/)
})

test('signing out in one tab opens the other tabs anew', () => {
  listeners.storage?.({ key: 'saved' })
  assert.equal(reloads, 0)
  listeners.storage?.({ key: null })
  assert.equal(reloads, 1)
})

test('a phone that could not write once does not show old things for ever', () => {
  const write = localStorage.setItem
  localStorage.setItem = () => { throw new Error('full') }
  store.keepSaved([ITEM])
  assert.deepEqual(store.savedHere(), [ITEM])
  localStorage.setItem = write
  store.keepSaved([OTHER])
  kept.set('saved', '[]')                                    // another tab took it out
  assert.deepEqual(store.savedHere(), [])
})

test('the key "Go" in the box of the code tries the code, and books nothing', async () => {
  store.saveBag('crumbstudio', { lines: [{ key: 'k', sizeId: 's1', title: 'Cake', quantity: 1, answers: {} }], day: '2027-06-01', hour: '10:00' })
  server['GET /api/shop/crumbstudio/days'] = () => ({ data: [{ day: '2027-06-01', free: true, hours: ['10:00'] }] })
  server['POST /api/shop/crumbstudio/price'] = b => ({ data: { totalPaise: 90_000, advancePaise: 45_000, savedPaise: 10_000, offer: 'Ten', code: b.code } })
  await go('/crumbstudio/bag'); await tap('code')
  await tap('use', { values: { code: 'ten' } })
  assert.deepEqual([posted('POST /api/shop/crumbstudio/orders'), store.bagOf('crumbstudio').code], [[], 'TEN'])
})

test('an item that has only a price on request opens the question for a price', async () => {
  await go(`/crumbstudio/item/${OTHER}`)
  assert.equal(place.pathname + place.search, `/crumbstudio/ask?item=${OTHER}`)
  assert.doesNotMatch(page(), /∞/)
})

const order = (more = {}) => ({ ref: 'TZ-1', state: 'confirmed', stage: 'Booked', shop: { name: 'Crumb Studio', handle: 'crumbstudio' }, phoneEnds: '4002', updates: false, due: '2027-06-01T05:00:00Z', until: '2027-06-01T06:00:00Z', since: '2027-05-01T05:00:00Z', handover: 'pickup',
  items: [], money: { totalPaise: 100_000, advancePaise: 50_000, paidPaise: 50_000, cashPaise: 0, leftPaise: 50_000, savedPaise: 0 }, refunds: [], changes: [], questions: {}, can: { pay: true }, cancelRule: '', ...more })
test('yes to messages shows, also when the page asked again while the code was read in WhatsApp', async () => {
  server['GET /api/o/link'] = () => ({ data: order() })
  server['POST /api/o/link/updates/code'] = () => ({ data: { ask: 'a' } })
  server['POST /api/o/link/updates'] = () => ({ data: order({ updates: true }) })
  await go('/o/link'); await tap('askCode'); await reload()
  await tap('allow', { values: { code: '123456' } })
  assert.match(page(), /Stop the messages/)
  server['DELETE /api/o/link/updates'] = () => 'lost'
  await tap('noUpdates')
  assert.ok(shown.some(s => /No answer came/.test(s)), 'a lost line has its own words')
})

test('an order never shows two filled buttons', async () => {
  const late = '2027-01-01T00:00:00Z', soon = new Date(Date.now() + 9e5).toISOString(), at = async (o: unknown, then?: string) => {
    server['GET /api/o/link'] = () => ({ data: o }); await go('/o/link'); if (then) await tap(then)
    return page().match(/class="go[ "]/g)?.length ?? 0
  }
  server['POST /api/o/link/bill'] = () => ({ data: { paise: 50_000, upi: 'shop@upi', link: 'upi://pay?x' } })
  assert.equal(await at(order({ state: 'pending_payment', payUntil: late })), 1, 'the time to pay is over')
  assert.equal(await at(order({ state: 'pending_payment', payUntil: soon }), 'bill'), 1, 'paying')
  assert.equal(await at(order({ state: 'expired', can: { claim: true } })), 1, 'ended, and maybe paid')
  assert.equal(await at(order({ can: { pay: true, check: true } })), 1, 'one last look, and the rest to pay')
  server['GET /api/me'] = () => NOBODY
  for (const path of ['/account', '/orders/find']) { await go(path); assert.equal(page().match(/class="go[ "]/g)?.length, 1, path) }
})

test('a price for a day that is full by now lets them choose another day', async () => {
  const day = '2027-06-01'
  server['GET /api/q/link'] = () => ({ data: { status: 'sent', title: 'Cake', wish: 'Blue', wantedOn: day, photos: [], shop: { name: 'Crumb Studio', handle: 'crumbstudio' }, endsAt: '2027-05-30T05:00:00Z', totalPaise: 100_000, advancePaise: 50_000, handover: ['pickup'], questions: [{ key: 'words', name: 'Words', max: 120, none: 'No words' }], cancelRule: '' } })
  server['GET /api/q/link/days'] = () => ({ data: [{ day, free: false, hours: [] }] })
  await go('/q/link')
  assert.doesNotMatch(page(), /What time/)
  await tap('yes', { values: {} })
  assert.ok(shown.some(s => /choose a day first/.test(s)))
  assert.deepEqual(posted('POST /api/q/link/yes'), [])
})

test('an order that was opened here stands in the list without signing in, and leaves it with the person', async () => {
  const soon = new Date(Date.now() + 5 * 864e5).toISOString()
  server['GET /api/o/link'] = () => ({ data: order({ due: soon, until: soon, items: [{ title: 'Rose cake', answers: {} }] }) })
  await go('/o/link'); await go('/orders')
  assert.match(page(), /Rose cake, Crumb Studio\. Booked/)
  await go('/orders?view=calendar')
  assert.match(page(), /Collect Rose cake, Crumb Studio/)
  store.forgetMe(); await go('/orders')
  assert.match(page(), /shows here by itself/)
})

test('a wish for a price comes back as its parts, and words that only look like one stay words', () => {
  const full = wish.wishOf('Boxes\nColours: many', { many: '50', words: 'Diya and Arjun' })
  assert.equal(full, 'Boxes\nColours: many\nHow many: 50\nNames or words: Diya and Arjun')
  assert.deepEqual(wish.partsOf(full).more, { many: '50', words: 'Diya and Arjun', colours: 'many' })
  assert.deepEqual(wish.partsOf('How many: 3'), { text: 'How many: 3', more: {} })
})

test('a message written without internet waits, and goes once when the line is back', async () => {
  server['GET /api/c/link'] = () => ({ data: { shop: { name: 'Crumb Studio', handle: 'crumbstudio' }, seen: 0, messages: [] } })
  server['POST /api/c/link'] = () => 'lost'
  await go('/c/link')
  const box = { value: 'Is it on time?' }, back = listeners.online!
  Object.assign(navigator, { onLine: false })
  el.elements = { text: box }
  await tap('say', { values: {} })
  assert.match(page(), /Is it on time\?/)
  assert.match(kept.get('out:link') ?? '', /Is it on time/)
  Object.assign(navigator, { onLine: true })
  server['POST /api/c/link'] = () => ({ data: {} })
  await back({}); await rest()
  const keys = new Set(posted('POST /api/c/link').map(b => b.key))
  assert.deepEqual([posted('POST /api/c/link').length, keys.size, kept.has('out:link')], [2, 1, false])
  delete el.elements
})

test('an order that the server could not answer keeps its number: the next tap is the same order, and after a real "no" it is a new one', async () => {
  const day = new Date(Date.now() + 3 * 86_400_000).toISOString().slice(0, 10), broke = (status: number, error: string) => () => ({ status, data: { error, words: error } })
  server['GET /api/shop/crumbstudio/days'] = server['POST /api/shop/crumbstudio/days'] = () => ({ data: [{ day, free: true, hours: ['16:00'] }] })
  server['POST /api/shop/crumbstudio/price'] = () => ({ data: { totalPaise: 100_000, advancePaise: 50_000, savedPaise: 0, offer: null, code: null, no: null } })
  store.saveBag('crumbstudio', { day, hour: '16:00', lines: [{ key: 'k1', sizeId: 's1', quantity: 1, answers: {}, title: 'Cake' }] })
  await go('/crumbstudio/bag/day')
  for (const answer of [broke(503, 'NO_DATABASE'), broke(500, 'SOMETHING_BROKE'), () => 'lost' as const, broke(422, 'BAD_INPUT'), broke(503, 'BUSY')]) {
    server['POST /api/shop/crumbstudio/orders'] = answer
    await tap('book', { values: { name: 'Riya', phone: '98000 04002' } })
  }
  const keys = posted('POST /api/shop/crumbstudio/orders').map(b => b.screenKey)
  assert.equal(keys.length, 5)
  assert.deepEqual([new Set(keys.slice(0, 4)).size, keys[4] === keys[0]], [1, false])
})

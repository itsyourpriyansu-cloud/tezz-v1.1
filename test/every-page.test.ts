// Every page of the seller, the helper person and our desk is opened once against the real server, without a browser. A page that breaks, or shows "undefined", stops here.
import assert from 'node:assert/strict'
import { after, before, test } from 'node:test'
import { type App, startApp, type Visitor } from './app.ts'
import { HELPER, idOf, openShop, order, OTHER, OWNER, paid, type Shop, soon } from './world.ts'

const shown: string[] = [], broke: string[] = []
const el: any = { childNodes: [], firstChild: null, dataset: {}, style: {}, classList: { toggle() {}, add() {}, remove() {} }, querySelectorAll: () => [], contains: () => false }
for (const f of ['addEventListener', 'setAttribute', 'removeAttribute', 'replaceChildren', 'append', 'focus', 'remove', 'insertAdjacentHTML', 'after', 'scrollTo', 'scrollIntoView', 'showModal', 'close']) el[f] = () => {}
const part = (): any => Object.defineProperty({ ...el, content: el, querySelector: () => part() }, 'innerHTML', { set: v => { shown.push(v) } })
const place: any = { origin: 'http://seller.localhost', host: 'seller.localhost', hash: '', pathname: '/sign-in', search: '', assign: (to: string) => move(to), replace: (to: string) => move(to), reload() {} }
const move = (to?: string) => { if (to) { const u = new URL(to, place.origin); Object.assign(place, { pathname: u.pathname, search: u.search, href: u.href }) } }
const store = () => { const kept = new Map<string, string>(); return { getItem: (k: string) => kept.get(k) ?? null, setItem: (k: string, v: string) => { kept.set(k, v) }, removeItem: (k: string) => { kept.delete(k) }, clear: () => kept.clear() } }
let who: Visitor, app: App, shop: Shop
for (const [k, value] of Object.entries({
  location: place, scrollTo() {}, scrollY: 0, innerWidth: 1200, innerHeight: 800, matchMedia: () => ({ matches: false, addEventListener() {} }), navigator: { onLine: true, userAgent: '' }, addEventListener() {}, removeEventListener() {},
  history: { state: {}, pushState: (_: unknown, __: string, to?: string) => move(to), replaceState: (_: unknown, __: string, to?: string) => move(to), back() {} },
  document: { hidden: false, body: el, documentElement: el, createElement: part, addEventListener() {}, querySelector: (q: string) => /meta|#first|toast|h1/.test(q) ? null : part(), querySelectorAll: () => [] },
  localStorage: store(), sessionStorage: store(), EventSource: class { close() {} }, requestAnimationFrame() {}, ResizeObserver: class { observe() {} disconnect() {} }, IntersectionObserver: class { observe() {} disconnect() {} },
  fetch: async (path: string, { method = 'GET', body }: { method?: string; body?: string } = {}) => {
    const r = await who.ask(method, path, body && JSON.parse(body))
    if (r.status === 404 || r.status >= 500) broke.push(`${method} ${path}: ${r.status}`)
    return { ok: r.status < 400, status: r.status, json: async () => r.data }
  },
})) Object.defineProperty(globalThis, k, { value, configurable: true, writable: true })
const loud = console.error
before(async () => {
  app = await startApp('thezeroapp_test_pages')
  shop = await openShop(app, OWNER, 'crumbstudio', 'bakery')
  who = shop.seller
  console.error = (...a) => { broke.push(a.map(x => x?.stack ?? String(x)).join(' ').slice(0, 400)) }
})
after(async () => { console.error = loud; await app.stop() })

const rest = () => new Promise(done => setTimeout(done, 5))
/** Opens the pages one after another, and says what is wrong with each. */
async function wrongIn(go: (path: string) => Promise<void>, paths: string[]): Promise<string[]> {
  const wrong: string[] = []
  for (const path of paths) {
    shown.length = broke.length = 0
    await Promise.race([go(path), new Promise(done => setTimeout(done, 5000))])
    await rest()
    const last = shown.findLast(s => /class="(page|wait|bubbles)\b/.test(s)) ?? '', words = last.replace(/<[^>]*>/g, ' ')
    const odd = broke[0] ?? (!last ? 'nothing was drawn' : /class="wait"/.test(last) ? 'it never stopped waiting' : /That did not work|This page is not here/.exec(words)?.[0] ?? /\b(undefined|NaN|Invalid Date)\b|\[object/.exec(last)?.[0])
    if (odd) wrong.push(`${path}: ${odd}`)
  }
  return wrong
}

test('every page of a shop opens: for the owner, for a helper person, on a phone and on a computer', async () => {
  const buyer = app.visitor('buyer'), at = `/crumbstudio`, api = shop.at, phone = (n: number) => `+9198000700${n + 10}`, orders: string[] = []
  for (let n = 0; n < 5; n++) { const o = await order(buyer, shop, { phone: phone(n), day: soon(4 + n) }); orders.push(await idOf(app, o)); if (n) await paid(buyer, shop, o) }
  await shop.seller.post(`${api}/orders/${orders[2]}/step`, { to: 'in_progress' })
  await shop.seller.post(`${api}/orders/${orders[3]}/cancel`, { reason: 'The oven broke' })
  await shop.seller.post(`${api}/orders/${orders[4]}/date`, { day: soon(12), hour: '12:00' })
  await buyer.post('/api/shop/crumbstudio/prices', { screenKey: crypto.randomUUID(), name: 'Kavya Nair', phone: phone(6), wish: 'A cake with flowers', day: soon(12) })
  await buyer.post('/api/shop/crumbstudio/chat', { name: 'Tara Iyer', phone: phone(7), text: 'Can you make it without sugar?', key: crypto.randomUUID() })
  await shop.seller.post(`${api}/offers`, { name: 'Hello', kind: 'rupees', value: 20_000, code: 'HELLO200', from: soon(0), until: soon(30) })
  await shop.seller.post(`${api}/helpers`, { phone: HELPER, name: 'Meena' })
  const one = async (sql: string) => (await app.owner(sql))[0]!.id, price = await one('select id from quotes'), chat = await one('select id from chats limit 1'), person = await one('select customer_id id from orders limit 1'), offer = await one('select id from offers')
  // @ts-expect-error: a page has no types
  await import('../web/seller/main.js')
  // @ts-expect-error: a page has no types
  const { go } = await import('../web/shared/app.js')
  const paths = ['', '/notices', '/inbox', `/inbox/${chat}`, '/answer', '/sent', '/by-itself', '/ask', '/orders', ...orders.map(o => `/orders/${o}`), '/days', `/days?day=${soon(4)}`, '/prices', `/prices/${price}`, '/items', '/add',
    '/items/new', `/items/${shop.item.id}`, '/excel', '/shop', '/settings', '/help', '/settings/answers', '/settings/knows', '/money', '/offers', '/offers/new', `/offers/${offer}`, `/offers/${offer}/change`, '/channels', '/flows', '/comments',
    '/kitchen', `/buyers/${person}`, '/payments', '/numbers', '/links', '/domain', '/helpers', '/settings/helper', '/settings/money', '/settings/address', '/settings/orders', '/settings/about', '/settings/licence', '/settings/quiet', '/settings/pay'].map(p => at + p)
  for (const width of [390, 1200]) {
    Object.assign(globalThis, { innerWidth: width })
    assert.deepEqual(await wrongIn(go, ['/?all', '/new', ...paths]), [])
  }
  // A shop that is not open yet has pages of its own.
  who = await app.visitor('seller').signIn(OTHER)
  await who.post('/api/shops', { kind: 'gifts', handle: 'newshop', name: 'New Shop' })
  assert.deepEqual(await wrongIn(go, ['/newshop', '/newshop/open', '/newshop/first', '/newshop/items', '/newshop/settings', '/newshop/orders', '/newshop/excel']), [])
  assert.equal(place.pathname, '/newshop/excel')
  who = await app.visitor('seller').signIn(HELPER)
  // What is about money or about other people is for the owner alone.
  assert.deepEqual((await wrongIn(go, paths)).map(x => x.slice(at.length)), ['excel', 'money', 'payments', 'numbers', 'domain', 'helpers'].map(p => `/${p}: That did not work`))
})
test('every page of our desk opens', async () => {
  const { deskPerson } = await import('../ops/server/desk-person.ts'), phone = '+919000000009', secret = await deskPerson({ query: async (sql: string, values: unknown[]) => ({ rows: await app.owner(sql, values) }) } as any, phone, 'act'), { appCode } = await import('../src/modules/people/app-code.ts')
  who = await app.visitor('desk').signIn(phone)
  await who.post('/api/app-code', { code: appCode(secret, Math.floor(Date.now() / 30_000)) })
  // @ts-expect-error: a page has no types
  await import('../web/desk/main.js')
  // @ts-expect-error: a page has no types
  const { go } = await import('../web/shared/app.js'), [{ id }] = await app.owner(`select id from stores where handle = 'crumbstudio'`) as [{ id: string }]
  assert.deepEqual(await wrongIn(go, ['/', '/stuck', '/order', '/shops', `/shops/${id}`, '/system', '/more', '/replies', '/numbers', '/log', '/us']), [])
})

// What this phone remembers between pages: the bag of each shop, and the name and number. It stays on the phone.
import { leaveTo } from '../shared/app.js'
import { forget, get, No } from '../shared/net.js'

/** On a seller's own domain the shop stands at the top of the address. Orders, prices, talks and signing in are always on ours. */
export const own = document.querySelector('meta[name=own]')
export const at = (shop, path = '') => own ? path || '/' : `/${shop.handle}${path}`
export const ours = path => own ? own.dataset.home + path : path
/** Goes to what was just made, such as an order. `link`: where the server put it. */
export function openMade(c, link) {
  const { pathname } = new URL(link, location.origin)
  return own ? leaveTo(ours(pathname)) : c.go(pathname, { replace: true })
}

const read = (key, empty) => { try { return JSON.parse(localStorage.getItem(key)) ?? empty } catch { return empty } }
const write = (key, value) => { try { localStorage.setItem(key, JSON.stringify(value)); memory.delete(key) } catch { memory.set(key, value) } }
const memory = new Map()                                     // for a browser that lets nobody write, such as a private window
export const bagOf = shop => memory.get(`bag:${shop}`) ?? read(`bag:${shop}`, { lines: [] })
export const saveBag = (shop, bag) => write(`bag:${shop}`, bag)
export const emptyBag = shop => write(`bag:${shop}`, { lines: [] })
/** The bag of the order that was made last, so "Go back and edit" finds every word again. */
export const keepPlaced = (link, shop) => write('placed', { order: new URL(link, location.origin).pathname, shop, bag: bagOf(shop) })
export const placedAs = path => { const p = memory.get('placed') ?? read('placed', null); return p?.order === path ? p : undefined }
/** The orders and prices that were opened on this phone, the newest first. Each is its private link and what its page said last. */
const MOST_LINKS = 30
export const linksHere = () => memory.get('links') ?? read('links', [])
export const keepLink = row => write('links', [row, ...linksHere().filter(x => x.link !== row.link)].slice(0, MOST_LINKS))
/** What somebody asked a price for. When that price is over, the next question begins with the same words. */
export const keepAsk = (shop, what) => write('ask', { shop, ...what })
export const askedBefore = shop => { const a = memory.get('ask') ?? read('ask', null); return a?.shop === shop ? a : {} }
export const me = () => memory.get('me') ?? read('me', {})
export const saveMe = who => write('me', who)
/** The hearts of this phone, the newest first. Signed in, it is a copy of what the server has. */
export const savedHere = () => memory.get('saved') ?? read('saved', [])
export const keepSaved = ids => write('saved', ids)
/** Did somebody sign in on this phone? Only then a heart is sent. */
export const signedIn = () => memory.get('signedIn') ?? read('signedIn', false)
export const keepSignedIn = yes => write('signedIn', yes)
/** The shop this phone looked at last. The tabs lead back to it from a page that belongs to no shop. */
export const lastShop = () => own ? { handle: own.content, name: memory.get('shop')?.name ?? read('shop', {}).name ?? 'Shop' } : memory.get('shop') ?? read('shop', null)
export function keepShop({ handle, name, city }) {
  const was = lastShop(), known = shopsHere()
  if (was?.handle !== handle || was.name !== name) write('shop', { handle, name })
  const old = known.find(s => s.handle === handle)
  if (!own && (known[0]?.handle !== handle || old.name !== name || (city && old.city !== city))) {
    write('shops', [{ handle, name, city: city ?? old?.city }, ...known.filter(s => s !== old)].slice(0, MOST_LINKS))
  }
}
/** The shops whose link was opened on this phone, the last one first. */
export const shopsHere = () => memory.get('shops') ?? read('shops', [])
/** After signing out nothing about the person stays on the phone. */
export function forgetMe() { memory.clear(); forget() }
// Signing out in one tab empties the phone, and the other tabs still show the person.
addEventListener('storage', e => { if (e.key === null) location.reload() })

/** The shop page comes inside the first page already. After that we ask for it. */
let first = (() => { try { return JSON.parse(document.querySelector('#first')?.textContent ?? 'null') } catch { return null } })()
let kept
/** `fresh`: the shop has changed something just now. */
export async function shopOf(name, fresh = false) {
  if (first) {
    const was = first
    first = null
    if (was.error) throw new No(was.error, was.words, { ...was, status: 404 })
    if (own || was.handle === name.toLowerCase()) return (kept = { at: Date.now(), shop: was }).shop
  }
  if (!fresh && kept?.shop.handle === name && Date.now() - kept.at < 60_000) return kept.shop
  const shop = await get(`/api/shop/${encodeURIComponent(name)}`)
  if (shop.movedTo) { location.replace(at({ handle: shop.movedTo })); return new Promise(() => {}) }
  return (kept = { at: Date.now(), shop }).shop
}

/** The lines of the bag with today's names and prices. What is no longer sold falls out, and we say so. */
export function readBag(shop) {
  const bag = bagOf(shop.handle), lines = [], gone = []
  for (const line of bag.lines) {
    const item = shop.items.find(i => i.sizes.some(s => s.id === line.sizeId)), size = item?.sizes.find(s => s.id === line.sizeId)
    const extra = item?.choices.reduce((n, c) => n + (c.picks.find(p => p.name === line.answers[c.key])?.extraPaise ?? 0), 0)
    if (!item || item.choices.some(c => line.answers[c.key] && !c.picks.some(p => p.name === line.answers[c.key]))) { gone.push(line.title); continue }
    lines.push({ ...line, item, size, title: item.title, each: size.pricePaise + extra })
  }
  return { ...bag, lines, gone, count: lines.reduce((n, l) => n + l.quantity, 0), paise: lines.reduce((n, l) => n + l.each * l.quantity, 0) }
}
/** What is paid at the start: each line's own share, rounded up to a full rupee, as the server does it. */
const share = (paise, percent) => Math.min(paise, Math.ceil(paise * percent / 10_000) * 100)
export const advanceOf = (shop, bag, courierPaise = 0) => bag.lines.reduce(
  (n, l) => n + share(l.each * l.quantity, l.item.advancePercent ?? shop.advancePercent), share(courierPaise, shop.advancePercent))

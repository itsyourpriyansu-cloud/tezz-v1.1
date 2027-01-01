// What this phone remembers between pages: the bag of each shop, and the name and number. It stays on the phone.
import { get, No } from '../shared/net.js'

const read = (key, empty) => { try { return JSON.parse(localStorage.getItem(key)) ?? empty } catch { return empty } }
const write = (key, value) => { try { localStorage.setItem(key, JSON.stringify(value)) } catch { memory.set(key, value) } }
const memory = new Map()                                     // for a browser that lets nobody write, such as a private window
export const bagOf = shop => memory.get(`bag:${shop}`) ?? read(`bag:${shop}`, { lines: [] })
export const saveBag = (shop, bag) => write(`bag:${shop}`, bag)
export const emptyBag = shop => write(`bag:${shop}`, { lines: [] })
export const me = () => memory.get('me') ?? read('me', {})
export const saveMe = who => write('me', who)
/** After signing out nothing about the person stays on the phone. */
export function forgetMe() { memory.clear(); try { localStorage.clear() } catch { /* nothing was kept */ } }

/** The shop page comes inside the first page already. After that we ask for it. */
let first = (() => { try { return JSON.parse(document.querySelector('#first')?.textContent ?? 'null') } catch { return null } })()
let kept
/** `fresh`: the shop has changed something just now. */
export async function shopOf(name, fresh = false) {
  if (first) {
    const was = first
    first = null
    if (was.error) throw new No(was.error === 'SHOP_NOT_FOUND' ? 'NOT_FOUND' : was.error, was.words)
    if (was.handle === name.toLowerCase()) return (kept = { at: Date.now(), shop: was }).shop
  }
  if (!fresh && kept?.shop.handle === name && Date.now() - kept.at < 60_000) return kept.shop
  const shop = await get(`/api/shop/${encodeURIComponent(name)}`)
  if (shop.movedTo) { location.replace(`/${shop.movedTo}`); return new Promise(() => {}) }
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

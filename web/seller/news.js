// What is new in this shop: one line to the server for the whole app, the numbers on the tabs, and the card on top.
import { draw, go, listen, news as changed, say, tell } from '../shared/app.js'
import { html, icon, show } from '../shared/html.js'
import { get, post } from '../shared/net.js'
import { ago } from '../shared/words.js'

const KIND = { needs_you: 'needs', money: 'money', buyer: 'buyer', good: 'info', trouble: 'trouble', danger: 'danger' }
const $ = q => document.querySelector(q)
let shop, stop, list = [], shown = new Set(), now, timer, typed = 0

export const at = n => `/${shop}${n.chat ? `/inbox/${n.chat}` : n.quote && !n.order ? `/prices/${n.quote}` : n.order ? `/orders/${n.order}` : ''}`
export const noticesNow = () => list
/** How many things wait behind each tab. */
export const unread = () => ({
  '': list.filter(n => !n.chat && ['needs_you', 'trouble', 'danger'].includes(n.tone)).length,
  '/inbox': new Set(list.filter(n => n.chat).map(n => n.chat)).size,
})

/** Called for every page. Keeps one line open as long as the shop stays the same. */
export function follow(name) {
  if (name === shop) return
  stop?.()
  away()
  shop = name; stop = undefined; list = []; shown = new Set()
  if (!name) return
  look(true)
  stop = listen(`shop=${name}`, () => { look(); changed() })
}
addEventListener('input', () => { typed = Date.now() })

/** `first`: what was there already before the page opened is not shown as new. */
export async function look(first = false) {
  const asked = shop
  if (!asked) return
  try { const fresh = await get(`/api/shops/${asked}/notices`); if (asked !== shop) return; list = fresh } catch { return }
  const news = list.filter(n => !shown.has(n.id))
  for (const n of list) shown.add(n.id)
  draw()
  if (now && !list.some(n => n.id === now.id)) away()
  const next = news.find(n => n.tone === 'danger') ?? (first ? undefined : news[0])
  if (next && (now?.tone !== 'danger')) card(next)
}

/** One card at a time. The others wait behind the bell. It comes after the person has stopped typing, except for danger. */
function card(n) {
  clearTimeout(timer)
  if (n.tone !== 'danger' && (Date.now() - typed < 4000 || $('dialog'))) { timer = setTimeout(() => list.some(x => x.id === n.id) && card(n), 4000); return }
  if (location.pathname === at(n)) return                    // the person is looking at it already
  now = n
  show($('#isle'), html`<article class="news ${KIND[n.tone]}" data-key="${n.id}" aria-label="${n.title}"><div><small><b>${n.label}</b> · ${ago(n.at)}</small><h3>${n.title}</h3></div>
    ${n.tone !== 'danger' && html`<button class="close" data-news="away" aria-label="Close"><span>${icon('x')}</span></button>`}
    <div class="both">${n.tone !== 'danger' && html`<button class="quiet" data-news="done">${icon('check')}Mark as done</button>`}<button class="go" data-news="open">
      <span><b>${n.button}</b></span></button></div></article>`)
  say(`${n.label}. ${n.title}`, n.tone === 'danger')
  swipe($('.news'))
  stay()
}
const stay = () => { clearTimeout(timer); if (now && now.tone !== 'danger') timer = setTimeout(() => $('.news')?.matches(':hover, :focus-within') ? stay() : away(), 8000) }
function away() { now = undefined; clearTimeout(timer); show($('#isle'), '') }

$('#isle').addEventListener('click', e => {
  const what = e.target.closest('[data-news]')?.dataset.news, n = now
  if (!what || !n) return
  away()
  if (what === 'open') go(at(n))
  if (what === 'done') markDone(n).catch(err => tell(err.words ?? 'That did not work'))
})
export async function markDone(n) {
  const path = `/api/shops/${shop}/notices/${n.id}/done`
  await post(path)
  list = list.filter(x => x.id !== n.id)
  tell('Marked as done', () => post(path, { done: false }))
  draw()
}
/** Up or to the side throws the card away. Danger does not move. */
function swipe(el) {
  let from
  if (el.classList.contains('danger')) return
  el.onpointerdown = e => { if (!e.target.closest('button')) { from = [e.clientX, e.clientY]; el.setPointerCapture(e.pointerId); el.style.transition = 'none' } }
  el.onpointermove = e => { if (from) el.style.transform = `translate(${e.clientX - from[0]}px, ${Math.min(0, e.clientY - from[1])}px)` }
  el.onpointerup = el.onpointercancel = e => {
    if (!from) return
    const x = e.clientX - from[0], y = e.clientY - from[1]
    from = undefined
    el.style.transition = ''
    if (Math.abs(x) < 80 && y > -40) { el.style.transform = ''; return }
    Object.assign(el.style, { transform: `translate(${x * 4}px, ${Math.min(0, y) * 4}px)`, opacity: 0 })
    setTimeout(away, 180)
  }
}

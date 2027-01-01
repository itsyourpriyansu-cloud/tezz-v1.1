// The small machine behind every page: which page belongs to this address, drawing it, and what happens on a tap.
// A page is { load, view, do, title, live }. `view` only returns HTML, `do` has the taps by name, and the machine draws again after each.
import { html, icon, show } from './html.js'
import { No } from './net.js'

const $ = q => document.querySelector(q), main = $('#page')
let app, here, sheet, round = 0, closing = false

/** `routes`: [pattern, () => import(page)]. `bar`: the tabs. `signIn`: where to go when a sign-in is needed. */
export function startApp(given) {
  app = given
  const net = navigator.connection
  document.documentElement.classList.toggle('weak', navigator.deviceMemory <= 2 || !!net?.saveData)
  history.scrollRestoration = 'manual'
  addEventListener('popstate', () => {
    if (closing) { closing = false; return }                 // the step back that only closed something
    if (sheet) return closeSheet(true)
    open(location.pathname + location.search, { back: true })
  })
  addEventListener('click', tapped)
  addEventListener('submit', tapped)
  for (const kind of ['change', 'input']) addEventListener(kind, e => run(e.target.closest?.(`[data-${kind}]`), kind, e))
  const line = () => { $('#offline').hidden = navigator.onLine; if (navigator.onLine && here?.failed) reload() }
  addEventListener('online', line)
  addEventListener('offline', line)
  document.addEventListener('visibilitychange', () => { if (!document.hidden && here && (here.late || Date.now() - here.at > 60_000)) reload() })
  if ('serviceWorker' in navigator) navigator.serviceWorker.register('/sw.js').catch(() => {})
  open(location.pathname + location.search, { back: true })
}

/** The code of a page. After a release the old files are gone, and one full load brings the new ones. */
async function pageAt(found, path) {
  try { return (await found.page()).default } catch (err) {
    if (!navigator.onLine) throw new No('OFFLINE', 'Please look at your connection.')
    let again = true
    try { again = sessionStorage.getItem('loaded') === path; sessionStorage.setItem('loaded', path) } catch { /* a private window */ }
    if (again) throw err
    location.replace(path)
    return new Promise(() => {})
  }
}
function find(path) {
  for (const [pattern, page] of app.routes) {
    const names = [], m = new RegExp(`^${pattern.replace(/:(\w+)/g, (_, n) => { names.push(n); return '([^/]+)' })}/?$`).exec(path)
    if (m) return { page, params: Object.fromEntries(names.map((n, i) => [n, decodeURIComponent(m[i + 1])])) }
  }
}
export function go(path, { replace = false } = {}) {
  if (sheet) { closeSheet(true); replace = true }
  else if (here) history.replaceState({ y: scrollY }, '')
  history[replace ? 'replaceState' : 'pushState']({}, '', path)
  return open(path)
}

async function open(path, { back = false } = {}) {
  const mine = ++round, url = new URL(path, location.origin)
  let found
  try { found = find(url.pathname) } catch { /* half an address, such as /%E0 */ }
  const slow = setTimeout(() => mine === round && show(main, html`<div class="wait" role="status"><i class="spin"></i><span class="unseen">Opening</span></div>`), 250)
  const next = { path, params: found?.params ?? {}, query: url.searchParams, ui: {}, at: Date.now() }
  try {
    if (!found) throw new No('NOT_FOUND', 'This page is not here.')
    next.page = await pageAt(found, path)
    if (typeof next.page.ui === 'function') next.ui = next.page.ui(next)
    next.data = await next.page.load?.(next)
  } catch (err) { next.failed = no(err) }
  clearTimeout(slow)
  if (mine !== round) return                                 // somebody tapped another thing meanwhile
  if (next.failed?.code === 'LOGIN_NEEDED' && app.signIn) return go(`${app.signIn}?then=${encodeURIComponent(path)}`, { replace: true })
  here?.stop?.()
  here = next
  app.opened?.(here)
  main.replaceChildren()                                     // nothing typed on the last page may stand on this one
  draw()
  if (!here.failed) live(here)
  scrollTo(0, back ? history.state?.y ?? 0 : 0)
  const head = main.querySelector('h1')
  if (head && !back) { head.tabIndex = -1; head.focus({ preventScroll: true }) }
}
/** Once for each page, as soon as it has its data. */
function live(p) { if (!p.alive) { p.alive = true; p.stop = p.page.live?.(p, news) } }
/** Asks for the data again and changes only what is different. */
export async function reload() {
  const now = here
  if (!now?.page) return now && (navigator.onLine ? location.reload() : open(now.path, { back: true }))
  const turn = now.turn = (now.turn ?? 0) + 1, newest = () => now === here && turn === now.turn      // an older answer that comes later counts for nothing
  clearTimeout(now.soon)
  now.late = false
  try {
    const data = await now.page.load?.(now)
    if (!newest()) return
    Object.assign(now, { data, failed: undefined, at: Date.now() })
    draw()
    live(now)
  } catch (err) {
    const e = no(err)
    if (!newest()) return
    // What stands there stays, with everything that is typed. Only an answer about the thing itself takes its place.
    if (now.data !== undefined && ![401, 403, 404, 410].includes(e.more.status)) now.soon = setTimeout(() => now === here && reload(), 10_000)
    else if (e.code === 'LOGIN_NEEDED' && app.signIn) go(`${app.signIn}?then=${encodeURIComponent(now.path)}`, { replace: true })
    else { now.failed = e; draw() }
  }
}
/** Something changed. In a tab nobody looks at it waits, so no message counts as read that nobody has read. */
export const news = () => { if (!document.hidden) reload(); else if (here) here.late = true }
export function draw() {
  const view = here.failed ? wrong(here.failed) : here.page.view(here)
  show(main, view)
  show($('#bar'), here.failed ? '' : app.bar?.(here) ?? '')
  document.title = here.failed ? app.name : [typeof here.page.title === 'function' ? here.page.title(here) : here.page.title, app.name].filter(Boolean).join(' · ')
  if (sheet) show(sheet.el.querySelector('.in'), sheet.view(context()))
}
const wrong = e => html`<div class="page"><div class="empty"><h1>${e.code === 'NOT_FOUND' ? 'This page is not here' : e.code === 'OFFLINE' ? 'No internet' : 'That did not work'}</h1>
  ${e.words !== 'This page is not here.' && html`<p class="soft">${e.words}</p>`}
  <div class="wrap">${e.code === 'NOT_FOUND' ? '' : html`<button type="button" class="quiet" data-do="again">${icon('arrow-clockwise')}Try again</button>`}
    <a class="quiet" href="${app.home?.() ?? '/'}">Go to the start</a></div></div></div>`
const no = err => { if (err instanceof No) return err; console.error(err); return new No('SOMETHING_BROKE', 'Something broke on this page. Please try again.') }

// ── taps ──
const common = { again: () => reload(), close: () => closeSheet(), back: () => history.length > 1 ? history.back() : go(app.home?.() ?? '/') }
const context = extra => ({ ...here, ...extra, data: here.data, ui: sheet?.ui ?? here.ui, pageUi: here.ui, draw, reload, go, closeSheet })

function tapped(e) {
  const a = e.type === 'click' && e.target.closest?.('a[href]')
  if (a && a.origin === location.origin && !a.target && !a.hasAttribute('download') && !e.metaKey && !e.ctrlKey && !e.shiftKey && !e.button) {
    e.preventDefault()
    return void go(a.pathname + a.search)
  }
  const el = e.type === 'submit' ? e.target.closest('form[data-do]') : e.target.closest?.('[data-do]:not(form)')
  if (!el) return
  e.preventDefault()
  run(el, 'do', e)
}
async function run(el, kind, event) {
  const name = el?.dataset[kind], work = sheet?.do?.[name] ?? here?.page?.do?.[name] ?? app.do?.[name] ?? common[name]
  if (!work || (kind === 'do' && el.getAttribute('aria-busy') === 'true')) return
  const button = el.nodeName === 'FORM' ? event.submitter ?? el.querySelector('.go') : el, form = el.closest('form')
  for (const x of form?.querySelectorAll('[aria-invalid]') ?? []) x.removeAttribute('aria-invalid')
  for (const x of form?.querySelectorAll('.why') ?? []) x.textContent = ''
  let busy
  try {
    const result = work(context({ el, event, form, set: el.dataset, values: form ? valuesOf(form) : {} }))
    if (!(result instanceof Promise)) return void (kind === 'input' || draw())
    if (kind === 'do') { el.setAttribute('aria-busy', 'true'); busy = setTimeout(() => turning(button), 150) }
    await result
    if (here.page) draw()
  } catch (err) { explain(no(err), form) } finally {
    clearTimeout(busy)
    el.removeAttribute('aria-busy')
    button?.querySelector?.('.spin')?.remove()
  }
}
const turning = button => { const inside = button?.firstElementChild; if (inside?.nodeName === 'SPAN') inside.insertAdjacentHTML('afterbegin', '<i class="spin"></i>') }
/** Shows the "no" at the field it is about, or in the bar below. */
function explain(e, form) {
  if (e.code === 'LOGIN_NEEDED' && app.signIn) return go(`${app.signIn}?then=${encodeURIComponent(location.pathname)}`)
  const field = e.more.field && form?.querySelector(`[name="${CSS.escape(e.more.field)}"]`), why = field?.closest('.field, fieldset')?.querySelector('.why')
  if (!why) return tell(e.words)
  field.setAttribute('aria-invalid', 'true')
  why.textContent = e.more.question ? `${e.more.question} ${e.words}` : e.words
  field.focus()
}
function valuesOf(form) {
  const out = {}
  for (const [k, v] of new FormData(form)) out[k] = typeof v === 'string' ? v.trim() : v
  for (const box of form.querySelectorAll('input[type=checkbox][name]')) out[box.name] = box.checked
  return out
}

// ── what opens from below, and the bar with Undo ──
/** { title, view, do, ui }. Its taps come first, then the ones of the page. */
export function openSheet(s) {
  if (sheet) closeSheet(true)
  const el = document.createElement('dialog')
  el.setAttribute('aria-label', s.title)
  show(el, html`<header><h2>${s.title}</h2><button type="button" class="round" data-do="close" aria-label="Close">${icon('x')}</button></header><div class="in"></div>`)
  document.body.append(el)
  sheet = { ui: {}, ...s, el }
  history.pushState({ y: scrollY }, '')                      // so the phone's own "back" closes it
  el.addEventListener('cancel', e => { e.preventDefault(); closeSheet() })
  el.addEventListener('click', e => { if (e.target === el) closeSheet() })
  show(el.querySelector('.in'), s.view(context()))
  el.showModal()
}
export function closeSheet(already = false) {
  if (!sheet) return
  sheet.el.close()
  sheet.el.remove()
  sheet = undefined
  if (!already) { closing = true; history.back() }
}
let bar
/** `undo`: what the button does. It stays ten seconds, because reading takes time. */
export function tell(words, undo) {
  clearTimeout(bar)
  $('.toast')?.remove()
  const el = document.createElement('div')
  el.className = 'toast'
  show(el, html`<span>${words}</span>${undo && html`<button>Undo</button>`}`)
  ;(sheet?.el ?? document.body).append(el)
  if (undo) el.querySelector('button').onclick = async () => { el.remove(); try { await undo(); await reload() } catch (err) { tell(no(err).words) } }
  say(words)
  bar = setTimeout(() => el.remove(), undo ? 10_000 : 5_000)
}
/** For people who listen to the page. */
export function say(words, now = false) { const el = $(now ? '#shout' : '#say'); el.textContent = ''; setTimeout(() => { el.textContent = words }, 50) }

/** Listens for "there is news" and asks again. Many at once are one question. */
export function listen(query, heard) {
  let line, wait, retry, first = true, pause = 5_000
  const start = () => {
    line = new EventSource(`/api/live?${query}`)
    line.onmessage = () => { pause = 5_000; if (first) { first = false; return } clearTimeout(wait); wait = setTimeout(heard, 300) }
    line.onerror = () => {
      first = false                                          // news may have passed meanwhile, so the next "open" asks again
      if (line.readyState !== 2) return                      // the browser tries again by itself, but not after a "no"
      retry = setTimeout(start, pause)
      pause = Math.min(pause * 2, 120_000)
    }
  }
  start()
  return () => { clearTimeout(wait); clearTimeout(retry); line.close() }
}

/* The owner's springs: stiffness, damping, mass */
export const SPRINGS = { snap: [500, 25, .8], bounce: [340, 20, 1], rubber: [220, 14, 1.1] }

/* A real spring from 0 to 1, as a CSS easing. v: speed at the start, in whole distances a second */
export function spring(k, c, m, v = 0) {
  const a = c / (2 * m), d = Math.sqrt(k / m - a * a)
  const at = t => 1 - Math.exp(-a * t) * (Math.cos(d * t) + (a - v) / d * Math.sin(d * t))
  let end = 1.5, top = 0
  while (end > .1 && Math.abs(at(end) - 1) < .005) end -= .005
  const n = Math.ceil(end / .02), points = []
  for (let i = 0; i <= n; i++) points.push(i === n ? 1 : +at(end * i / n).toFixed(3))
  for (let t = 0; t < end; t += .002) top = Math.max(top, at(t))
  return { ms: Math.round(end * 1000), easing: `linear(${points})`, at, top }
}

export const ui = globalThis.document && start()

function start() {
  const $ = (q, el = document) => el.querySelector(q), root = document.documentElement
  const icon = name => `<svg aria-hidden="true"><use href="#${name}"/></svg>`
  const less = matchMedia('(prefers-reduced-motion: reduce)'), net = navigator.connection
  const calm = () => root.classList.contains('calm')
  const buzz = ms => navigator.vibrate?.(ms) // Android only. An iPhone does nothing
  const linear = CSS.supports('transition-timing-function', 'linear(0, 1)')
  const make = (name, v) => { const s = spring(...SPRINGS[name], v); return linear ? s : { ...s, easing: 'cubic-bezier(.34,1.56,.64,1)' } }
  const S = { snap: make('snap'), bounce: make('bounce'), rubber: make('rubber'), quiet: { ms: 200, easing: 'cubic-bezier(.2,.8,.3,1)' } }
  for (const s of ['snap', 'bounce']) { root.style.setProperty(`--${s}`, S[s].easing); root.style.setProperty(`--${s}-ms`, S[s].ms + 'ms') }
  const follow = () => root.classList.toggle('calm', less.matches); less.addEventListener('change', follow); follow()
  root.classList.toggle('weak', navigator.deviceMemory <= 2 || !!net?.saveData)

  /* Every larger movement goes through here. It starts from where the thing is now, so it can be stopped half way */
  const where = el => { const now = getComputedStyle(el); return { transform: now.transform, opacity: now.opacity } }
  function move(el, to, see, s, delay = 0, from = where(el)) {
    el.getAnimations().forEach(a => a.cancel())
    el.style.transform = to; el.style.opacity = see
    return calm() ? el.animate({ opacity: [from.opacity, see] }, 150)
      : el.animate([from, { transform: to, opacity: see }], { duration: s.ms, easing: s.easing, delay, fill: 'backwards' })
  }
  const play = (el, frames, ms) => calm() || el.animate(frames, { duration: ms, easing: 'ease-in-out' })
  const wiggle = el => play(el, { rotate: [0, -4, 4, -2, 0].map(r => r + 'deg') }, 420)
  const shake = el => play(el, { translate: [0, -8, 8, -4, 0].map(x => x + 'px') }, 320)
  const stretch = d => Math.sign(d) * 60 * (1 - 1 / (Math.abs(d) / 110 + 1))

  /* Words for a screen reader. Both boxes are always on the page, only the words change */
  const say = (words, now) => { const el = $(now ? '#shout' : '#say'); el.textContent = ''; setTimeout(() => el.textContent = words, 50) }

  function done(btn, words) {
    btn.className = btn.className.replace(/red|$/, ' green')
    btn.firstElementChild.innerHTML = '<svg aria-hidden="true" viewBox="0 0 24 24"><path class="tick" pathLength="1" d="M5 13l4.5 4.5L19 7.5"/></svg>'
    btn.firstElementChild.append(words)
    if (calm() || root.classList.contains('weak')) return
    const r = btn.getBoundingClientRect()
    ;['#FEDA75', '#FA7E1E', '#D62976', '#962FBF', '#4F5BD5'].forEach((colour, i) => {
      const bit = document.createElement('i'), a = (i * 72 - 90) * Math.PI / 180
      bit.className = 'bit'; bit.style.cssText = `background:${colour};left:${r.x + r.width / 2 - 4}px;top:${r.y + r.height / 2 - 4}px`
      document.body.append(bit)
      bit.animate([{ transform: 'scale(.4)' }, { transform: `translate(${Math.cos(a) * (r.width / 2 + 14)}px,${Math.sin(a) * 46}px)`, opacity: 0 }], { duration: 480, easing: 'ease-out' }).onfinish = () => bit.remove()
    })
  }

  /* The bar with Undo, 10 seconds */
  const toast = $('.toast'); let toastTime, undoing
  function tell(words, undo) {
    clearTimeout(toastTime); undoing = undo
    $('span', toast).textContent = words; $('button', toast).hidden = !undo
    if (toast.hidden) { toast.hidden = false; toast.style.opacity = 0; toast.style.transform = 'translateY(30px) scale(.85)' }
    move(toast, 'none', 1, S.bounce); say(words)
    const wait = () => toastTime = setTimeout(() => toast.matches(':hover, :focus-within') ? wait() : untell(), undo ? 10000 : 3000)
    wait()
  }
  const untell = () => { clearTimeout(toastTime); move(toast, 'translateY(30px)', 0, S.quiet).onfinish = () => toast.hidden = true }
  $('button', toast).onclick = () => { untell(); undoing() }

  /* ---------- Notices on top ---------- */
  const isle = $('.isle'), shade = $('.shade'), dialog = $('dialog'), RANK = { danger: 0, trouble: 1, needs: 2, money: 3, buyer: 3, info: 4 }
  const list = [], waiting = [], bell = []
  let open = false, over = false, drag = null, left = 0, typed = 0, front, frontAt = 0

  const held = () => over || drag || isle.matches(':focus-within')
  const busy = n => dialog.open || !$('.sheet').hidden || (n.kind !== 'danger' && Date.now() - typed < 4000)

  function notice(n) {
    if (busy(n)) return waiting.push(n)
    const same = n.who && list.find(x => x.who === n.who && x.kind === n.kind)
    if (same) { same.count = (same.count || 1) + 1; $('.name', same.el).textContent = `${same.count} times: ${n.title}`; left = stay(same); return say(n.title) }
    n.el = card(n)
    isle.append(n.el)
    // Nothing may change places under a finger, except danger
    if (held() && n.kind !== 'danger' && list.length) list.splice(1, 0, n)
    else list.unshift(n)
    list.sort((a, b) => a === front && held() && b.kind !== 'danger' ? -1 : b === front && held() && a.kind !== 'danger' ? 1 : RANK[a.kind] - RANK[b.kind])
    say(`${n.line}. ${n.title}`, n.kind === 'danger'); if (n.kind === 'danger') buzz([60, 60, 60])
    place()
  }

  function card(n) {
    const el = $('#note').content.firstElementChild.cloneNode(true), acts = $('.acts', el)
    el.classList.add(n.kind); el.setAttribute('aria-label', n.title)
    $('.says', el).insertAdjacentHTML('afterbegin', (n.pic ? `<img src="files/${n.pic}.webp" alt="" draggable="false">` : '') + icon(n.icon))
    // Names and words come from people: only as text, never as HTML
    $('small b', el).textContent = n.line; $('small span', el).textContent = ' • ' + (n.when || 'now')
    $('.name', el).textContent = n.title; $('.extra p', el).textContent = n.more || 'Nothing more to say here.'
    $('.name', el).onclick = () => act(n, n.main)
    // Every notice can be marked as done. Danger, and what a buyer sees, bring their own second button
    const second = n.second === undefined ? { label: 'Mark as done', icon: 'ok', done: n.ends || 'Done' } : n.second
    for (const [b, a] of [[second, 'quiet'], [n.main, n.main.done ? 'go green' : 'go']]) if (b) {
      const btn = document.createElement('button'), box = document.createElement('span')
      btn.className = a; box.textContent = b.label; if (b.icon) box.insertAdjacentHTML('afterbegin', icon(b.icon))
      if (a === 'quiet') btn.append(...box.childNodes); else btn.append(box)
      btn.onclick = () => act(n, b, btn); acts.append(btn)
    }
    $('.x', el).onclick = () => away(n); $('.x', el).hidden = n.kind === 'danger'
    $('.dot', el).onclick = () => more(n); $('.dot', el).hidden = n.kind === 'danger'
    $('.later', el).onclick = () => act(n, { later: 'I show it again in 1 hour' })
    $('.fewer', el).onclick = () => act(n, { later: 'You see fewer like this. Change it in Settings' })
    Object.assign(el.style, { transform: 'translateY(-50px) scale(.6,.35)', opacity: 0 }) // small and high, like the island
    return el
  }
  const stay = n => n.kind === 'danger' ? Infinity : n.stay || 8

  function place() {
    const one = list[0]?.kind === 'danger' // danger stands alone, the others wait under it
    if (list.length < 2 || one) open = false
    const h = list[0]?.el.offsetHeight, from = list.map(n => where(n.el)) // read everything first, then write: one layout, not five
    isle.classList.toggle('open', open); shade.classList.toggle('on', open)
    $('.page').inert = $('.nav').inert = open
    $('.head b').textContent = list.length + ' notices'
    list.forEach((n, i) => {
      const d = Math.min(i, 3), fresh = front !== list[0] && i === 0
      n.at = open ? `translateY(${i * (h + 20)}px)` : `translateY(${d * (12 + h * .07)}px) scale(${1 - d * .07})`
      n.el.style.zIndex = 50 - i; n.el.inert = !open && i > 0; n.el.classList.toggle('under', n.el.inert)
      if (i || open) n.el.classList.remove('full')
      const dot = $('.dot', n.el), many = !open && list.length > 1
      dot.classList.toggle('many', many); $('b', dot).textContent = many ? list.length : ''
      dot.hidden = open || one; dot.setAttribute('aria-label', many ? `Show all ${list.length} notices` : 'More about this')
      move(n.el, n.at, open || (i < 3 && !(one && i)) ? 1 : 0, one ? S.quiet : S.bounce, open || i ? i * 40 : 0, from[i])
      if (fresh && list.length === 1 && !one) setTimeout(() => list.length === 1 && wiggle($('.x', n.el)), S.bounce.ms)
    })
    if (front !== list[0]) { front = list[0]; frontAt = Date.now() }
    left = list.length > 1 ? 10 : list[0] ? stay(list[0]) : 0
    $('.bell b').textContent = bell.length; $('.bell b').hidden = !bell.length
    $('.bell').setAttribute('aria-label', `Notices, ${bell.length} kept`)
  }

  function away(n, x = 0, y = -1, keep = true) {
    const i = list.indexOf(n); if (i < 0) return
    const focus = n.el.contains(document.activeElement)
    list.splice(i, 1); if (keep) bell.unshift(n)
    n.el.inert = true; n.el.style.zIndex = 60; n.el.classList.remove('full')
    const out = move(n.el, `translate(${x * 460}px,${y * 220}px) ${n.at}`, 0, { ms: 220, easing: 'ease-out' })
    out.onfinish = out.oncancel = () => n.el.remove()
    place(); if (focus) (list[0] ? $('.name', list[0].el) : $('.bell')).focus()
  }
  const allAway = () => [...list].filter(n => n.kind !== 'danger').forEach(n => away(n))

  function more(n) {
    if (list.length > 1) { open = true; place(); return $('.head button').focus({ preventScroll: true }) }
    const up = n.el.classList.toggle('full'), box = $('.extra', n.el); left = 20
    if (!up) return
    Object.assign(box.style, { transform: 'translateY(-70px)', opacity: 0 }); move(box, 'none', 1, S.bounce)
  }

  function act(n, b, btn) {
    if (n.busy || Date.now() - frontAt < 350) return // a second tap must not hit the card that just came up
    const again = () => { n.at = ''; bell.includes(n) && bell.splice(bell.indexOf(n), 1); notice(n) }
    if (b.done && btn?.classList.contains('go')) { done(btn, 'Done'); n.busy = true; return setTimeout(() => { n.busy = false; away(n, 0, -1, false); tell(b.done, again) }, calm() ? 300 : 650) }
    away(n, 0, -1, !!b.later); tell(b.later || b.go || b.done, b.go ? null : again)
  }

  /* Swipe: up or to the side is away, down is more. Every one has a button too */
  isle.addEventListener('pointerdown', e => {
    const el = e.target.closest('.note'), n = list.find(x => x.el === el)
    if (n && !e.button && (open || n === list[0])) drag = { n, el, x: e.clientX, y: e.clientY, last: [] }
  })
  isle.addEventListener('pointermove', e => {
    if (!drag) return
    const g = drag, dx = e.clientX - g.x, dy = e.clientY - g.y
    if (!g.way) {
      if (Math.hypot(dx, dy) < 8) return
      g.way = Math.abs(dx) > Math.abs(dy) ? 'x' : 'y'
      if (open && g.way === 'y') return drag = null // the list scrolls
      const now = new DOMMatrix(getComputedStyle(g.el).transform), rest = new DOMMatrix(g.n.at)
      g.ox = now.e - rest.e; g.oy = now.f - rest.f // caught while it was still moving
      g.el.getAnimations().forEach(a => a.cancel()); g.el.setPointerCapture(e.pointerId)
    }
    const stuck = g.n.kind === 'danger', d = g.way === 'x' ? dx : dy
    g.d = stuck || (g.way === 'y' && d > 0) ? stretch(d) : d
    g.el.style.transform = `translate(${g.ox + (g.way === 'x' ? g.d : 0)}px,${g.oy + (g.way === 'y' ? g.d : 0)}px) ${g.n.at}`
    g.last.push([e.timeStamp, d]); while (g.last.length > 2 && e.timeStamp - g.last[0][0] > 80) g.last.shift()
  })
  const drop = e => {
    const g = drag; drag = null; if (!g?.way) return
    const [[t0, d0], [t1, d1]] = [g.last[0], g.last.at(-1)], v = e.timeStamp - t1 > 100 ? 0 : (d1 - d0) / Math.max(t1 - t0, 1)
    addEventListener('click', stop, { capture: true, once: true }); setTimeout(() => removeEventListener('click', stop, true))
    const gone = Math.sign(d1) * v > .5 || Math.abs(d1) > (g.way === 'x' ? 90 : 45)
    if (gone && e.type === 'pointerup' && g.n.kind !== 'danger') {
      if (g.way === 'x') return away(g.n, Math.sign(g.d), 0)
      if (g.d < 0) return allAway()
      if (!g.el.classList.contains('full')) more(g.n)
    }
    move(g.el, g.n.at, 1, make(g.n.kind === 'danger' ? 'rubber' : 'bounce', Math.max(-20, Math.min(20, v * 1000 / -g.d || 0))))
  }
  const stop = e => { e.stopPropagation(); e.preventDefault() }
  isle.addEventListener('pointerup', drop); isle.addEventListener('pointercancel', drop)
  isle.addEventListener('pointerover', e => over = e.pointerType === 'mouse' && !!e.target.closest('.note'))
  isle.addEventListener('pointerleave', () => over = false)
  const shut = () => { open = false; place(); list[0] && $('.dot', list[0].el).focus() }
  shade.onclick = $('.fold').onclick = shut; $('.all').onclick = allAway
  setInterval(() => {
    if (waiting.length && !busy(waiting[0])) waiting.splice(0).forEach(notice)
    if (!list.length || held() || open || document.hidden || dialog.open) return
    if ((left -= .5) <= 0) allAway()
  }, 500)

  /* ---------- Page from below. It also shows what the bell kept ---------- */
  const sheet = $('.sheet'), grip = $('.grip'); let back, pull
  function showSheet(title, rows) {
    back = document.activeElement; $('h2', sheet).textContent = title
    $('ul', sheet).replaceChildren(...rows.map(([a, b]) => { const li = document.createElement('li'), s = document.createElement('small'); li.textContent = a; s.textContent = b; li.append(s); return li }))
    sheet.hidden = false; $('.page').inert = $('.nav').inert = isle.inert = true; $('.veil').classList.add('on')
    Object.assign(sheet.style, { transform: `translateY(${sheet.offsetHeight}px)`, opacity: 1 })
    move(sheet, 'translateY(0px)', 1, S.bounce); $('.shut', sheet).focus()
  }
  function hideSheet() {
    if (sheet.hidden) return
    $('.page').inert = $('.nav').inert = isle.inert = false; $('.veil').classList.remove('on')
    move(sheet, `translateY(${sheet.offsetHeight + 20}px)`, calm() ? 0 : 1, S.quiet).onfinish = () => sheet.hidden = true
    back?.focus()
  }
  $('.shut').onclick = $('.veil').onclick = hideSheet
  grip.addEventListener('pointerdown', e => { if (!e.target.closest('button')) { pull = { y: e.clientY, t: e.timeStamp, d: 0 }; grip.setPointerCapture(e.pointerId) } })
  grip.addEventListener('pointermove', e => { if (!pull) return; const d = e.clientY - pull.y; pull.v = (d - pull.d) / Math.max(e.timeStamp - pull.t, 1); pull.t = e.timeStamp; pull.d = d; sheet.getAnimations().forEach(a => a.cancel()); sheet.style.transform = `translateY(${d < 0 ? stretch(d) : d}px)` })
  grip.onpointerup = grip.onpointercancel = () => { const p = pull; pull = null; if (p) p.v > .5 || p.d > sheet.offsetHeight / 3 ? hideSheet() : move(sheet, 'translateY(0px)', 1, S.rubber) }
  $('.bell').onclick = () => { showSheet('Kept for you', bell.length ? bell.map(n => [n.title, n.line]) : [['Nothing waits', 'News you put away stands here.']]); bell.length = 0; place() }
  addEventListener('keydown', e => {
    typed = e.target.matches('input') ? Date.now() : typed
    if (e.key !== 'Escape' || dialog.open) return
    if (!sheet.hidden) hideSheet(); else if (open) shut(); else if (isle.matches(':focus-within') && front.kind !== 'danger') away(front)
  })

  /* ---------- Questions in the middle ---------- */
  const close = () => { const out = move(dialog, 'scale(.96)', 0, { ms: 120, easing: 'ease-in' }); return new Promise(ok => out.onfinish = () => { dialog.close(); ok() }) }
  function ask({ title, text, yes, no, grave }, then) {
    $('h2', dialog).textContent = title; $('p', dialog).textContent = text; $('.no', dialog).textContent = no
    $('.yes', dialog).className = `yes go ${grave ? 'red' : ''}`; $('.yes span', dialog).textContent = yes
    dialog.showModal(); $('.no', dialog).focus()
    Object.assign(dialog.style, { transform: grave ? 'translateY(8px)' : 'scale(.85)', opacity: 0 }); move(dialog, 'none', 1, grave ? S.quiet : S.bounce) // no bounce where something is lost
    $('.yes', dialog).onclick = () => close().then(then)
  }
  $('.no', dialog).onclick = close; dialog.addEventListener('cancel', e => { e.preventDefault(); close() })

  place()
  return { $, root, notice, tell, ask, done, say, shake, buzz, calm, play, move, showSheet, S, less }
}

// Everything that was ordered or asked on this phone, and after signing in also on every other phone. As a list, or as a month.
import { html, icon, pic } from '../shared/html.js'
import { get } from '../shared/net.js'
import { folder, sign, weekday } from '../shared/pieces.js'
import { addDays, day, month, today, when } from '../shared/words.js'
import { whoAmI } from './account.js'
import { calendarFile, comingOf, isLive, rowOfOrder, rowOfPrice, saysOf } from './kept.js'
import { row } from './order-parts.js'
import { nothing, shopHead } from './parts.js'
import { keepLink, linksHere } from './store.js'

const AT_ONCE = 12                                           // so many pages are asked again for what is new
const TITLE = html`<h1>Your orders</h1>`
const long = d => day(d, { near: false }), first = d => `${d.slice(0, 7)}-01`
async function load() {
  const who = await whoAmI(), mine = who ? await get('/api/my-orders') : [], all = new Map(linksHere().map(x => [x.link, x]))
  for (const o of mine) all.set(o.link, { ...all.get(o.link), link: o.link, shop: { name: o.shop, handle: o.handle }, title: o.title,
    due: o.due, state: o.state, handover: all.get(o.link)?.handover ?? 'courier' })
  await Promise.all([...all.values()].filter(isLive).slice(0, AT_ONCE).map(async x => {
    try {
      const now = await get(`/api${x.link}`), fresh = x.link.startsWith('/q/') ? rowOfPrice(x.link, now) : rowOfOrder(x.link, now)
      all.set(x.link, fresh)
      if (!who) keepLink(fresh)                              // after signing in the list comes from the server
    } catch { /* then the row says what it said last */ }
  }))
  return { me: who, rows: [...all.values()].filter(x => !(x.price && x.state === 'accepted')) }
}

const line = x => { const [kind, icon_, words] = saysOf(x); return row(kind, icon_, x.title, `${x.shop.name} · ${words}`, x.link) }
const group = (title, rows) => rows.length > 0 && html`<section class="card list"><h2>${title}</h2>${rows.map(line)}</section>`
const looks = now => html`<nav class="switcher looks" aria-label="How to look at it">${[['', 'List', 'list-bullets'], ['calendar', 'Calendar', 'calendar-blank-fill']].map(([key, words, icon_]) => html`<a href="/orders${key && `?view=${key}`}" ${key === now ? html`aria-current="true"` : ''}>${key === now && icon(icon_)}${words}</a>`)}</nav>`
const find = me => html`<section class="card list">${!me && row('tap', 'user-circle-fill', 'See your orders on any phone', 'Sign in once with a code. You can also buy without it.', '/account')}${row('tap', 'link-simple', 'Find my order', '', '/orders/find')}</section>`

function list({ me, rows }) {
  const byDay = (a, b) => String(a.endsAt ?? a.due).localeCompare(String(b.endsAt ?? b.due)), live = rows.filter(isLive).sort(byDay), next = live.find(x => !x.price && x.state !== 'pending_payment')
  const earlier = rows.filter(x => !isLive(x)).sort((a, b) => byDay(b, a))
  return html`<div class="two"><div>${TITLE}${looks('')}${next && html`<a class="plain-line" href="${next.link}">${folder({ kind: 'info', picture: 'gift', tab: 'Next' }, html`<h2>${when(next)}</h2><p>${next.title}, ${next.shop.name}. ${{ confirmed: 'Booked', in_progress: 'Being made', ready: 'Ready' }[next.state]}.</p>`)}</a>`}
    ${group('Now', live.filter(x => x !== next))}${group('Earlier', earlier)}</div><aside>${find(me)}</aside></div>`
}
function calendar({ rows }, ui) {
  const coming = comingOf(rows), chosen = ui.day ?? coming.find(e => e.pink)?.day, start = first(ui.month ?? chosen ?? today()), on = d => coming.filter(e => e.day === d)
  const begin = addDays(start, -weekday(start)), last = addDays(first(addDays(start, 32)), -1), many = Math.ceil((weekday(start) + Number(last.slice(8))) / 7) * 7, shown = ui.day ? on(ui.day) : coming
  const arrow = (to, words, icon_, off) => html`<button type="button" class="bare" data-do="month" data-to="${to}" aria-label="${words}" ${off ? html`disabled` : ''}>${icon(icon_)}</button>`
  return html`<div class="two"><div>${TITLE}${looks('calendar')}<section class="card"><div class="row month-head"><h2 class="grow" aria-live="polite">${month(start)}</h2>
        ${arrow(first(addDays(start, -1)), 'Month before', 'caret-left', start <= first(today()))}${arrow(first(addDays(start, 32)), 'Next month', 'caret-right')}</div>
      <div class="dates">${['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map(d => html`<small aria-hidden="true">${d}</small>`)}${Array.from({ length: many }, (_, i) => addDays(begin, i)).map(d => {
        const there = on(d), n = Number(d.slice(8))
        if (!there.length) return html`<span class="${first(d) === start ? '' : 'out'}">${n}</span>`
        return html`<button type="button" data-do="day" data-day="${d}" aria-pressed="${String(d === chosen)}" aria-label="${long(d)}: ${there.map(e => e.words).join(', ')}"><b>${n}</b><i class="${there.some(e => !e.pink) ? 'needs' : 'buyer'}"></i></button>` })}</div>
      <p class="tiny soft legend"><i class="buyer"></i>Collect<i class="needs"></i>Needs you</p></section></div>
    <aside>${coming.length ? html`<section class="card list"><h2>${ui.day ? long(ui.day) : 'Coming'}</h2>${shown.map(e => html`<a class="line" href="${e.link}">${sign(e.pink ? 'buyer' : 'needs', e.icon)}<span class="grow"><b>${e.title}</b><small>${e.words}</small></span>${icon('caret-right')}</a>`)}</section>
      ${ui.day && html`<button type="button" class="plain middle" data-do="all">Show all days</button>`}<button type="button" class="quiet" data-do="file">Add to my own calendar</button>`
      : html`<section class="card"><h2>Coming</h2><p class="soft">Nothing in the next weeks.</p></section>`}</aside></div>`
}

export default {
  title: 'Your orders', load,
  view: c => html`<div class="page bars">${shopHead()}${!c.data.rows.length ? html`${TITLE}${nothing(pic('receipt'), 'What you order or ask for shows here by itself.', { button: html`<a class="quiet" href="/orders/find">Find my order</a>` })}`
    : c.query.get('view') === 'calendar' ? calendar(c.data, c.ui) : list(c.data)}</div>`,
  do: {
    month: c => { c.ui.month = c.set.to }, all: c => { c.ui.day = undefined },
    day: c => { c.ui.day = c.ui.day === c.set.day ? undefined : c.set.day; c.ui.month = first(c.set.day) },
    file(c) {
      const url = URL.createObjectURL(new Blob([calendarFile(comingOf(c.data.rows))], { type: 'text/calendar' }))
      Object.assign(document.createElement('a'), { href: url, download: 'my-orders.ics' }).click()
      setTimeout(() => URL.revokeObjectURL(url), 10_000)
    },
  },
}

// How the calendar looks: one day with its hours, seven days beside each other, a month, and what lies on them.
import { html, icon } from '../shared/html.js'
import { pill, weekday } from '../shared/pieces.js'
import { addDays, clockHour, count, day, hourKey, month, rupees, today } from '../shared/words.js'

const NAMES = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'], number = d => String(+d.slice(8))
export const weekOf = d => addDays(d, -weekday(d))
/** "Thu 7 January" and "4 to 10 January". */
export const longDay = d => `${NAMES[weekday(d)]} ${number(d)} ${month(d).split(' ')[0]}`
export const longWeek = d => {
  const a = weekOf(d), b = addDays(a, 6), [am, bm] = [a, b].map(x => month(x).split(' ')[0])
  return `${number(a)}${am === bm ? '' : ` ${am}`} to ${number(b)} ${bm}`
}
/** What the shop makes: a cake or a gift. */
export const madeIcon = shop => shop?.food ? 'cake-fill' : 'gift-fill'
export const outIcon = o => o.handover === 'courier' ? 'package-fill' : 'bag-fill'
export const full = d => d.closed || !d.holds ? 'Closed' : `${d.used} of ${d.holds}`

/** The four ways to look at the same orders. */
export const views = (shop, now, on) => html`<nav class="switcher looks" aria-label="How to look at it">${[['list', 'List', 'list-bullets', `/${shop}/orders`],
  ['day', 'Day', 'sun-fill'], ['week', 'Week', 'columns-fill'], ['month', 'Month', 'calendar-dots-fill']].map(([key, words, sign, to = `/${shop}/days?view=${key}${on ? `&day=${on}` : ''}`]) => html`
  <a href="${to}" ${key === now ? html`aria-current="true"` : ''}>${key === now && icon(sign)}${words}</a>`)}</nav>`

const meter = (d, wide) => html`<progress class="meter ${wide ?? ''} ${d.used >= d.holds ? 'full' : ''}" value="${d.used}" max="${d.holds || 1}" aria-hidden="true"></progress>`
export { meter }
/** Seven days to tap. Work can be dropped on one of them. */
export const strip = (days, on) => html`<div class="week-strip card" role="group" aria-label="The week">${days.map(d => html`<button type="button" class="date" data-do="day" data-day="${d.day}" data-drop="${d.day}"
  aria-pressed="${String(d.day === on)}" aria-label="${day(d.day, { near: false })}, ${full(d)}${d.day === today() ? ', today' : ''}"><small>${NAMES[weekday(d.day)]}</small>
  <b class="${d.day < today() || !d.holds ? 'soft' : ''}">${number(d.day)}</b>${meter(d)}</button>`)}</div>`

/** One thing in the calendar. Yellow is made, pink goes out, grey is your own, blue waits for an answer. */
const entry = (kind, sign, title, under, to, more = {}) => html`<a class="entry ${kind} ${more.place ?? ''} ${more.open ? 'open' : ''}" href="${to}" ${more.drag ? html`draggable="true" data-work="${more.drag}"` : ''}
  data-key="${more.key}">${sign}<span class="grow"><b class="clip">${more.done && '✓ '}${title}</b>${under && html`<small class="clip">${under}</small>`}</span>${more.end}</a>`
const at = c => `/${c.params.shop}`
/** Work with its tick. The picture in front is the tick: tap it when the step is done. */
export function makeLine(c, w, { small = false, open } = {}) {
  const title = w.item + (w.name && !small && w.name !== 'Make it' ? `, ${w.name.toLowerCase()}` : ''), late = w.day < today() && !w.done
  const more = { key: w.id, drag: !w.done && w.id, open: open === w.order, done: small && w.done, end: !small && (late ? pill('stop', 'Late') : w.fixed && !w.done && icon('push-pin-fill')) }
  if (small) return entry(`make small ${w.done ? 'done' : ''}`, '', w.item, w.buyer, `${at(c)}/orders/${w.order}`, more)
  const box = html`<label class="done-box"><input type="checkbox" data-redraw data-change="${w.done ? 'undone' : 'made'}" data-id="${w.id}" ${w.done ? html`checked` : ''}
    aria-label="${w.name}, ${w.item}, is done">${icon(madeIcon(c.data.shop))}</label>`
  return html`<div class="ticked" data-key="${w.id}">${box}${entry(`make ${w.done ? 'done' : ''}`, '', title, `${w.buyer} · for ${within(day(w.due))}`, `${at(c)}/orders/${w.order}`, more)}</div>`
}
const within = words => words.replace(/^To(?=day|morrow)/, 'to')
const outLine = (c, o, place, small, open) => entry(`out ${small ? 'small' : ''}`, small ? '' : icon(outIcon(o)), o.item,
  small ? o.buyer : `${o.buyer}${o.handover === 'courier' ? ' · courier' : ''}${o.state === 'pending_payment' ? ' · payment not checked' : o.leftPaise > 0 ? ` · ${rupees(o.leftPaise)} to come` : ''}`,
  `${at(c)}/orders/${o.id}`, { key: o.id, place, open: open === o.id })
const taskAt = (c, t) => `${at(c)}/tasks/${t.id}${t.day ? `?day=${t.day}` : ''}`
const ownLine = (c, t, { place, small, open } = {}) => {
  const line = entry(`own ${small ? 'small' : ''} ${t.hides ? 'off' : ''} ${t.done ? 'done' : ''}`, t.hides && !small ? icon('prohibit-fill') : '', t.title,
    small ? '' : t.hides ? 'Buyers do not see these hours' : [t.time && !place ? clockHour(t.time) : '', t.buyer && `for ${t.buyer}`].filter(Boolean).join(', '), taskAt(c, t), { key: `${t.id}-${t.day}`, place: small || t.hides ? place : '', open: open === t.id, done: small && t.done })
  return small || t.hides ? line : html`<div class="ticked ${place ?? ''}" data-key="${t.id}-${t.day}"><label class="done-box own"><input type="checkbox" data-redraw data-change="task" data-id="${t.id}" data-day="${t.day}"
    ${t.done ? html`checked` : ''} aria-label="${t.title}, is done"></label>${line}</div>`
}
/** An own task in a list: a tick, its words, and the way to its page. */
export const taskLine = (t, shop) => html`<li class="line" data-key="${t.id}-${t.day}"><label class="tick"><input type="checkbox" data-redraw data-change="task" data-id="${t.id}" data-day="${t.day}" ${t.done ? html`checked` : ''}
  aria-label="${t.title}, is done"></label><a class="grow plain-line" href="/${shop}/tasks/${t.id}${t.day ? `?day=${t.day}` : ''}"><b>${t.title}</b><small>${[t.day && t.day !== today() && day(t.day), t.time && clockHour(t.time),
  t.repeats && { day: 'every day', week: 'every week', month: 'every month' }[t.repeats]].filter(Boolean).join(', ')}</small></a>${t.day && t.day < today() && !t.done && pill('needs', day(t.day))}${t.over && !t.done && pill('needs', 'Still needed?')}</li>`

const minutes = h => h.slice(0, 2) * 60 + +h.slice(3), quarter = m => Math.round(m / 15)
/** Everything that has an hour, with the place it takes. Things at the same time stand beside each other. */
function timed(d, tasks) {
  const out = [...d.due.filter(o => o.handover !== 'courier').map(o => ({ o, from: minutes(hourKey(o.due)), to: o.until ? minutes(hourKey(o.until)) : 0 })),
    ...tasks.filter(t => t.day === d.day && t.time).map(t => ({ t, from: minutes(t.time), to: minutes(t.time) + (t.minutes ?? 45) }))]
      .map(x => ({ ...x, to: Math.min(1440, Math.max(x.to, x.from + 45)) })).sort((a, b) => a.from - b.from || a.to - b.to)
  let group = [], end = 0
  const close = () => { for (const x of group) x.lanes = Math.min(3, Math.max(...group.map(y => y.lane)) + 1); group = [] }
  for (const x of out) {
    if (x.from >= end) { close(); end = 0 }
    const taken = group.filter(y => y.to > x.from).map(y => y.lane)
    x.lane = [0, 1, 2].find(n => !taken.includes(n)) ?? 2     // shortcut: a fourth thing at the same hour lies over the third, when a shop hands over four at once
    group.push(x); end = Math.max(end, x.to)
  }
  close()
  return out
}
const clash = list => list.find((x, i) => list.some((y, j) => j > i && y.from < x.to && x.from < y.to && (x.t?.hides || y.t?.hides)))
export const twoAtOnce = (d, tasks) => clash(timed(d, tasks))
/** From the first to the last hour that matters on these days. */
function span(shop, days, tasks) {
  const all = days.flatMap(d => timed(d, tasks)), opens = days.map(d => d.opens ?? shop.otherHours?.[new Date(d.day).getUTCDay()]?.[0] ?? shop.opens),
    closes = days.map(d => d.closes ?? shop.otherHours?.[new Date(d.day).getUTCDay()]?.[1] ?? shop.closes)
  return [Math.floor(Math.min(...opens.map(minutes), ...all.map(x => x.from)) / 60), Math.ceil(Math.max(...closes.map(minutes), ...all.map(x => x.to)) / 60)]
}
const place = (x, from) => `r-${quarter(x.from - from * 60)} s-${Math.max(3, quarter(x.to - x.from))} l-${x.lane}-${x.lanes}`
const clockNow = () => minutes(hourKey(new Date()))
const hourLines = (from, to) => Array.from({ length: to - from + 1 }, (_, i) => html`<span class="hour r-${i * 4}">${clockHour(`${String((from + i) % 24).padStart(2, '0')}:00`)}</span>`)
const nowLine = (d, from, to) => d.day === today() && clockNow() >= from * 60 && clockNow() <= to * 60 && html`<i class="now r-${quarter(clockNow() - from * 60)}"></i>`

/** The hours of one day. */
export function dayHours(c, d, tasks, open) {
  const [from, to] = span(c.data.shop, [d], tasks)
  return html`<div class="hours" aria-label="Through the day">${hourLines(from, to)}${timed(d, tasks).map(x => x.o ? outLine(c, x.o, place(x, from), false, open) : ownLine(c, x.t, { place: place(x, from), open }))}${nowLine(d, from, to)}</div>`
}
/** What has no hour: a parcel to send, a price somebody waits for, a question without an answer, the rest of the own list. */
export function beforeTonight(c, d, tasks) {
  const now = today(), mine = tasks.filter(t => d.day === t.day ? !t.time : d.day === now && (!t.day || t.day < now)), parcels = d.due.filter(o => o.handover === 'courier')
  if (!mine.length && !parcels.length && !d.asks.length) return ''
  return html`<section class="card tonight"><h2>${d.day === now ? 'Before tonight' : 'Also on this day'}</h2>${parcels.map(o => outLine(c, o))}
    ${d.asks.map(a => a.kind === 'price' ? entry('ask-price', icon('tag-fill'), `Send ${a.buyer} a price`, `For ${within(day(a.day))}`, `${at(c)}/prices/${a.id}`, { key: a.id })
      : entry('waits', icon('clock-fill'), `${a.buyer} has not answered`, `${day(a.day)} instead?`, `${at(c)}/orders/${a.order}`, { key: a.id }))}${mine.map(t => ownLine(c, t))}</section>`
}
/** To make on this day, with how full it is. */
export const toMake = (c, d, more) => html`<section class="card to-make"><div class="row ends"><h2>To make</h2><span class="small soft">${d.used} of ${d.holds}</span></div>${d.work.map(w => makeLine(c, w, more))}
  <a class="plain small" href="${at(c)}/kitchen?day=${d.day}">${icon('printer')}List for the kitchen</a></section>`

/** Seven days beside each other, for a tablet and a laptop. */
export function weekGrid(c, plan, { open } = {}) {
  const { days, tasks } = plan, [from, to] = span(c.data.shop, days, tasks)
  return html`<div class="week-grid" role="group" aria-label="The week"><div></div>${days.map(d => html`<button type="button" class="week-day" data-do="open" data-day="${d.day}" data-drop="${d.day}" ${d.day === today() ? html`aria-current="date"` : ''}>
      <span>${NAMES[weekday(d.day)]} ${number(d.day)}</span><small>${full(d)}</small></button>`)}
    <small class="soft">To make</small>${days.map(d => html`<div class="all-day" data-drop="${d.day}">${d.work.map(w => makeLine(c, w, { small: true, open }))}${d.due.filter(o => o.handover === 'courier').map(o => outLine(c, o, '', true, open))}
      ${tasks.filter(t => t.day === d.day && !t.time).map(t => ownLine(c, t, { small: true, open }))}</div>`)}
    <div class="hours names">${hourLines(from, to)}</div>${days.map(d => html`<div class="hours slim h-${to - from} ${d.holds && !d.closed ? '' : 'shut'}" data-drop="${d.day}">${!d.holds || d.closed ? html`<small>Closed</small>` : ''}${timed(d, tasks).map(x => x.o
      ? outLine(c, x.o, place(x, from), true, open) : ownLine(c, x.t, { place: place(x, from), small: true, open }))}${nowLine(d, from, to)}</div>`)}</div>`
}
const goes = d => { const parcels = d.due.filter(o => o.handover === 'courier').length, hand = d.due.length - parcels; return [hand && `${hand} to hand over`, parcels && `${parcels} to send`].filter(Boolean).join(', ') || 'Nothing goes out' }
/** The same seven days as a list, for a phone. */
export const weekList = c => html`<ul class="card week-list">${c.data.plan.days.map(d => html`<li><button type="button" class="line" data-do="open" data-day="${d.day}"><span class="date ${d.day === today() ? 'now' : ''}"><small>${NAMES[weekday(d.day)]}</small>
  <b>${number(d.day)}</b></span>${d.holds && !d.closed ? html`<span class="grow"><b>${d.used ? full(d) : 'Free'}</b>${meter(d, 'short')}<small>${goes(d)}</small></span>`
  : html`<span class="grow"><b>Closed</b><small>${d.due.length ? goes(d) : d.weekly ? 'Every week' : 'You closed this day'}</small></span>`}${icon('caret-right')}</button></li>`)}</ul>`

/** The days a month page shows: whole weeks. */
export const monthDays = shown => { const first = `${shown.slice(0, 8)}01`, from = weekOf(first), last = addDays(`${addDays(first, 32).slice(0, 8)}01`, -1); return { from, days: weekday(first) + Number(last.slice(8)) + 6 - weekday(last) } }
/** A month. Dots on a phone, words on a wider screen. */
export function monthGrid(c, { days }, on) {
  const inside = on.slice(0, 7)
  return html`<div class="month-grid">${NAMES.map(n => html`<small aria-hidden="true">${n}</small>`)}${days.map(d => {
    const words = [d.used > 0 && full(d), d.due > 0 && `${d.due} to hand over`, d.tasks > 0 && count(d.tasks, 'own task')].filter(Boolean), event = c.data.plan.events.find(e => e.day === d.day)
    return html`<button type="button" class="${d.day.slice(0, 7) === inside ? '' : 'out'} ${words.length ? 'has' : ''}" data-do="pick" data-day="${d.day}" data-drop="${d.day}" aria-pressed="${String(d.day === on)}"
      aria-label="${day(d.day, { near: false })}${words.length ? `, ${words.join(', ')}` : ''}"><b>${number(d.day)}</b><span class="dots">${d.used > 0 && html`<i class="${d.used >= d.holds ? 'full' : 'make'}"></i>`}${d.due > 0 && html`<i class="out"></i>`}
      ${d.tasks > 0 && html`<i></i>`}</span><span class="words">${words.slice(0, 2).map(w => html`<small>${w}</small>`)}${event && html`<small>${event.name}</small>`}</span></button>`
  })}</div><p class="legend small soft"><span><i class="make"></i>To make</span><span><i class="out"></i>Goes out</span><span><i class="full"></i>Full day</span></p>`
}
/** One day in short, under the month. */
export const shortDay = (c, d) => html`<section class="card tonight small-only"><h2>${day(d.day, { near: false })}</h2>${d.work.map(w => makeLine(c, w))}${d.due.map(o => outLine(c, o))}${c.data.day.tasks.filter(t => t.day === d.day).map(t => ownLine(c, t))}
  ${!d.work.length && !d.due.length && html`<p class="soft">Nothing on this day.</p>`}<a class="quiet" href="${at(c)}/days?day=${d.day}">Open this day</a></section>`

/** An order or a task that is open: on a phone it is the page, on a tablet the day stands beside it, on a laptop the week. */
export const beside = (c, on, open, panel) => {
  const { plan } = c.data, d = plan?.days.find(x => x.day === on)
  return html`<div class="page full beside">${d && html`<div class="large-only stack tight"><div class="row ends"><div><p class="h1 tablet-only">${longDay(on)}</p><p class="h1 laptop-only">${longWeek(on)}</p></div><span class="row head">${c.data.shop.role === 'owner' && html`<button type="button" class="round" data-do="daySheet" aria-label="Change ${longDay(on)}">${icon('sliders-horizontal')}</button>`}
      <button type="button" class="round blue" data-do="add" aria-label="Add">${icon('plus')}</button></span></div>${views(c.params.shop, innerWidth < 1024 ? 'day' : 'week', on)}</div>`}
    <div class="with-panel">${d && html`<div class="large-only"><div class="tablet-only stack">${strip(plan.days, on)}${d.work.map(w => makeLine(c, w, { open }))}${d.due.map(o => outLine(c, o, '', false, open))}${plan.tasks.filter(t => t.day === on).map(t => ownLine(c, t, { open }))}</div>
    <div class="laptop-only">${weekGrid(c, plan, { open })}</div></div>`}<section class="panel">${panel}</section></div></div>`
}

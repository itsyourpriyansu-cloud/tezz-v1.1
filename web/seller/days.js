// The calendar: one day, seven days or a month. How full each day is, what is made on it, who comes, and the own list.
import { html, icon, pic } from '../shared/html.js'
import { tell } from '../shared/app.js'
import { get, post } from '../shared/net.js'
import { bones, note } from '../shared/pieces.js'
import { addDays, day, month, onDay, today } from '../shared/words.js'
import { beforeTonight, dayHours, longDay, longWeek, monthDays, monthGrid, shortDay, strip, toMake, twoAtOnce, views, weekGrid, weekList, weekOf } from './calendar.js'
import { addSheet, busySheet, daySheet, moveSheet, tickTask } from './days-do.js'
import { api, shopOf } from './shop.js'
import { tick } from './today.js'

const chosen = c => { const d = c.query.get('day'); return /^\d{4}-\d\d-\d\d$/.test(d ?? '') ? d : today() }
const looks = c => ['week', 'month'].includes(c.query.get('view')) ? c.query.get('view') : 'day'
/** The week around a day. Also used by the page of an order, which shows it at its side. */
export const weekPlan = (c, on) => get(`${api(c)}/plan?from=${weekOf(on)}&days=7`)
async function ask(c) {
  if (looks(c) !== 'month') return { plan: await weekPlan(c, c.ui.day) }
  const s = monthDays(c.ui.day), [plan, one] = await Promise.all([get(`${api(c)}/plan/month?from=${s.from}&days=${s.days}`), get(`${api(c)}/plan?from=${c.ui.day}&days=1`)])
  return { plan, day: one }
}
const first = d => `${d.slice(0, 8)}01`
const jump = (c, n) => ({ day: addDays(c.ui.day, n * 7), week: addDays(c.ui.day, n * 7), month: n < 0 ? first(addDays(first(c.ui.day), -1)) : first(addDays(first(c.ui.day), 32)) })[looks(c)]
/** The address follows the day, so "back" and "share" work. */
async function show(c, to) { c.ui.day = to; history.replaceState(history.state, '', `${location.pathname}?view=${looks(c)}&day=${to}`); await c.reload() }

function oneDay(c, d) {
  const { plan, shop } = c.data, { tasks } = plan, clash = twoAtOnce(d, tasks), mine = tasks.some(t => t.day === d.day || (d.day === plan.today && (!t.day || t.day < d.day)))
  const empty = !d.work.length && !d.due.length && !mine && !d.asks.length, late = d.work.filter(w => w.day < plan.today && !w.done).length, owner = shop.role === 'owner'
  const many = d.used > d.holds && d.used > 0
  return html`<div class="two day-view"><div class="stack">${strip(plan.days, d.day)}
      ${many && html`<div class="stack tight first">${note('needs', html`<b>Too much for one day</b><br>${late ? `Left from before: ${late}. ` : ''}${day(d.day)} has ${d.used} of ${d.holds}.`)}<button type="button" class="quiet" data-do="room">Make room</button></div>`}
      ${clash && html`<div class="first">${note('needs', html`<b>Two things at once</b><br>Something is promised while you are not free. Nothing was cancelled.`)}</div>`}
      ${!owner && html`<div class="first">${note('tap', `You help at ${shop.name}. Money and "Close a day" are only for the owner.`, 'user-circle-fill')}</div>`}
      ${empty ? html`<section class="card empty">${pic('calendar')}<p>Nothing ${onDay(d.day)}.</p><p class="small soft">${d.holds && !d.closed ? `It has room for ${d.holds}.` : 'The shop is closed.'}</p>
        <button type="button" class="quiet" data-do="add">Add something</button></section>` : dayHours(c, d, tasks)}</div>
    <div class="stack">${d.work.length > 0 && toMake(c, d)}${!empty && beforeTonight(c, d, tasks)}</div></div>`
}
const aWeek = c => html`<section class="card cal large-only">${weekGrid(c, c.data.plan)}</section><div class="small-only">${weekList(c)}</div>`
const aMonth = c => html`<section class="cal">${monthGrid(c, c.data.plan, c.ui.day)}</section>${c.data.day && shortDay(c, c.data.day.days[0])}
  ${c.data.shop.role === 'owner' && html`<section class="card"><div class="row ends"><div class="grow"><h3>Before a festival</h3><p class="small soft">${c.data.plan.events.length ? `Soon: ${c.data.plan.events.map(e => `${e.name}, ${day(e.day)}`).join('. ')}. ` : ''}Say how much fits, and how early people must order.</p></div>
    <button type="button" class="quiet" data-do="busy">Set these days</button></div></section>`}`

export default {
  title: 'Calendar',
  ui: c => ({ day: chosen(c) }),
  async load(c) { const [shop, more] = await Promise.all([shopOf(c), ask(c)]); return { shop, ...more } },
  wait: () => html`<div class="page full">${bones(24, 48, 60, 300)}</div>`,
  view(c) {
    const { plan, shop } = c.data, look = looks(c), d = plan.days.find(x => x.day === c.ui.day) ?? plan.days[0], words = { day: longDay, week: longWeek, month }[look](c.ui.day)
    return html`<div class="page full has-foot" data-swipe><div class="stack tight"><header class="head"><div class="when"><h1><button type="button" data-do="when" aria-label="${words}, choose another day">${words}</button></h1>
      <input class="unseen" type="date" tabindex="-1" aria-hidden="true" value="${c.ui.day}" data-change="jump"></div>
      <button type="button" class="round large-only" data-do="jump" data-n="-1" aria-label="Before">${icon('caret-left')}</button>
        <button type="button" class="round large-only" data-do="jump" data-n="1" aria-label="After">${icon('caret-right')}</button>
      ${shop.role === 'owner' && html`<button type="button" class="round" data-do="daySheet" aria-label="Change ${day(c.ui.day)}">${icon('sliders-horizontal')}</button>`}
      <button type="button" class="round blue" data-do="add" aria-label="Add something">${icon('plus')}</button></header>${views(c.params.shop, look, c.ui.day)}</div>
      ${plan.undo && html`<div class="note tap">${icon('arrow-u-up-left')}<p class="grow">${plan.undo.by ?? 'Somebody'} moved work today.</p><button type="button" class="plain" data-do="undo">Undo</button></div>`}
      ${look === 'month' ? aMonth(c) : look === 'week' ? aWeek(c) : oneDay(c, d)}</div>`
  },
  do: {
    day: c => show(c, c.set.day), jump: c => show(c, c.el.value || jump(c, Number(c.set.n))),
    when: c => c.el.closest('.when').querySelector('input').showPicker(),
    open: c => c.go(`/${c.params.shop}/days?day=${c.set.day}`),
    pick: c => innerWidth < 600 ? show(c, c.set.day) : c.go(`/${c.params.shop}/days?day=${c.set.day}`),
    swipe: c => show(c, jump(c, Number(c.set.n))),
    made: tick, undone: async c => { await post(`${api(c)}/plan/${c.set.id}/done`, { done: false }); await c.reload() },
    drop: c => moveSheet(c, c.data.plan.days.flatMap(d => d.work ?? []).find(w => w.id === c.set.work), c.set.day),
    /** The last thing that may go to another day, so the promised ones of today stay. */
    room: c => { const d = c.data.plan.days.find(x => x.day === c.ui.day), w = d.work.filter(x => !x.done && !x.fixed && x.last > c.ui.day).at(-1); return w ? moveSheet(c, w, undefined,
      true) : daySheet(c) },
    daySheet, busy: busySheet, add: c => addSheet(c, { day: c.ui.day }),
    undo: async c => { await post(`${api(c)}/plan/undo`); await c.reload(); tell('Everything is back where it was') },
    task: tickTask,
  },
}

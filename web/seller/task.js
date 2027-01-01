// One own task, opened: when, how often, for which order, and "Done".
import { html, icon, pic } from '../shared/html.js'
import { openSheet, tell } from '../shared/app.js'
import { del, post } from '../shared/net.js'
import { bones, note, sign, top } from '../shared/pieces.js'
import { clockHour, count, day, hours, today } from '../shared/words.js'
import { beside, madeIcon } from './calendar.js'
import { weekPlan } from './days.js'
import { addSheet, daySheet, moveSheet, tickTask } from './days-do.js'
import { api, shopOf } from './shop.js'
import { tick } from './today.js'

const AGAIN = { day: 'Every day', week: 'Every week', month: 'Every month' }
const before = n => n === null || n === undefined ? 'No' : n === 0 ? 'At that time' : n >= 360 && n !== 1440 && n !== 2880 ? 'The evening before' : n % 1440 === 0 ? `${count(n / 1440, 'day')} before` : n % 60 === 0 ? `${count(n / 60, 'hour')} before` : `${n} minutes before`
const end = t => { const m = t.time.slice(0, 2) * 60 + +t.time.slice(3) + t.minutes, at = n => new Date(Date.parse('2030-01-01T00:00:00+05:30') + n * 60_000); return hours(at(m - t.minutes), at(m)) }
const onOf = c => /^\d{4}-\d\d-\d\d$/.test(c.query.get('day') ?? '') ? c.query.get('day') : today()
const say = (c, done) => post(`${api(c)}/tasks/${c.params.id}/done`, { done, ...c.data.t.day ? { day: c.data.t.day } : {} })

export default {
  title: c => c.data?.t?.title ?? 'My own task',
  async load(c) {
    const on = onOf(c), [shop, plan] = await Promise.all([shopOf(c), weekPlan(c, on)]), same = plan.tasks.filter(t => t.id === c.params.id)
    return { shop, plan, on, t: same.find(t => t.day === on) ?? same[0] }
  },
  wait: () => html`<div class="page">${bones(24, 48, 120, 60)}</div>`,
  view(c) {
    const { t, shop } = c.data, back = `/${c.params.shop}/days?day=${c.data.on}`
    if (!t) return html`<div class="page">${top('Calendar', { back, from: 'Calendar' })}<section class="card empty">${pic('day-done')}<h2>It is not on your list any more</h2><a class="quiet" href="${back}">Open the calendar</a></section></div>`
    return beside(c, c.data.on, t.id, html`${top('Calendar', { back, from: 'Close', right: html`<button type="button" class="round" data-do="more" aria-label="More">${icon('dots-three')}</button>` })}
      <div class="what"><p class="small soft row">${icon(t.hides ? 'prohibit-fill' : t.done ? 'check-circle-fill' : 'check-circle')}${t.hides ? 'You are not free' : 'My own task'}</p>
        <h2 class="h1">${t.title}</h2></div>
      ${t.over && html`<div class="stack tight">${note('needs', `The order of ${t.buyer} was cancelled. Do you still need this?`)}<div class="both"><button type="button" class="quiet" data-do="off">No, take it off</button><button type="button" class="quiet" data-do="keep">Yes, keep it</button></div></div>`}
      <dl class="card facts"><div class="strong"><dt>Day</dt><dd>${t.day ? day(t.day, { near: false }) : 'Any day'}</dd></div><div>
        <dt>Hour</dt><dd>${t.time ? t.minutes ? end(t) : clockHour(t.time) : 'Whole day'}</dd></div><div><dt>Again</dt><dd>${AGAIN[t.repeats] ?? 'Never'}</dd></div>
        <div><dt>Remind me</dt><dd>${before(t.remindBefore)}</dd></div></dl>
      ${t.order && html`<div class="card list"><a class="line" href="/${c.params.shop}/orders/${t.order}">${sign('needs', madeIcon(shop))}<span class="grow"><b>The order of ${t.buyer}</b><small>If that order moves, this moves too</small></span>${icon('caret-right')}</a></div>`}
      ${t.note && html`<section class="card tight"><p class="small soft">Note, only for you</p><p class="lines">${t.note}</p></section>`}
      <div class="foot still"><button type="button" class="go" data-do="done" ${t.done ? html`disabled` : ''}><span><b>Done</b></span></button><button type="button" class="quiet" data-do="change">Change</button></div>`)
  },
  do: {
    done: async c => { const { t } = c.data; await say(c, true); await c.reload(); c.data.t ??= { ...t, done: true }; tell(`${t.title} is done.`, async () => { await say(c, false); await c.reload() }) },
    daySheet: c => { c.ui.day = c.data.on; return daySheet(c) },
    change: c => addSheet(c, c.data.t), add: c => addSheet(c, { day: c.data.on }),
    more: c => openSheet({ title: c.data.t.title, view: () => html`${c.data.t.repeats && html`<button type="button" class="quiet" data-do="leave">Leave out ${day(c.data.t.day)}</button>`}<button type="button" class="quiet stop" data-do="off">Take it off the list</button>` }),
    leave: async c => { const { t } = c.data; await del(`${api(c)}/tasks/${t.id}?day=${t.day}`); tell('Left out on this day'); await c.go(`/${c.params.shop}/days?day=${t.day}`) },
    off: async c => { const { t, on } = c.data; await del(`${api(c)}/tasks/${t.id}`); tell('Taken off the list'); await c.go(`/${c.params.shop}/days?day=${on}`) },
    keep: async c => { await post(`${api(c)}/tasks/${c.params.id}/keep`); await c.reload(); tell('It stays on your list') },
    day: c => c.go(`/${c.params.shop}/days?day=${c.set.day}`), open: c => c.go(`/${c.params.shop}/days?day=${c.set.day}`),
    task: tickTask, made: tick, undone: async c => { await post(`${api(c)}/plan/${c.set.id}/done`, { done: false }); await c.reload() },
    drop: c => moveSheet(c, c.data.plan.days.flatMap(d => d.work).find(w => w.id === c.set.work), c.set.day),
  },
}

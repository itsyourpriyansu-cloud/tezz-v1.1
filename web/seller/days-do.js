// What the calendar asks in a sheet: another day for some work, a day that is different, days before a festival, and something new.
import { html, icon } from '../shared/html.js'
import { openSheet, tell } from '../shared/app.js'
import { get, No, post, put } from '../shared/net.js'
import { choose, field, note, send } from '../shared/pieces.js'
import { addDays, clockHour, count, day, onDay, today, within } from '../shared/words.js'
import { madeIcon } from './calendar.js'
import { api, busy, hoursOf } from './shop.js'

const NAMES = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday']
/** "today", "Friday": a near day in the middle of a sentence. */
const called = d => d === today() ? 'today' : d === addDays(today(), 1) ? 'tomorrow' : Date.parse(d) - Date.parse(today()) < 7 * 86_400_000 ? NAMES[new Date(d).getUTCDay()] : day(d)
const big = words => words[0].toUpperCase() + words.slice(1)
/** Days to tap, as small cards. */
export const dayCards = (days, chosen, tap) => html`<div class="day-cards">${days.map(d => { const [name, n] = day(d, { near: false }).split('\u00a0'); return html`<button type="button" class="date card" data-do="${tap}" data-to="${d}" aria-pressed="${String(d === chosen)}"
  aria-label="${day(d, { near: false })}"><small>${name}</small><b>${n}</b></button>` })}</div>`

/** Another day for some work. Shows who would wait for it, before anything moves. `w`: with its item, its buyer and its promised day. */
export async function moveSheet(c, w, wish, room = false) {
  const now = today(), days = []
  for (let d = w.first > now ? w.first : now; d <= w.last && days.length < 14; d = addDays(d, 1)) if (d !== w.day) days.push(d)
  const ui = { to: days.includes(wish) ? wish : days.find(d => room ? d > w.day : d === now) ?? days.find(d => d > w.day) ?? days[0] }
  const look = async to => { ui.to = to; ui.choose = false; ui.found = undefined; if (to) ui.found = await post(`${api(c)}/plan/${w.id}/try`, { to }) }
  if (wish && !days.includes(wish)) ui.to = undefined
  await look(ui.to)
  const stays = html`<p>${ui.to ? `Nothing on ${called(ui.to)} can wait, so it` : `It has to be made ${onDay(w.day)}. It`} stays on ${day(w.day, { near: false })}.</p>${note('money', `${w.buyer} still gets it ${within(day(w.due))}, as promised.`)}`
  openSheet({
    title: x => x.ui.choose ? 'Which day?' : !x.ui.to ? 'It cannot move' : x.ui.found?.over ? `${big(called(x.ui.to))} has no room` : `Make it ${x.ui.to === now ? 'today' : `on ${called(x.ui.to)}`}?`, ui,
    view: () => ui.choose ? html`${dayCards(days, ui.to, 'try')}<p class="small soft">Only days on which it is ready in time.</p><button type="button" class="quiet" data-do="close">Leave it</button>`
      : !ui.to || ui.found?.over ? html`${stays}<button type="button" class="go" data-do="close"><span><b>Leave it on ${big(called(w.day))}</b></span></button>
        <a class="quiet" href="/${c.params.shop}/orders/${w.order}?ask=date">Ask ${w.buyer} for another date</a>${days.length > 1 && html`<button type="button" class="quiet" data-do="other">Choose another day</button>`}
        ${ui.found?.over && html`<button type="button" class="plain" data-do="yes">Do it anyway, ${ui.found.over.used} where ${ui.found.over.holds} fit</button>`}`
      : ui.found && html`<p>${ui.found.moves.length > 1 ? `${big(called(ui.to))} is full then, so ${count(ui.found.moves.length - 1, 'thing')} must wait.` : `${big(called(ui.to))} has room for it.`}</p>
        <ul class="list moves">${ui.found.moves.map(m => html`<li><p class="row ends"><b>${m.item}, ${m.buyer}</b><b>${big(called(m.from))} to ${called(m.to)}</b></p><small class="soft">${m.work === w.id ? `${m.buyer} still gets it` : 'Still ready for'} ${day(m.due)}</small></li>`)}</ul>
        ${note('money', 'No buyer gets a message. No promised day changes.', 'shield-check-fill')}<button type="button" class="go" data-do="yes"><span><b>Do it</b></span></button>
        <div class="both"><button type="button" class="quiet" data-do="other">Choose another</button><button type="button" class="quiet" data-do="close">Leave it</button></div>
        <button type="button" class="plain" data-do="pin">${w.fixed ? 'It may move again' : `Keep it on ${called(w.day)}, whatever comes`}</button>`,
    do: {
      try: x => look(x.set.to), other: () => { ui.choose = true }, pin: async x => { await pinWork(c, w); x.closeSheet() },
      async yes(x) {
        try { await post(`${api(c)}/plan/${w.id}/move`, { to: ui.to, plan: ui.found.plan, moves: ui.found.moves.map(m => ({ work: m.work, to: m.to })), tooMuch: !!ui.found.over }) }
        catch (err) { if (err instanceof No && err.code === 'PLAN_CHANGED') await look(ui.to); throw err }
        await c.reload(); x.closeSheet()
        tell(ui.found.moves.slice(0, 2).map(m => `${m.item} to ${called(m.to)}`).join(', '), async () => { await post(`${api(c)}/plan/undo`); await c.reload() })
      },
    },
  })
}
/** It stays on its day, also when room is made. Or it may move again. */
export async function pinWork(c, w) { await post(`${api(c)}/plan/${w.id}/pin`, { on: !w.fixed }); await c.reload(); tell(w.fixed ? 'It may move again' : `It stays on ${called(w.day)}`) }

const number = (name, words, value, max, hint) => field(name, words, { value, hint, type: 'number', must: false, more: html`min="0" max="${max}" inputmode="numeric"` })
/** One day that is not like the others: less, closed, or other hours. If its work does not fit any more, the sheet first shows where it would go. */
export function daySheet(c) {
  const d = (c.data.plan.days.find(x => x.day === c.ui.day) ?? c.data.day.days[0]), usual = c.data.shop.dayHolds, name = called(d.day), path = `${api(c)}/days/${d.day}`, long = day(d.day, { near: false })
  if (d.weekly) return openSheet({ title: long, view: () => html`<p>You are closed on every ${NAMES[new Date(d.day).getUTCDay()]}.</p><a class="quiet" href="/${c.params.shop}/settings/orders">Change your days</a>` })
  const ui = { holds: d.closed ? 0 : d.holds, step: 'how' }, own = d.holds === usual ? null : d.holds, picks = [...new Set([0, usual / 4, usual / 2, usual * 3 / 4, usual].map(Math.round))]
  const body = v => ({ closed: ui.holds === 0, holds: ui.holds === usual || !ui.holds ? null : ui.holds, noticeHours: v.notice === '' ? null : Number(v.notice) * 24,
    opens: v.opens || null, closes: v.opens ? v.closes || null : null })
  const find = async () => { ui.found = await post(`${path}/try`, { holds: ui.holds }) }
  const save = async moves => { await put(path, { ...ui.body, ...moves ? { holds: ui.holds, plan: ui.found.plan, moves: ui.found.moves.map(m => ({ work: m.work, to: m.to })) } : {} });
    ui.moved = moves ? ui.found.moves.length : 0; await c.reload(); ui.step = 'done' }
  const closes = () => ui.holds === 0
  const steps = {
    how: () => html`<p>A normal day is ${usual}. ${big(name)} ${d.closed ? 'is closed' : `has ${d.used} of ${d.holds}`} now.</p><form class="stack" data-do="next"><div class="wrap">${picks.map(n => html`<button type="button" class="chip" data-do="set" data-n="${n}"
        aria-pressed="${String(n === ui.holds)}">${n || 'Nothing'}</button>`)}<button type="button" class="chip" data-do="type" aria-pressed="${String(!picks.includes(ui.holds) || !!ui.type)}">Another number</button></div>
      ${(ui.type || !picks.includes(ui.holds)) && html`<label class="field"><span>How much fits?</span><input name="typed" type="number" min="0" max="1000" inputmode="numeric" value="${ui.holds}" data-input="typed"><small class="why" role="alert"></small></label>`}
      ${d.used > ui.holds && note('needs', `Something must wait. You see the new days before anything moves.`)}
      <details class="more"><summary>${icon('plus')}Other hours, and how early to order</summary><div class="stack"><div class="both">${field('opens', 'Open from', { type: 'time',
        value: d.opens, must: false })}${field('closes', 'Until', { type: 'time', value: d.closes, must: false })}</div>
        <p class="small soft">Leave the hours empty for the usual ones.</p>${number('notice', 'Order how many days before?',
          d.noticeHours === null ? '' : Math.round(d.noticeHours / 24), 90, 'Empty is as always')}</div></details>
      ${send(closes() ? `Close ${big(name)}` : d.used > ui.holds ? `Make it ${ui.holds}, show me` : d.closed ? `Open it, for ${ui.holds}` : 'Save')}<button type="button" class="quiet" data-do="close">Leave it ${d.closed ? 'closed' : `at ${d.holds}`}</button></form>`,
    find: () => { const { moves, left } = ui.found; return html`<p>${moves.length + left.length ? `${count(moves.filter(m => m.from === d.day).length + left.length, 'thing')} on ${name}. Here is a new day for each.${moves.some(m => m.from !== d.day) ? ' Something else makes room.' : ''}` : `Nothing sits on ${name}.`}</p>
      ${moves.map(m => html`<p class="entry make">${icon(madeIcon(c.data.shop))}<span class="grow"><b>${m.item}, ${m.buyer}</b><small>${m.from === d.day ? `To ${called(m.to)}. ${m.buyer} still gets it ${called(m.due.slice(0, 10))}` : `${big(called(m.from))} to ${called(m.to)}, to make room`}</small></span></p>`)}
      ${left.map(w => html`<a class="entry waits" href="/${c.params.shop}/orders/${w.order}?ask=date">${icon('clock-fill')}<span class="grow"><b>${w.item}, ${w.buyer}</b><small>${w.fixed ? 'It is kept on this day' : 'No other day fits'}. Ask ${w.buyer} for a new date</small></span></a>`)}
      ${note('tap', closes() ? `Buyers no longer see ${name}. What is promised stays promised.` : `Buyers see ${name} only while there is room.`, 'storefront-fill')}
      <button type="button" class="go" data-do="yes"><span><b>${closes() ? `Close ${big(name)}` : `Make it ${ui.holds}`}</b></span></button><button type="button" class="quiet" data-do="close">Leave it ${closes() ? 'open' : `at ${d.holds}`}</button>
      ${moves.length > 0 && html`<button type="button" class="plain" data-do="stay">${closes() ? 'Close it' : 'Save it'}, but move nothing</button>`}` },
    done: () => html`<p>${ui.moved ? `${count(ui.moved, 'thing')} ${ui.moved === 1 ? 'has' : 'have'} a new day. ` : ''}${closes() ? 'Nobody can book it now.' : 'Saved.'}</p><a class="go" href="/${c.params.shop}/days?view=week&day=${d.day}"><span><b>See the week</b></span></a>
      <button type="button" class="quiet" data-do="undo">Undo</button>`,
  }
  openSheet({
    title: () => ui.step === 'how' ? `How much on ${long}?` : ui.step === 'done' ? `${big(name)} is ${closes() ? 'closed' : 'changed'}` : closes() ? `Close ${long}?` : `Make ${big(name)} ${ui.holds}?`, ui, view: () => steps[ui.step](),
    do: {
      set: x => { ui.holds = Number(x.set.n); ui.type = false }, type: () => { ui.type = true }, typed: x => { ui.holds = Math.max(0, Math.min(1000, Math.round(Number(x.el.value)) || 0)) },
      async next(x) { ui.body = body(x.values); if (closes() && !d.closed || d.used > ui.holds) { await find(); ui.step = 'find' } else await save(false) },
      async yes() { try { await save(ui.found.moves.length > 0) } catch (err) { if (err instanceof No && err.code === 'PLAN_CHANGED') await find(); throw err } },
      stay: () => save(false),
      async undo(x) {
        await put(path, { closed: d.closed, holds: d.closed ? null : own, opens: d.opens, closes: d.closes, noticeHours: d.noticeHours })
        if (ui.moved) await post(`${api(c)}/plan/undo`)
        await c.reload(); x.closeSheet(); tell('Everything is as before')
      },
    },
  })
}
export function busySheet(c) {
  const e = c.data.plan.events[0]
  openSheet({ title: 'Days before a festival', view: () => html`<form class="stack" data-do="save"><div class="both">${field('from', 'From', { type: 'date', value: e && addDays(e.day, -3) > today() ? addDays(e.day, -3) : today() })}${field('until', 'Until', { type: 'date', value: e?.day ?? today() })}</div>
    ${number('holds', `How much fits into each day? Usually ${c.data.shop.dayHolds}`, '', 1000, 'Empty is as always')}${number('notice', 'Order how many days before?', '', 90, 'Empty is as always. What stands ready can still be ordered')}${send('Set these days')}</form>`,
    do: { async save(x) {
      const v = x.values
      await put(`${api(c)}/busy-days`, { from: v.from, until: v.until, holds: v.holds === '' ? null : Number(v.holds), noticeHours: v.notice === '' ? null : Number(v.notice) * 24 })
      await c.reload(); x.closeSheet(); tell('These days are set')
    } } })
}


const WEEK = [[1, 'Mon'], [2, 'Tue'], [3, 'Wed'], [4, 'Thu'], [5, 'Fri'], [6, 'Sat'], [0, 'Sun']]
export const tickTask = async c => {
  const done = c.el.checked, path = `${api(c)}/tasks/${c.set.id}/done`, on = c.set.day ? { day: c.set.day } : {}
  await post(path, { done, ...on }); await c.reload()
  if (done) tell('Done', async () => { await post(path, { done: false, ...on }); await c.reload() })
}
const mins = h => h.slice(0, 2) * 60 + +h.slice(3)
/** Six in the evening before, in minutes before the hour of the task. Without an hour its day begins at nine. */
const evening = time => mins(time || '09:00') + 360
/** Something new, or a change of an own task. `t.order`: it belongs to that order and moves with it. */
export function addSheet(c, t) {
  const shop = c.data.shop, path = `${api(c)}/tasks${t.id ? `/${t.id}` : ''}`, on = t.day ?? today(), owner = shop.role === 'owner'
  const now = new Date(Date.now() + 19_800_000).getUTCHours(), hour = hoursOf(shop, on).find(h => on > today() || +h.slice(0, 2) > now) ?? '11:00'
  const ui = { off: !!t.hides, when: t.time ? t.time === hour && !t.minutes ? 'hour' : 'other' : t.id ? 'day' : 'hour', more: !!(t.repeats || t.note || t.remindBefore != null),
    again: t.repeats ?? '' }
  const remind = t.remindBefore == null ? '' : t.remindBefore === evening(t.time) && t.remindBefore !== 30 ? 'eve' : String(t.remindBefore)
  const chips = (name, words, picks, value, redraw = name) => html`<fieldset><legend>${words}</legend><div class="wrap">${picks.map(([v, w]) => html`<label class="chip"><input type="radio" name="${name}" value="${v}" data-change="${redraw}" ${String(v) === String(value) ? html`checked` : ''}>${w}</label>`)}</div></fieldset>`
  const clash = v => ui.off && (c.data.plan?.days?.find(x => x.day === on)?.due ?? []).find(o => o.handover !== 'courier' && ui.when === 'day')
  const body = v => {
    const time = v.when === 'hour' ? hour : v.when === 'other' ? v.time || null : null, minutes = time && v.until && v.when === 'other' ? mins(v.until) - mins(time) : time && ui.off ? 60 : null
    return { title: v.title || (ui.off ? 'Not free' : ''), day: v.day || on, time, minutes: minutes > 0 ? Math.max(5, minutes) : null, note: v.note || null, repeats: v.repeats || null,
      order: v.order || t.order || null, ...owner ? { hides: ui.off } : {},
      weekdays: v.repeats === 'week' ? WEEK.map(([n]) => n).filter(n => v[`on.${n}`]) : [], remindBefore: v.remind === 'eve' ? evening(time) : v.remind ? Number(v.remind) : null }
  }
  const until = t.time && t.minutes ? mins(t.time) + t.minutes : 0, clock = m => `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`
  openSheet({
    title: t.id ? 'Change it' : `Add to ${day(on, { near: false })}`, ui,
    view: () => html`<form class="stack" data-do="save"><label class="field"><span class="unseen">What?</span><input name="title" maxlength="120" value="${t.title}" placeholder="${ui.off ? 'Doctor' : 'Buy ribbon'}" ${ui.off ? '' : html`required`}><small class="why" role="alert"></small></label>
      ${owner && !t.order && html`<div class="stack tight">${chips('kind', 'What is it?', [['task', 'A task for me'], ['off', 'I am not free']], ui.off ? 'off' : 'task')}<p class="small soft">${ui.off ? 'Buyers no longer see these hours. They do not see why.' : '"I am not free" also hides these hours from buyers.'}</p></div>`}
      ${chips('when', 'When?', [['day', 'Whole day'], ['hour', clockHour(hour)], ['other', 'Another hour']], ui.when)}
      ${ui.when === 'other' && html`<div class="both">${field('time', 'From', { type: 'time', value: t.time ?? hour })}${field('until', 'Until', { type: 'time', value: until && until < 1440 ? clock(until) : '', must: false })}</div>`}
      ${clash() && note('tap', `${clash().buyer} comes on this day. That stays.`, 'info-fill')}
      <details class="more" ${ui.more ? html`open` : ''}><summary>${icon('plus')}Add more, if you like</summary><div class="stack">${t.id ? field('day', 'Day', { type: 'date', value: on }) : ''}
        ${t.order ? html`<p class="small soft">It belongs to an order. When that work moves, this moves with it.</p>` : chips('repeats', 'Again?', [['', 'Never'], ['day', 'Every day'], ['week', 'Every week'], ['month', 'Every month']], ui.again)}
        ${ui.again === 'week' && html`<fieldset><legend>On which days?</legend><div class="wrap">${WEEK.map(([n, w]) => html`<label class="chip"><input type="checkbox" name="on.${n}" ${t.weekdays?.includes(n) ? html`checked` : ''}>${w}</label>`)}</div></fieldset>`}
        ${chips('remind', 'Remind me', [['', 'No'], [30, '30 minutes before'], ['eve', 'The evening before'], ...remind && !['30', 'eve'].includes(remind) ? [[remind,
          count(Number(remind), 'minute')]] : []], remind, 'none')}
        ${!t.order && !ui.again && ui.orders?.length > 0 && html`<label class="field"><span>For which order?</span><select name="order"><option value="">None</option>${ui.orders.map(o => html`<option value="${o.id}">${o.buyer}, ${o.item}, ${day(o.due)}</option>`)}</select><small>If that order moves, this moves too.</small></label>`}
        ${field('note', 'A note, only for you', { value: t.note, long: true, most: 1000, must: false })}</div></details>
          <p class="small soft ${ui.more ? 'unseen' : ''}">Repeat, reminder, for which order, note</p>${send(t.repeats ? 'Save for every time' : 'Save')}
      ${t.repeats && html`<button type="button" class="quiet" data-do="only">Save for ${day(t.day)} only</button>`}</form>`,
    do: {
      kind: x => { ui.off = x.el.value === 'off' }, when: x => { ui.when = x.el.value }, repeats: x => { ui.again = x.el.value }, none: () => {},
      save: async x => { await (t.id ? put : post)(path, body(x.values)); await c.reload(); x.closeSheet(); tell(t.id ? 'Saved' : `It is in your calendar, ${within(day(x.values.day || on))}`) },
      only: async x => { await put(path, { ...body(x.values), only: t.day }); await c.reload(); x.closeSheet(); tell('Only this day was changed') },
    },
  })
  if (!t.id && !t.order) get(`${api(c)}/orders?show=open`).then(r => { ui.orders = r.orders; c.draw() }, () => {})
}

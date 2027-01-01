// Days and hours, and what buyers pay first. Two parts of the settings, each with what it means for a buyer.
import { html, icon } from '../shared/html.js'
import { choose, field, sign } from '../shared/pieces.js'
import { clockHour, count, day, rupees, today } from '../shared/words.js'
import { cancelWords, rowOf, switched, told } from '../buyer/rows.js'
import { DAYS, clockField, hour } from './fields.js'

const LONG = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday']
const NOTICE = [[0, 'Same day'], [24, '1 day'], [48, '2 days'], [72, '3 days']]
/** "Tue to Sat: 10 AM to 7 PM". Days with the same hours stand together. */
function groups(s) {
  const out = []
  for (const [d, name] of DAYS) {
    const at = s.closedWeekdays.includes(d) ? 'Closed' : (s.otherHours[d] ?? [s.opens, s.closes]).map(clockHour).join(' to '), last = out.at(-1)
    if (last?.at === at) last.names.push(name); else out.push({ at, first: d, names: [name] })
  }
  return [...out.map(g => [g.names.length === 1 ? LONG[g.first] : g.names.length === 2 ? g.names.join(' and ') : `${g.names[0]} to ${g.names.at(-1)}`, g.at]),
    ...s.breakFrom ? [['Break', `${clockHour(s.breakFrom)} to ${clockHour(s.breakUntil)}`]] : []]
}
const yours = s => html`<section class="card"><h2>Your hours</h2><div class="list">${groups(s).map(([name, at]) =>
  rowOf(sign('tap', 'clock-fill'), name, at, { tap: 'editHours', end: html`<b class="does">Change</b>` }))}</div></section>`
const typed = (s, closed) => html`<section class="card"><fieldset><legend>Open on</legend><div class="wrap">${DAYS.map(([d, words]) => html`<label class="chip square">
      <input type="checkbox" name="open.${d}" data-redraw data-change="openOn" ${closed.includes(d) ? '' : html`checked`}>${words}</label>`)}</div><p class="small soft">Buyers cannot choose the other days.</p></fieldset>
    <div class="both">${hour('opens', 'From', s.opens)}${hour('closes', 'Until', s.closes)}</div>
    <details ${Object.keys(s.otherHours).length || s.breakFrom ? html`open` : ''}><summary class="plain">${icon('plus')}Another time on one day, or a break</summary><div class="stack"><p class="small soft">Leave it empty where the usual hours count.</p>
      ${DAYS.map(([d, words]) => html`<fieldset><legend>${words}</legend><div class="both">${clockField(`from.${d}`, 'From', s.otherHours[d]?.[0])}${clockField(`until.${d}`, 'Until', s.otherHours[d]?.[1])}</div></fieldset>`)}
      <fieldset><legend>Break, every day</legend><div class="both">${clockField('breakFrom', 'From', s.breakFrom)}${clockField('breakUntil', 'Until', s.breakUntil)}</div></fieldset></div></details></section>`
/** Orders on a weekday that was just closed. They stay. */
function closedNow(s, closed, days) {
  const hit = closed.filter(d => !s.closedWeekdays.includes(d)).map(d => [LONG[d], days.filter(x => new Date(`${x.day}T12:00:00Z`).getUTCDay() === d).reduce((n, x) => n + Number(x.due), 0)]).filter(([, n]) => n)
  return hit.map(([name, n]) => told('needs', 'warning-circle-fill', `You closed ${name}`, `${count(n, 'order')} ${n === 1 ? 'is' : 'are'} promised on ${name}s. ${n === 1 ? 'It stays' : 'They stay'}. New ones cannot choose ${name}.`))
}
export const hours = {
  title: 'Days and hours', more: 'plan/month?days=42',
  left({ data: { s, more }, ui }) {
    const closed = ui.closed ?? s.closedWeekdays, own = Object.keys(s.otherHours).length > 0 || s.breakFrom, notice = ui.notice ?? (NOTICE.some(([h]) => h === s.noticeHours) ? s.noticeHours : 'other')
    return html`${s.status === 'paused' && html`<section class="card tight">${switched('takingOrders', 'Take new orders', false)}</section>`}
      ${own && !ui.edit ? yours(s) : typed(s, closed)}${closedNow(s, closed, more?.days ?? [])}
      <section class="card"><div class="field"><span>How much can you make in one day?</span><div class="row">
          <span class="count big"><button type="button" class="round" data-do="holds" data-add="-1" aria-label="One less">${icon('minus')}</button>
          <input name="dayHolds" type="number" min="0" max="1000" inputmode="numeric" value="${ui.holds ?? s.dayHolds}" aria-label="How much fits into a day">
          <button type="button" class="round" data-do="holds" data-add="1" aria-label="One more">${icon('plus')}</button></span>
          <small class="grow">${s.dayIn === 'orders' ? 'Orders. A big one can count more' : s.weights.slice(0, 2).map((w, i) => `${i ? w.name.split(',')[0].toLowerCase() : w.name.split(',')[0]} counts ${w.points}`).join(', ')}</small></div><span class="why" role="alert"></span></div>
        ${choose('notice', 'Shortest time before an order is ready', [...NOTICE, ['other', 'Another']], notice, { redraw: 'notice' })}
        ${notice === 'other' && field('noticeHours', 'How many hours?', { value: s.noticeHours, type: 'number', hint: '24 is one day', more: html`min="0" max="2160" inputmode="numeric"` })}</section>`
  },
  right({ data: { more }, params }) {
    const shut = (more?.days ?? []).filter(d => d.closed && !d.weekly && d.day >= today()), to = d => `/${params.shop}/days${d ? `?day=${d}` : ''}`
    return html`<section class="card list"><h2>Closed days</h2>${shut.map(d => rowOf(sign('', 'calendar-x-fill'), day(d.day, { near: false }), 'Closed', { to: to(d.day) }))}
      ${rowOf(sign('tap', 'plus'), shut.length ? 'Close another day' : 'Close a day', 'In your calendar', { to: to() })}</section>`
  },
  body: (v, s) => ({
    ...'takingOrders' in v && v.takingOrders ? { takingOrders: true } : {},
    ...'opens' in v ? {
      opens: v.opens, closes: v.closes, closedWeekdays: DAYS.map(([d]) => d).filter(d => !v[`open.${d}`]), breakFrom: v.breakFrom || null, breakUntil: v.breakUntil || null,
      otherHours: Object.fromEntries(DAYS.filter(([d]) => v[`from.${d}`]).map(([d]) => [d, [v[`from.${d}`], v[`until.${d}`]]])),
    } : {},
    dayHolds: +v.dayHolds, noticeHours: v.notice === 'other' ? +v.noticeHours : +v.notice,
  }),
  do: {
    editHours: c => { c.ui.edit = true },
    openOn: c => { c.ui.closed = DAYS.map(([d]) => d).filter(d => !c.values[`open.${d}`]) },
    holds(c) { const box = c.form.elements.dayHolds; c.ui.holds = box.value = Math.min(1000, Math.max(0, Number(box.value) + Number(c.set.add))) },
    notice: c => { c.ui.notice = c.values.notice === 'other' ? 'other' : +c.values.notice },
  },
}

const PAY = [[100, 'All of it'], [50, 'Half']], FREE = [[0, 'Until I start'], [48, 'Until 2 days before']], EXAMPLE = 160_000
const pick = (list, now) => list.some(([v]) => v === now) ? now : 'other'
export const pay = {
  title: 'Pay now and cancelling',
  left({ data: { s }, ui }) {
    const first = ui.first ?? pick(PAY, s.advancePercent), free = ui.free ?? pick(FREE, s.cancelHours)
    return html`<section class="card">${choose('first', 'How much do buyers pay first?', [...PAY, ['other', 'Another part']], first, { redraw: 'rule' })}
      ${first === 'other' && field('advancePercent', 'How many percent?', { value: ui.percent ?? s.advancePercent, type: 'number', hint: 'From 25 to 100', more: html`min="25" max="100" inputmode="numeric" data-input="rule"` })}
      ${choose('free', 'Cancelling is free', [...FREE, ['other', 'Another time']], free, { redraw: 'rule' })}
      ${free === 'other' && field('cancelHours', 'Until how many hours before?', { value: ui.hours ?? s.cancelHours, type: 'number', hint: 'But only as long as you have not started', more: html`min="0" max="720" inputmode="numeric" data-input="rule"` })}
      <p class="small soft">If somebody does not come, you decide each time. New rules count for new orders.</p></section>`
  },
  right({ data: { s }, ui }) {
    const first = ui.first ?? pick(PAY, s.advancePercent), free = ui.free ?? pick(FREE, s.cancelHours)
    const percent = first === 'other' ? Number(ui.percent ?? s.advancePercent) : first, now = Math.ceil(EXAMPLE * percent / 10_000) * 100
    return html`<section class="card"><p class="small soft">Buyers read this before they pay</p>
      <p>${now >= EXAMPLE ? `Pay ${rupees(EXAMPLE)} now.` : `Pay ${rupees(now)} now and ${rupees(EXAMPLE - now)} when it is ready.`} ${cancelWords(free === 'other' ? Number(ui.hours ?? s.cancelHours) : free)}</p></section>`
  },
  body: v => ({ advancePercent: v.first === 'other' ? +v.advancePercent : +v.first, cancelHours: v.free === 'other' ? +v.cancelHours : +v.free }),
  do: {
    rule(c) {
      const v = c.values, n = x => x === 'other' ? x : Number(x)
      Object.assign(c.ui, { first: n(v.first), free: n(v.free) }, v.advancePercent && { percent: v.advancePercent }, v.cancelHours && { hours: v.cancelHours })
    },
  },
}

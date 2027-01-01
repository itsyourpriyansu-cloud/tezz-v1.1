// The calendar: how full each day is, what is made on it, who comes, and "make it today".
import { html, icon } from '../shared/html.js'
import { openSheet, tell } from '../shared/app.js'
import { get, No, post, put } from '../shared/net.js'
import { field, monthOf, monthSpan, note, pill, send, top } from '../shared/pieces.js'
import { addDays, count, day, hours, today } from '../shared/words.js'
import { api, shopOf } from './shop.js'
import { tick } from './today.js'

const room = (c, shown) => { const s = monthSpan(shown); return get(`${api(c)}/plan?from=${s.from}&days=${s.days}`) }
const words = r => r.closed || !r.holds ? 'closed' : `${r.used} of ${r.holds} used`

export default {
  title: 'Calendar',
  ui: c => { const d = c.query.get('day'), on = d && d >= today() ? d : today(); return { day: on, month: on } },
  async load(c) { const [shop, plan] = await Promise.all([shopOf(c), room(c, c.ui.month)]); return { shop, plan } },
  view(c) {
    const { plan, shop } = c.data, days = new Map(plan.days.map(d => [d.day, d])), d = days.get(c.ui.day) ?? plan.days[0], owner = shop.role === 'owner', at = `/${c.params.shop}/orders`
    const tasks = plan.tasks.filter(t => t.day === d.day || (!t.day && d.day === plan.today) || (d.day === plan.today && t.day < d.day))
    return html`<div class="page has-foot wide">${top('Calendar', { back: at })}
      <section class="card">${monthOf(c.ui.month, { chosen: d.day, info: x => { const r = days.get(x); return { off: !r, full: r && r.used >= r.holds, words: !r ? '' : !r.holds ? 'shut' : r.used ? `${r.used}/${r.holds}` : '', label: r ? words(r) : 'over' } } })}</section>
      ${plan.undo && html`<div class="note tap">${icon('arrow-u-up-left')}<p class="grow">${plan.undo.by ?? 'Somebody'} moved work today. <button type="button" class="plain" data-do="undo">Undo</button></p></div>`}
      <section class="card"><div class="row ends"><h2>${day(d.day)}</h2>${owner && html`<button type="button" class="plain small" data-do="daySheet">Change the day</button>`}</div>
        <div><p class="small soft">${words(d)}</p><progress class="meter ${d.used >= d.holds ? 'full' : ''}" value="${d.used}" max="${d.holds || 1}" aria-hidden="true"></progress></div>
        <h3>To make</h3>${d.work.length ? html`<ul class="list">${d.work.map(w => html`<li class="line" data-key="${w.id}">
          <label class="tick"><input type="checkbox" data-redraw data-change="${w.done ? 'undone' : 'made'}" data-id="${w.id}" ${w.done ? html`checked` : ''} aria-label="${w.name}, ${w.item}, is done"></label>
          <a class="grow plain-line" href="${at}/${w.order}"><b>${w.item}</b><small>${w.name}, for ${w.buyer} on ${day(w.due)}</small></a>${w.day < plan.today && !w.done && pill('stop', 'Late')}
          ${!w.done && html`<button type="button" class="round" data-do="move" data-id="${w.id}" aria-label="Move ${w.item} to another day">${icon('calendar-blank')}</button>`}</li>`)}</ul>` : html`<p class="soft">Nothing to make.</p>`}
        ${d.due.length > 0 && html`<h3>Hand over</h3><ul class="list">${d.due.map(o => html`<li>
          <a class="line" href="${at}/${o.id}"><b class="number together">${o.handover === 'courier' ? 'Courier' : hours(o.due, o.due)}</b><span class="grow"><b>${o.item}</b>
          <small>${o.buyer}</small></span>${icon('caret-right')}</a></li>`)}</ul>`}</section>
      <section class="card"><h2>My list</h2>${tasks.length > 0 && html`<ul class="list">${tasks.map(t => html`<li data-key="${t.id}">
        <label class="tick"><input type="checkbox" data-redraw data-change="task" data-id="${t.id}" ${t.done ? html`checked` : ''}><span>${t.title}</span></label></li>`)}</ul>`}
        <form class="stack" data-do="add">${field('title', 'Something to remember', { most: 120 })}${send('Put on my list')}</form></section></div>`
  },
  do: {
    day: c => { c.ui.day = c.set.day },
    async month(c) { const shown = c.set.to < today() ? today() : c.set.to; c.data.plan = await room(c, shown); c.ui.month = c.ui.day = shown },
    made: tick, undone: async c => { await post(`${api(c)}/plan/${c.set.id}/done`, { done: false }); await c.reload() },
    move: moveSheet,
    undo: async c => { await post(`${api(c)}/plan/undo`); await c.reload(); tell('Everything is back where it was') },
    task: async c => { await post(`${api(c)}/tasks/${c.set.id}/done`, { done: c.el.checked }); await c.reload() },
    async add(c) { await post(`${api(c)}/tasks`, { title: c.values.title, day: c.ui.day }); c.form.reset(); await c.reload() },
    daySheet(c) {
      const d = c.data.plan.days.find(x => x.day === c.ui.day)
      openSheet({ title: day(d.day, { near: false }), view: () => html`<form class="stack" data-do="save">
        <label class="tick"><input type="checkbox" class="switch" role="switch" name="closed" ${d.closed ? html`checked` : ''}><span>Take no more orders for this day</span></label>
        ${field('holds', `How much fits into this day? Usually ${c.data.shop.dayHolds}`, { value: d.holds || c.data.shop.dayHolds, type: 'number', more: html`min="0" max="1000" inputmode="numeric"` })}<p class="small soft">Orders that are booked already stay.</p>${send('Save')}</form>`,
        do: { save: async x => { const holds = Number(x.values.holds); await put(`${api(c)}/days/${d.day}`, { closed: x.values.closed, holds: holds === c.data.shop.dayHolds ? null : holds }); await c.reload(); x.closeSheet() } } })
    },
  },
}
/** Shows who would wait for it, before anything moves. */
function moveSheet(c) {
  const all = c.data.plan.days.flatMap(d => d.work), w = all.find(x => x.id === c.set.id), now = c.data.plan.today, first = w.first > now ? w.first : now
  const days = []
  for (let d = first; d <= w.last && days.length < 14; d = addDays(d, 1)) if (d !== w.day) days.push(d)
  const look = async (x, to) => { x.ui.found = undefined; x.ui.to = to; x.ui.found = await post(`${api(c)}/plan/${w.id}/try`, { to }) }
  openSheet({
    title: 'Another day for the work', ui: {},
    view: ({ ui }) => html`<p><b>${w.item}</b>, ${w.name}. ${w.buyer} gets it on ${day(w.due)}, that does not change.</p>
      ${days.length ? html`<div class="wrap">${days.map(d => html`<button type="button" class="chip" data-do="try" data-to="${d}" aria-pressed="${String(d === ui.to)}">${day(d)}</button>`)}</div>` : note('needs', 'It has to be made on this day. To move it, ask the buyer for another date on the order page.')}
      ${ui.found && html`${ui.found.over ? note('needs', `Nobody can wait. The day would have ${ui.found.over.used}, and ${ui.found.over.holds} fit.`) : ui.found.moves.length > 1 ? html`<h3>${count(ui.found.moves.length - 1, 'other')} can wait</h3>` : ''}
        <ul class="list">${ui.found.moves.map(m => html`<li class="line"><span class="grow"><b>${m.item}</b><small>${m.buyer}, for ${day(m.due)}</small></span>
          <small>${day(m.from)} to <b>${day(m.to)}</b></small></li>`)}</ul>
        <button type="button" class="go" data-do="yes"><span><b>${ui.found.over ? 'Do it anyway' : 'Move it'}</b></span></button>
          <p class="small soft">No buyer gets a message, because no promised day changes.</p>`}`,
    do: {
      try: x => look(x, x.set.to),
      async yes(x) {
        try { await post(`${api(c)}/plan/${w.id}/move`, { to: x.ui.to, plan: x.ui.found.plan, moves: x.ui.found.moves.map(m => ({ work: m.work, to: m.to })), tooMuch: !!x.ui.found.over }) }
        catch (err) { if (err instanceof No && err.code === 'PLAN_CHANGED') await look(x, x.ui.to); throw err }
        await c.reload()
        x.closeSheet()
        tell('Moved', () => post(`${api(c)}/plan/undo`))
      },
    },
  })
}

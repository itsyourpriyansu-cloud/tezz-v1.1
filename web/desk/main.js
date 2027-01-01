// Our own desk: shops that want to open, problems, and how the machine is doing. Never a buyer, never a talk.
import { openSheet, startApp, tell } from '../shared/app.js'
import { html } from '../shared/html.js'
import { get, No, post } from '../shared/net.js'
import { field, pill, send, top } from '../shared/pieces.js'
import { signInCard, signInTaps } from '../shared/sign-in.js'
import { ago } from '../shared/words.js'

const STATE = { draft: ['', 'Draft'], live: ['money', 'Open'], paused: ['needs', 'Paused'], suspended: ['stop', 'Stopped'] }
const home = {
  title: 'Desk',
  async load() {
    try { return await get('/api/home') } catch (err) {
      if (err instanceof No && (err.code === 'LOGIN_NEEDED' || err.code === 'APP_CODE_NEEDED')) return { ask: err.code }
      throw err
    }
  },
  view(c) {
    const d = c.data
    if (d.ask === 'LOGIN_NEEDED') return html`<div class="page">${top('Desk')}${signInCard(c)}</div>`
    if (d.ask) return html`<div class="page">${top('Desk')}<form class="card" data-do="appCode">
      ${field('code', 'The code from your authenticator app', { most: 6, more: html`inputmode="numeric" autocomplete="one-time-code"` })}${send('Go on')}</form></div>`
    return html`<div class="page">${top('Desk', { right: html`<button type="button" class="quiet" data-do="out">Sign out</button>` })}
      <section class="card"><h2>Waiting for us</h2><dl class="sum">${d.needs.map(rowOf)}</dl>
        ${d.needs.some(n => n.what === 'refunds_failed' && n.n > 0) && html`<button type="button" class="quiet" data-do="again">Try the money back again</button>`}</section>
      <section class="card"><h2>Shops</h2><ul class="list">${d.shops.map(s => html`<li class="line" data-key="${s.id}"><span class="grow"><b>${s.name}</b>
        <small>${Object.entries(s).filter(([k, v]) => !['id', 'name', 'status'].includes(k) && v !== null).map(([k, v]) => `${k.replaceAll('_', ' ')}: ${k.endsWith('_at') ? ago(v) : v === true ? 'yes' : v === false ? 'no' : v}`).join(', ')}</small></span>
        ${pill(...STATE[s.status] ?? ['', s.status])}
        <button type="button" class="quiet" data-do="decide" data-id="${s.id}" data-name="${s.name}">Decide</button></li>`)}</ul></section>
      <section class="card"><h2>Problems</h2>${d.problems.length ? html`<ul class="list">${d.problems.map(p => html`<li class="line"><span class="grow"><b>${p.event}</b>
        <small>${p.source}, ${p.times} times, last ${ago(p.last)}</small><small>${typeof p.detail === 'string' ? p.detail : JSON.stringify(p.detail)}</small></span>
        <button type="button" class="quiet" data-do="seen" data-event="${p.event}" data-until="${p.until}">Seen</button></li>`)}</ul>` : html`<p class="soft">None.</p>`}</section>
      <section class="card"><h2>The machine</h2><dl class="sum">${d.now.map(rowOf)}${d.beats.map(b => html`<div><dt>${b.part}</dt><dd>${ago(b.at)}</dd></div>`)}</dl></section></div>`
  },
  do: {
    ...signInTaps(c => c.reload()),
    appCode: async c => { await post('/api/app-code', { code: c.values.code }); await c.reload() },
    out: async () => { await post('/api/sign-out'); location.reload() },
    again: async c => { await post('/api/refunds/again'); await c.reload(); tell('We try again now') },
    seen: async c => { c.data = await post('/api/problems/seen', { event: c.set.event, until: Number(c.set.until) }); await c.reload() },
    decide: c => openSheet({
      title: c.set.name, view: () => html`<form class="stack" data-do="send"><label class="field">
        <span>What?</span><select name="what">
          <option value="yes">Open it</option><option value="no">Not yet</option><option value="stop">Stop it</option><option value="go_on">Let it go on</option></select></label>
        ${field('reason', 'Why? The owner reads it after "Not yet"', { long: true, most: 500 })}${send('Do it')}</form>`,
      do: { send: async x => { await post(`/api/shops/${c.set.id}`, x.values); await c.reload(); x.closeSheet(); tell('Done') } },
    }),
  },
}
const rowOf = r => { const [what, n] = Object.values(r); return html`<div><dt>${String(what).replaceAll('_', ' ')}</dt><dd>${n}</dd></div>` }
startApp({ name: 'Desk', routes: [['/', async () => ({ default: home })]] })

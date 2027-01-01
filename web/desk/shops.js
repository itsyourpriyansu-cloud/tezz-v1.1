// All shops, with a search by name, link, town or licence number.
import { html, icon, pic } from '../shared/html.js'
import { get } from '../shared/net.js'
import { letter, pill } from '../shared/pieces.js'
import { count } from '../shared/words.js'
import { nothing, rowOf } from '../buyer/rows.js'
import { look, STATE } from './ask.js'
import { head } from './parts.js'

const SHOWS = [['', 'All'], ['live', 'Open'], ['paused', 'On a break'], ['suspended', 'Stopped'], ['draft', 'Not open yet'], ['waiting', 'Want to open'], ['licence', 'Licence to look up']]
const asked = (c, k) => c.query.get(k) ?? '', where = of => { const q = new URLSearchParams(Object.entries(of).filter(([, v]) => v)).toString(); return q ? `?${q}` : '' }
const ask = (c, skip) => `/api/shops${where({ find: asked(c, 'find'), show: asked(c, 'show'), skip })}`
const row = s => rowOf(letter(s.name), s.name, [s.kind, s.city].filter(Boolean).join(' · '), { to: `/shops/${s.id}`, end: s.waiting ? pill('needs', 'Wants to open') : s.licence_open ? pill('needs', 'Licence') : pill(...STATE[s.status]) })
export default {
  title: 'Shops',
  async load(c) {
    const [d, { counts }] = await Promise.all([look(ask(c, 0)), get('/api/numbers')])
    return { ...d, all: Object.keys(STATE).reduce((n, k) => n + (counts[`shop_${k}`]?.[0] ?? 0), 0) }
  },
  view(c) {
    const { shops, more, all } = c.data, show = asked(c, 'show'), find = asked(c, 'find')
    return html`<div class="page">${head(count(all, 'shop'), 'shops')}<div class="two"><div class="stack">
      <form class="find" data-do="search" role="search">
        <label class="unseen" for="find">Name or link</label>
        <input id="find" class="box" name="find" type="text" inputmode="search" enterkeyhint="search" autocomplete="off" maxlength="80" placeholder="Name or link" value="${find}">
        <button aria-label="Search">${icon('magnifying-glass')}</button></form>
      ${(shops.length > 0 || !find) && html`<div class="wrap">${SHOWS.map(([to, words]) => html`<a class="chip small" href="/shops${where({ show: to, find })}" ${to === show ? html`aria-current="true"` : ''}>${words}</a>`)}</div>`}
      ${shops.length ? html`<section class="card list">${shops.map(row)}</section>` : nothing(pic('shop'), find ? 'No shop with that name.' : 'No shop here.', { soft: find ? 'Try another spelling, or their link.' : undefined, button: html`<a class="quiet" href="/shops">See all ${count(all, 'shop')}</a>` })}
      ${more && html`<button type="button" class="quiet" data-do="more">See more</button>`}</div></div></div>`
  },
  do: {
    search: c => c.go(`/shops${where({ show: asked(c, 'show'), find: c.values.find.trim() })}`),
    async more(c) { const next = await get(ask(c, c.data.shops.length)); c.data.shops.push(...next.shops); c.data.more = next.more },
  },
}

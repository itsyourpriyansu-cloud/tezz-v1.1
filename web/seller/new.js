// A new shop: what kind, its name, and its link.
import { html } from '../shared/html.js'
import { get, post } from '../shared/net.js'
import { choose, field, send, top } from '../shared/pieces.js'

const toLink = name => name.toLowerCase().normalize('NFKD').replace(/[^a-z0-9]+/g, '').slice(0, 30)
export default {
  title: 'A new shop',
  load: () => get('/api/shops'),
  view: ({ data, ui }) => html`<form class="page" data-do="make">${top('A new shop', { back: '/?all' })}
    <section class="card">${choose('kind', 'What do you sell?', data.kinds.map(k => [k.key, k.name]), ui.kind, { redraw: 'kind' })}</section>
    <section class="card"><label class="field"><span>Name of the shop</span><input name="name" maxlength="80" value="${ui.name}" data-input="name"><span class="why" role="alert"></span></label>
      <label class="field"><span>Link for your buyers</span><input name="handle" maxlength="30" value="${ui.handle}" data-input="handle"
        autocapitalize="none" autocomplete="off" spellcheck="false">
        <small>${location.host.replace(/^seller\./, '')}/${ui.handle || 'yourname'}</small>
      <span class="why" role="alert"></span><small role="status">${ui.says}</small></label><p class="small soft">You can change both later. Old links go on working.</p></section>
        ${send('Make my shop')}</form>`,
  do: {
    kind: c => { c.ui.kind = c.el.value },
    name(c) { c.ui.name = c.el.value; if (!c.ui.own) { c.ui.handle = toLink(c.el.value); c.form.elements.handle.value = c.ui.handle; look(c) } },
    handle(c) { c.ui.own = true; c.ui.handle = c.el.value; look(c) },
    make: async c => c.go(`/${(await post('/api/shops', { kind: c.values.kind, name: c.values.name, handle: c.values.handle })).handle}/open`, { replace: true }),
  },
}
let wait
function look(c) {
  clearTimeout(wait)
  wait = setTimeout(async () => {
    const wanted = c.ui.handle
    if (wanted?.length < 3) return
    try { const { free } = await get(`/api/names/${encodeURIComponent(wanted)}`); c.ui.says = free ? 'This link is free' : 'This link is taken, please try another one' } catch (err) { c.ui.says = err.words }
    c.draw()
  }, 400)
}

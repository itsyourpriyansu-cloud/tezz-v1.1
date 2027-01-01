// A new shop: its name, what it sells, and where it is. The link comes from the name, and another one when it is taken.
import { html } from '../shared/html.js'
import { get, post } from '../shared/net.js'
import { choose, field, send } from '../shared/pieces.js'
import { foot, told } from '../buyer/rows.js'
import { stepHead } from './steps.js'

const LEAST = 3, MOST = 30, TAKEN = 'This link is taken, please try another one'
const toLink = name => name.toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f']/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, MOST).replace(/-$/, '')
const site = () => location.host.replace(/^seller\./, '').replace(/^localhost/, 'buyer.localhost')
/** "Kondapur, Hyderabad": the last part is the city. */
function placeOf(words = '') {
  const parts = words.split(',').map(x => x.trim()).filter(Boolean), city = parts.pop()
  return { city, area: parts.join(', ') || undefined }
}
export default {
  title: 'Your shop',
  load: () => get('/api/shops'),
  view: ({ data, ui }) => html`<form class="page narrow has-foot" data-do="make">${stepHead(3, 'Your shop', '/?all')}
    <section class="card"><label class="field"><span>Shop name</span><input name="name" maxlength="80" value="${ui.name}" data-input="name" autocomplete="organization">
        ${ui.handle && !ui.own && html`<small role="status">Your page: ${site()}/${ui.handle}</small>`}<span class="why" role="alert"></span></label>
      ${ui.own && html`<label class="field"><span>Link for your buyers</span><input name="handle" maxlength="${MOST}" value="${ui.handle}" data-input="handle" autocapitalize="none" autocomplete="off"
          spellcheck="false">
        <small role="status">${ui.says ?? 'Small letters from a to z, and numbers.'}</small><span class="why" role="alert"></span></label>`}
      ${choose('kind', 'What do you sell?', data.kinds.map(k => [k.key, k.name]), ui.kind, { redraw: 'kind' })}
      <p class="small soft">This decides which questions your buyers get. You can change them.</p>
      ${field('area', 'Your area', { value: ui.area ?? '', most: 120, hint: 'Buyers see the area only. The full address comes after they pay.', more: html`placeholder="Kondapur, Hyderabad"` })}</section>
    ${ui.taken && !ui.own && told('needs', 'warning-circle-fill', `${site()}/${ui.taken} is taken`, `So we added "${ui.added}". The shop name stays "${ui.name}".`)}${foot(send('Go on'))}</form>`,
  do: {
    kind: c => { c.ui.kind = c.el.value },
    name(c) {
      c.ui.name = c.el.value
      if (c.ui.own) return
      const wanted = toLink(c.el.value)
      later(async () => {
        // A name in another script gives no link, so the seller types one.
        if (wanted.length < LEAST) { Object.assign(c.ui, { own: [...c.ui.name.trim()].length >= LEAST, handle: wanted, taken: undefined }); return }
        Object.assign(c.ui, await freeLink(wanted, placeOf(c.form.elements.area.value).city))
      }, c)
    },
    handle(c) {
      const wanted = c.ui.handle = c.el.value
      if (wanted.length >= LEAST) later(async () => { c.ui.says = (await get(`/api/names/${encodeURIComponent(wanted)}`)).free ? 'This link is free' : TAKEN }, c)
    },
    async make(c) {
      const { name, kind, area } = c.values, handle = c.values.handle || c.ui.handle || (await freeLink(toLink(name))).handle
      c.ui.area = area
      await c.go(`/${(await post('/api/shops', { kind, name, handle, ...placeOf(area) })).handle}/first`, { replace: true })
    },
  },
}
/** The first of a few links that nobody has. */
async function freeLink(wanted, city = '') {
  const near = toLink(city).replaceAll('-', '').slice(0, 3)
  for (const added of ['', ...near.length === 3 ? [near] : [], 'shop', '2', '3', '4']) {
    const handle = added ? `${wanted.slice(0, MOST - added.length - 1).replace(/-$/, '')}-${added}` : wanted
    if ((await get(`/api/names/${handle}`)).free) return { handle, added, taken: added ? wanted : undefined }
  }
  return { handle: wanted, own: true, says: TAKEN }
}
let wait
/** A little after the last letter. An answer that comes too late for the words that stand there now counts for nothing. */
function later(work, c) {
  clearTimeout(wait)
  const mine = wait = setTimeout(async () => { try { await work() } catch (err) { c.ui.says = err.words } if (mine === wait) c.draw() }, 400)
}

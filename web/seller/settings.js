// The settings of a shop, one small page for each thing. Days, hours and payment are in rules.js.
import { html } from '../shared/html.js'
import { tell } from '../shared/app.js'
import { get, No, put, sendPhoto } from '../shared/net.js'
import { send } from '../shared/pieces.js'
import { switched, titled, way } from '../buyer/rows.js'
import { hour } from './fields.js'
import { ring } from './news.js'
import { hours, pay } from './rules.js'
import { about, address, licence, money } from './shop-parts.js'
import { api, keep, shopOf } from './shop.js'

/** Each part: its title, its two columns, and what is sent. `saves`: is there anything to save now. `under`: a second button. `data.s` is the shop. */
const PARTS = {
  orders: hours, pay,
  about, address, licence, money,
  quiet: {
    title: 'Notices and quiet hours',
    left: ({ data: { s } }) => html`<section class="card"><h2>What we tell you</h2>
      <p class="small soft">What is off waits behind the bell, without a card and without a message. Danger, a payment to look for and money to send back always come.</p>
      <div class="list">${s.newsKinds.map(k => switched(`news.${k.key}`, k.name, !s.quiet.muted.includes(k.key)))}</div></section>`,
    right: ({ data: { s } }) => html`<section class="card">${switched('on', 'No messages to my phone at night', s.quiet.on)}<div class="both">${hour('from', 'From', s.quiet.from)}
        ${hour('until', 'Until', s.quiet.until)}</div><p class="small soft">Only for you. When somebody feels ill or may be in danger, we wake you in any case.</p></section>
      <section class="card">${switched('sound', 'A sound for a new order', s.quiet.sound)}<p class="small soft">While this app is open, and never in your quiet hours.</p><button type="button" class="quiet" data-do="hear">Hear it</button></section>`,
    body: (v, s) => ({ on: v.on, from: v.from, until: v.until, sound: v.sound, muted: s.newsKinds.map(k => k.key).filter(k => !v[`news.${k}`]) }),
  },
}
const does = name => c => PARTS[c.params.part].do[name](c)
export default {
  title: c => PARTS[c.params.part]?.title, asks: true,
  async load(c) {
    const part = PARTS[c.params.part]
    if (!part) throw new No('NOT_FOUND', 'This page is not here.')
    const [s, more] = await Promise.all([shopOf(c, true), part.more && get(`${api(c)}/${part.more}`).catch(() => undefined)])
    return { s, more }
  },
  view(c) {
    const p = PARTS[c.params.part], saves = p.saves?.(c.data.s, c) !== false, main = saves && send(p.button ?? 'Save'), under = p.under?.(c)
    return html`<form class="page ${main || under ? 'has-foot' : ''}" data-do="save">${way('Settings', `/${c.params.shop}/settings`, { from: 'Settings' })}${titled(p.title)}<div class="two"><div class="stack">${p.left(c)}</div>
      <aside class="stack">${p.right(c)}${(main || under) && html`<div class="foot">${under ? html`<div class="stack">${main}${under}</div>` : main}</div>`}</aside></div></form>`
  },
  do: {
    editHours: does('editHours'), openOn: does('openOn'), holds: does('holds'), notice: does('notice'), rule: does('rule'), fresh: does('fresh'), test: does('test'), hear: () => ring(),
    async picture(c) { const file = c.el.files[0]; if (file) c.ui[c.set.name] = await sendPhoto(`${api(c)}/photos?for=logo`, file) },
    async save(c) {
      const part = c.params.part, body = PARTS[part].body(c.values, c.data.s, c.ui), s = await put(`${api(c)}/${part === 'quiet' ? 'quiet' : 'settings'}`, body)
      if (part !== 'quiet') keep(s.handle, s)
      tell('Saved')
      await c.go(`/${s.handle ?? c.params.shop}/${c.data.s.status === 'draft' && part !== 'quiet' ? 'open' : 'settings'}`, { replace: true })
    },
  },
}

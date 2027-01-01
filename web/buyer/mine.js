// Two lists: all talks with shops, and all shops this person or this phone knows.
import { html, icon, pic } from '../shared/html.js'
import { get } from '../shared/net.js'
import { letter, pill } from '../shared/pieces.js'
import { addDays, count, day, dayKey, hour, today } from '../shared/words.js'
import { nothing, rowOf, titled, way } from './parts.js'
import { bagOf, shopsHere, signedIn } from './store.js'
import { photo } from './goods.js'

/** The shops of the account, and the ones whose link was opened on this phone. */
export async function allShops(known = signedIn()) {
  const mine = known ? await get('/api/my-shops') : [], here = shopsHere()
  return { shops: [...mine, ...here.filter(s => !mine.some(x => x.handle === s.handle))], orders: mine.reduce((n, s) => n + s.orders, 0) }
}
/** "4:10 PM", "Thu", "12 Dec" */
function short(at) {
  const k = dayKey(at), words = day(at, { near: false }).split('\u00a0')
  return k === today() ? hour(at) : k > addDays(today(), -6) ? words[0] : words.slice(1).join('\u00a0')
}
const words = t => html`${t.mine && html`<span class="seen ${t.seen ? 'yes' : ''}">${icon('checks')}</span>You: `}${t.last ? t.last.slice(0, 90) : 'A photo'}`
const face = s => s.logo ? html`<img class="sign letter" src="${photo(s.logo, true)}" alt="">` : letter(s.name)
const PAGES = {
  messages: {
    title: 'Messages', load: () => get('/api/my-talks'),
    row: t => rowOf(letter(t.shop), t.ref ? html`${t.shop} <small class="ref">${t.ref}</small>` : t.shop, words(t), { to: t.link, end: t.unread ? pill('tap', 'New') : html`<small class="at">${short(t.at)}</small>` }),
    empty: () => nothing(pic('chat'), 'No messages yet.', { soft: 'When you order or ask for a price, your talk with that shop shows here.' }),
    under: 'A talk you began without signing in opens only with its own link.',
  },
  shops: {
    title: 'Your shops', load: async () => (await allShops()).shops,
    row(s) { const n = bagOf(s.handle).lines.length; return rowOf(face(s), s.name, [s.city, n ? `${n} in your bag` : s.orders ? count(s.orders, 'order') : ''].filter(Boolean).join(' · '), { to: `/${s.handle}` }) },
    empty: () => nothing(pic('shop'), 'No shops yet.', { soft: "Open a shop's link from Instagram or WhatsApp. It stays here for next time." }),
  },
}
const page = c => PAGES[c.path.includes('/messages') ? 'messages' : 'shops']
export default {
  title: c => page(c).title,
  load: async c => ({ rows: await page(c).load() }),
  view(c) {
    const p = page(c), { rows } = c.data
    return html`<div class="page narrow">${way('TheZeroApp', '/account', { from: 'Account', kind: 'stays' })}${titled(p.title)}
      ${rows.length ? html`<section class="card list faces">${rows.map(p.row)}</section>` : p.empty()}${!rows.length && p.under && html`<p class="small soft">${p.under}</p>`}</div>`
  },
}

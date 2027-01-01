// The first week: the page is ready, and the few things that are missing before buyers can come. Each is one tap away.
// Then we look at the shop: what happens now, what was missing, or why we stopped it.
import { html, icon } from '../shared/html.js'
import { go, tell } from '../shared/app.js'
import { get, post } from '../shared/net.js'
import { folder, main, sign } from '../shared/pieces.js'
import { count, day, dayKey, hour, today } from '../shared/words.js'
import { path, rowOf, titled, told, way } from '../buyer/rows.js'
import { api, hoursWords, longDay, shopOf } from './shop.js'

const ENOUGH = 3                                             // buyers trust a shop with three items
/** [key, title, words, where, what stands there when it is done] */
function steps(s, items, ready) {
  const more = ENOUGH - items.length, need = key => s.missing.includes(key)
  return [
    ['item', !need('item'), 'Your first item', items[0]?.title ?? 'A photo, a name and a price', items.length ? 'items' : 'first', count(items.length, 'item')],
    ...more > 0 && items.length ? [['more', false, `Add ${more} more ${more === 1 ? 'item' : 'items'}`, 'Buyers trust a shop with three', 'items/new']] : [],
    ['money', !need('money'), 'Where money goes', s.money?.upi ?? 'Your UPI or bank', 'settings/money', `Money goes to ${s.money?.upi}`],
    ['address', !need('address'), 'Where buyers pick up', need('address') ? 'They see it only after they have paid' : s.address?.address, 'settings/address', `Pick up at ${s.address?.address}`],
    ...need('about') ? [['about', false, 'Your city and WhatsApp number', 'The number you signed in with is filled in already', 'settings/about']] : [],
    ['hours', ready, 'Days and hours', hoursWords(s), 'days', hoursWords(s)],
  ].filter(([key]) => key !== 'address' || s.handover.includes('pickup'))
}
function list(s, items, at) {
  const ready = !s.missing.length, all = steps(s, items, ready), now = all.find(([, done]) => !done)
  const link = (to, words) => html`<a class="plain-line" href="${at}/${to}">${words}</a>`
  return html`<section class="card"><h2>${ready ? 'All there' : 'Before you open'}</h2>${path(ready
    ? all.filter(x => x[5] || !x[1]).map(([, done, title, words, to, short]) => done ? ['done', link(to, short)] : ['later', link(to, title), words])
    : all.map(x => [x[1] ? 'done' : x === now ? 'now' : 'later', link(x[4], x[2]), x[3]]))}</section>
    ${ready ? main('Ask to open', { do: 'open' }) : now ? html`<a class="go" href="${at}/${now[4]}"><span><b>${now[2]}</b></span></a>` : ''}`
}
const page = (at, title, inside) => html`<div class="page narrow">${way('Today', at, { from: 'Today', kind: 'stays' })}${titled(title)}${inside}</div>`
const asked = d => dayKey(d) === today() ? `Today, ${hour(d)}` : `${day(d)}, ${hour(d)}`
const waits = (s, at) => page(at, 'We look at your shop', html`${path([['done', 'You asked to open', asked(s.check.at)], ['now', 'A person looks at it', 'Usually within a day'], ['later', 'Buyers can order', 'You get a message']])}
  <section class="card list">${rowOf(sign('tap', 'plus'), 'Add more items', '', { to: `${at}/items/new` })}${rowOf(sign('tap', 'link-simple'), 'Put the link in your profile', 'It works as soon as you open', { to: `${at}/links` })}</section>`)
const refused = (s, at) => page(at, 'One thing is missing', html`${told('needs', 'warning-circle-fill', 'We could not open it yet', `"${s.check.reason}"`)}${main('Put it right', { do: 'right' })}`)
const stopped = (s, at) => page(at, 'Your shop is stopped', html`${told('needs', 'prohibit-fill', 'Buyers cannot order now', s.stoppedWhy && `"${s.stoppedWhy}"`)}
  <p>Your orders, chats and money stay. Please finish what is open.</p><a class="go" href="${at}/orders"><span><b>Open your orders</b></span></a>`)
export default {
  title: 'Today',
  async load(c) {
    const s = await shopOf(c, true)
    if (s.status === 'suspended') return { s, items: [] }
    if (s.status !== 'draft') { setTimeout(() => go(`/${c.params.shop}`, { replace: true })); return { s, items: [] } }
    return { s, items: await get(`${api(c)}/items`) }
  },
  view({ data: { s, items }, params, ui }) {
    const at = `/${params.shop}`
    if (s.status === 'suspended') return stopped(s, at)
    if (s.status !== 'draft') return html`<div class="wait"><i class="spin"></i></div>`
    if (s.check?.status === 'waiting') return waits(s, at)
    if (s.check?.status === 'no' && !ui.right) return refused(s, at)
    return html`<div class="page mist">${titled('Today', longDay())}<div class="two"><div class="stack">
        ${folder({ kind: 'buyer', picture: 'shop', tab: 'Your page is ready' }, html`<h2 class="lines">${s.link.replace(/^https?:\/\//, '')}</h2>
            <p class="small">Only you can see it until you open.</p>`)}
        ${s.check?.status === 'no' && told('needs', 'warning-circle-fill', 'We could not open it yet', `"${s.check.reason}"`)}
        ${s.missing.includes('fssai') && html`<div class="fact told needs with-tap">${icon('warning-circle-fill')}
          <p><b>First your food licence number</b><span>The law asks for it. Without it a food shop cannot open</span></p>
          <a class="quiet" href="${at}/settings/licence">Add it</a></div>`}
        ${list(s, items, at)}</div>
      <aside class="stack"><section class="card list">${rowOf(sign('tap', 'chat-text-fill'), 'Connect Instagram', 'So questions land here', { to: `${at}/channels` })}</section></aside></div></div>`
  },
  do: { right: c => { c.ui.right = true }, open: async c => { await post(`${api(c)}/open`); await c.reload(); tell('We look at your shop now') } },
}

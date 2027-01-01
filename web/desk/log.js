// What we did and what we looked at, newest first. Nobody can change or delete a line, also not we.
import { html, icon, pic } from '../shared/html.js'
import { get, No } from '../shared/net.js'
import { sign } from '../shared/pieces.js'
import { day, dayKey, hour } from '../shared/words.js'
import { nothing, rowOf, told } from '../buyer/rows.js'
import { look, SWITCH } from './ask.js'
import { head } from './parts.js'

/** What each line says, and its sign: [words, colour, icon]. */
const DID = {
  'shop.yes': ['Opened the shop', 'money', 'storefront-fill'], 'shop.no': ['Said "not yet" to a shop', 'needs', 'hand-palm-fill'], 'shop.stop': ['Stopped a shop', 'stop', 'prohibit-fill'],
  'shop.go_on': ['Let a shop sell again', 'money', 'storefront-fill'],
  'shop.licence': ['Looked a licence up', 'money', 'shield-check-fill'], 'shop.phone': ['Saw the number of the owner', '', 'phone-fill'],
  'shop.looked': ['Looked at a shop', '', 'eye-fill'],
  'item.off': ['Took an item off', 'stop', 'tag-fill'], 'item.back': ['Allowed an item again', 'money', 'tag-fill'], 'order.looked': ['Looked at an order', '', 'eye-fill'],
  'danger.read': ['Read a message about danger', 'stop', 'warning-circle-fill'], 'danger.called': ['Did something about a danger', 'stop', 'phone-fill'],
  'danger.over': ['Ended the ringing of a danger', 'money', 'check-circle-fill'],
  'refund.again': ['Tried a refund again', 'money', 'arrow-counter-clockwise'],
  'replies.looked': ['Looked at the marked replies', '', 'eye-fill'], 'reply.seen': ['Dealt with a marked reply', 'money', 'check-circle-fill'],
  'switch.on': ['Started again', 'money', 'play-fill'], 'switch.off': ['Stopped in every shop', 'stop', 'hand-palm-fill'], 'problem.seen': ['Marked a fault as seen', '', 'wrench'],
  'desk.out': ['Ended all sign-ins', 'needs', 'sign-out'], 'desk.away': ['Took the desk away', 'stop', 'lock-simple-fill'],
}
const about = d => d?.title ?? d?.ref ?? SWITCH[d?.name] ?? d?.name?.replaceAll('_', ' ')
/** One line. On the page of a shop the day stands in it, in the log it stands over the lines. */
export function logRow(l, { shop = true } = {}) {
  const [words, kind, icon_] = DID[l.action] ?? [l.action, '', 'notebook-fill']
  return rowOf(sign(kind, icon_), words, [shop && l.shop, about(l.data), l.reason && `"${l.reason}"`, l.who, shop ? hour(l.at) : `${day(l.at)}, ${hour(l.at)}`].filter(Boolean).join(' · '), shop && l.shop ? { to: `/shops/${l.shopId}` } : {})
}
const ask = (c, before) => `/api/log?${new URLSearchParams({ ...c.query.get('shop') ? { shop: c.query.get('shop') } : {}, ...before ? { before } : {} })}`
export default {
  title: 'The log', load: c => look(ask(c)),
  view({ data: d, query }) {
    const days = Map.groupBy(d.rows, l => dayKey(l.at)), one = query.get('shop') && d.rows[0]?.shop
    return html`<div class="page">${head('The log', 'log')}<div class="two"><div class="stack">
      ${one && html`<div class="row ends"><b>Only ${one}</b><a class="plain" href="/log">See all</a></div>`}
      ${d.rows.length ? [...days].map(([k, rows]) => html`<section class="card list" data-key="${k}"><h2>${day(k)}</h2>${rows.map(l => logRow(l))}</section>`) : nothing(pic('notebook'), 'Nothing changed yet.', { soft: 'Each change you make is written here, with your reason.' })}
      ${d.more && html`<button type="button" class="quiet" data-do="more">See older ones</button>`}</div>
    <div class="stack">${told('tap', 'lock-simple-fill', '', 'Nothing here can be changed or deleted, also not by you.')}
      <form class="card" data-do="one"><label class="field"><span>One shop</span><span class="find"><input
        class="box" name="find" maxlength="80" placeholder="Name or link" autocomplete="off" inputmode="search" enterkeyhint="search">
        <button aria-label="Search">${icon('magnifying-glass')}</button></span><span class="why" role="alert"></span></label></form></div></div></div>`
  },
  do: {
    async more(c) { const next = await get(ask(c, c.data.rows.at(-1).id)); c.data.rows.push(...next.rows); c.data.more = next.more },
    /** One shop with this name: its lines. More than one: the list of shops, to choose from. */
    async one(c) {
      const find = c.values.find.trim(), { shops } = await get(`/api/shops?${new URLSearchParams({ find })}`)
      if (!find || !shops.length) throw new No('BAD_INPUT', find ? 'No shop with that name.' : 'Please write a name.', { field: 'find' })
      c.go(shops.length === 1 ? `/log?shop=${shops[0].id}` : `/shops?${new URLSearchParams({ find })}`)
    },
  },
}

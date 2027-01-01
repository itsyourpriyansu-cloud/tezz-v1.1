// The shop: what it sells, what is on the shelf, and the way to money, offers and settings.
import { html, icon, pic } from '../shared/html.js'
import { go, openSheet, tell } from '../shared/app.js'
import { del, get, put } from '../shared/net.js'
import { copy, sign, sure } from '../shared/pieces.js'
import { count, rupees } from '../shared/words.js'
import { mark, noPhoto, nothing, rowOf, switched } from '../buyer/rows.js'
import { api, shopOf } from './shop.js'

/** How an item stands on the page: [colour, words]. */
function stateOf(i, s) {
  if (!i.live) return ['', i.offWhy ? 'We took it off' : 'Not on your page']
  if (!i.sizes.length) return ['needs', 'Price on request']
  const ready = i.sizes.reduce((n, x) => n + (x.stock ?? 0), 0)
  if (i.sizes.every(x => x.stock === 0)) return ['', 'Sold out']
  return ['money', ready ? `${ready} ready` : count(Math.ceil(Math.max(1, i.noticeHours ?? s.noticeHours) / 24), 'day')]
}
const picture = (c, i) => i.photos[0] ? html`<img class="photo" src="${api(c)}/photos/${i.photos[0]}?small" loading="lazy" alt="">` : noPhoto(i.title)
function card(c, i, owner) {
  const [kind, words] = stateOf(i, c.data.shop), paise = i.sizes.length ? Math.min(...i.sizes.map(x => x.pricePaise)) : i.fromPaise, off = kind === ''
  return html`<li class="good" data-key="${i.id}">${picture(c, i)}
    ${(owner || i.sizes.some(x => x.stock !== null)) && html`<button type="button" class="round more" data-do="more" data-id="${i.id}" aria-label="More for ${i.title}">${icon('dots-three')}</button>`}
    <span class="what"><b>${mark(i.foodMark)} ${i.title}</b><span class="dot ${kind}">${words}</span></span>
    <span class="cost ${off ? 'soft' : ''}"><span class="grow">${i.sizes.length !== 1 && html`<small>From</small>`}<b class="number">${paise ? rupees(paise) : 'No price'}</b></span>
      ${owner && html`<a class="round ${off ? '' : 'pale'}" href="/${c.params.shop}/items/${i.id}" aria-label="Change ${i.title}">${icon('pencil-simple')}</a>`}</span></li>`
}
const links = (d, at, owner) => html`<section class="card list">
  ${rowOf(sign('tap', 'link-simple'), 'Shop link', d.shop.link.replace(/^https?:\/\//, ''), { tap: 'copy', end: html`<b class="does">Copy</b>` })}
  ${owner && html`${rowOf(sign('money', 'currency-inr'), 'Money', d.toCome > 0 ? `${rupees(d.toCome)} still to come` : 'What came in', { to: `${at}/money` })}
    ${rowOf(sign('needs', 'tag-fill'), 'Offers', d.offers ? `${d.offers} ${d.offers === 1 ? 'is' : 'are'} on` : 'For a festival, with or without a code', { to: `${at}/offers` })}
    ${rowOf(sign('tap', 'chart-bar-fill'), 'Your numbers', '', { to: `${at}/numbers` })}
    ${rowOf(sign('money', 'file-xls'), 'Add many from an Excel file', '', { to: `${at}/excel` })}`}
  ${rowOf(sign('', 'sliders-horizontal'), 'Settings', '', { to: `${at}/settings` })}</section>`

export default {
  title: 'Shop',
  async load(c) {
    const shop = await shopOf(c), owner = shop.role === 'owner', lessIsFine = path => owner ? get(`${api(c)}/${path}`).catch(() => undefined) : undefined
    const [items, money, offers] = await Promise.all([get(`${api(c)}/items`), lessIsFine('money'), lessIsFine('offers')])
    return { shop, items, toCome: money?.toCome.reduce((n, o) => n + o.paise, 0) ?? 0, offers: offers?.offers.filter(o => o.state === 'on').length ?? 0 }
  },
  view(c) {
    const { data: d, ui } = c, at = `/${c.params.shop}`, owner = d.shop.role === 'owner', wanted = (ui.find ?? '').trim().toLowerCase(), shown = d.items.filter(i => i.title.toLowerCase().includes(wanted))
    return html`<div class="page"><header class="head"><h1 class="grow">Shop</h1>${d.items.length > 0 && html`<button type="button" class="round raised" data-do="search" aria-label="Search" aria-expanded="${String(ui.find !== undefined)}">
        ${icon('magnifying-glass')}</button>`}${owner && html`<a class="round raised blue" href="${at}/add" aria-label="Add something">${icon('plus')}</a>`}</header>
      <div class="two"><div class="stack">${ui.find !== undefined && html`<label class="find"><span class="unseen">Search your items</span><input class="box" id="find" type="search" value="${ui.find}" placeholder="Search" data-input="find" autocomplete="off">${icon('magnifying-glass')}</label>`}
        ${!d.items.length ? nothing(pic('shop'), 'No items yet.', { soft: 'A photo, a name and a price are enough.', button: owner && html`<a class="quiet" href="${at}/items/new">Add the first item</a>` })
          : !shown.length ? nothing(pic('search'), 'Nothing matches that.') : html`<ul class="goods">${shown.map(i => card(c, i, owner))}</ul>`}</div>
        <aside class="stack">${links(d, at, owner)}</aside></div></div>`
  },
  do: {
    copy: c => copy(c.data.shop.link, tell),
    search(c) {
      c.ui.find = c.ui.find === undefined ? '' : undefined
      if (c.ui.find === '') setTimeout(() => document.getElementById('find')?.focus())
    },
    find: c => { c.ui.find = c.el.value },
    more(c) {
      const { shop } = c.data, now = () => c.data.items.find(i => i.id === c.set.id), owner = shop.role === 'owner', away = () => `${api(c)}/items/${c.set.id}`
      openSheet({
        title: now().title,
        view() {
          const i = now(), shelf = i.sizes.filter(x => x.stock !== null)
          return html`<div class="stack">${i.offWhy && html`<p class="note stop">${icon('warning')}<span>We took this off your page: ${i.offWhy}</span></p>`}
            ${shelf.length > 0 && html`<section class="card">${shelf.map(x => html`<div class="row ends" data-key="${x.id}"><span><b>${x.label === 'Standard' ? 'On the shelf' : x.label}</b>${x.label !== 'Standard' && html`<br><small>on the shelf</small>`}</span>
              <span class="count"><button type="button" class="round" data-do="shelf" data-id="${x.id}" data-add="-1" aria-label="One less">${icon('minus')}</button>
                <b class="number" aria-live="polite">${x.stock}</b>
                <button type="button" class="round" data-do="shelf" data-id="${x.id}" data-add="1" aria-label="One more">${icon('plus')}</button></span></div>`)}</section>`}
            ${owner && html`<section class="card list">${switched('live', 'Show it on my page', i.live, html`data-change="live"`)}
              ${i.live && ['live', 'paused'].includes(shop.status) && html`<a class="line" href="${shop.link}/${i.sizes.length ? `item/${i.id}` : `ask?item=${i.id}`}" target="_blank">${sign('tap', 'eye-fill')}<b class="grow">See it as a buyer</b>${icon('caret-right')}</a>`}
              ${rowOf(sign('tap', 'pencil-simple'), 'Change it', '', { to: `/${c.params.shop}/items/${i.id}` })}</section>
            <button type="button" class="quiet stop" data-do="remove">${icon('trash')}Delete it</button>`}</div>`
        },
        do: {
          async shelf(s) {
            const size = now().sizes.find(x => x.id === s.set.id)
            size.stock = (await put(`${api(c)}/sizes/${size.id}/stock`, { add: Number(s.set.add) })).stock
            c.draw()
          },
          // A size without its count keeps the count, so nothing that was sold meanwhile comes back.
          async live(s) {
            const i = now(), { offWhy, ...rest } = i
            Object.assign(i, await put(away(), { ...rest, live: s.el.checked, sizes: i.sizes.map(({ stock, ...x }) => x) }))
            c.draw()
          },
          remove: () => sure('Delete this item?', 'It leaves your page at once. Orders that are booked already stay as they are.', 'Delete', async () => { await del(away()); await go(`/${c.params.shop}/shop`, { replace: true }) }),
        },
      })
    },
  },
}

// The page of a shop: what it sells, and that it is real.
import { html, icon, pic } from '../shared/html.js'
import { note, pill, stars } from '../shared/pieces.js'
import { clockHour, count, day, HANDOVER, rupees } from '../shared/words.js'
import { readBag, shopOf } from './store.js'

export const photo = (id, small) => `/api/photos/${id}${small ? '?small' : ''}`
/** In India food with egg carries the brown mark too. The words say that it is only egg. */
export const mark = m => m && html`<span class="veg ${m === 'veg' ? 'green' : 'brown'}" role="img" aria-label="${{ veg: 'Vegetarian', egg: 'With egg', nonveg: 'Not vegetarian' }[m]}"></span>`
const WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday']
/** `sizes`: all of them, or the one that is chosen. A ready box does not make the large cake ready. */
export const ready = (shop, i, sizes = i.sizes) => sizes.length && sizes.every(s => s.stock === 0) ? ['', 'Sold out'] : sizes.some(s => s.stock > 0) ? ['money', 'Ready now']
  : !sizes.length ? ['needs', 'Ask for a price'] : ['', `Order ${hoursBefore(i.noticeHours ?? shop.noticeHours)} before`]
const hoursBefore = h => h < 48 ? count(Math.max(1, h), 'hour') : count(Math.ceil(h / 24), 'day')
export const fromPrice = i => i.sizes.length ? `${i.sizes.length > 1 ? 'From ' : ''}${rupees(Math.min(...i.sizes.map(s => s.pricePaise)))}` : i.fromPaise ? `From ${rupees(i.fromPaise)}` : 'Price on request'

const card = (shop, i) => {
  const [kind, words] = ready(shop, i)
  return html`<li><a class="good" href="${i.sizes.length ? `/${shop.handle}/item/${i.id}` : `/${shop.handle}/ask?item=${i.id}`}">
    ${i.photos[0] ? html`<img class="photo" src="${photo(i.photos[0], true)}" alt="" width="300" height="300" loading="lazy">` : html`<div class="photo"></div>`}
    <b>${mark(i.foodMark)} ${i.title}</b><span class="small number">${fromPrice(i)}</span><span>${pill(kind, words)}</span></a></li>`
}
export const bagButton = (shop, bag = readBag(shop)) => bag.count ? html`<div class="foot"><a class="go" href="/${shop.handle}/bag">
  <span>${icon('bag')}<b>Your bag, ${count(bag.count, 'thing')}, ${rupees(bag.paise)}</b></span></a></div>` : ''

export default {
  title: c => c.data.name,
  load: c => shopOf(c.params.shop),
  view({ data: s }) {
    const bag = readBag(s)
    return html`<div class="page has-foot shelf">
      ${s.cover && html`<img class="cover" src="${photo(s.cover)}" alt="" fetchpriority="high">`}
      <div class="row">${s.logo ? html`<img class="logo" src="${photo(s.logo)}" alt="">` : html`<span class="face" aria-hidden="true">${s.name[0]}</span>`}
        <div class="grow"><h1>${s.name}</h1><p class="small soft">${s.kindName}${s.city ? `, ${[s.area, s.city].filter(Boolean).join(', ')}` : ''}</p>
        ${s.stars.count > 0 && html`<p class="row small">${stars(s.stars.average)}<span>${s.stars.average} from ${count(s.stars.count, 'order')}</span></p>`}</div></div>
      ${s.about && html`<p>${s.about}</p>`}
      ${!s.takingOrders && note('needs', `${s.name} takes no new orders right now. You can still write to them.`)}
      <section class="stack"><h2>What you can order</h2>
        ${s.items.length ? html`<ul class="goods">${s.items.map(i => card(s, i))}</ul>` : html`<div class="empty">${pic('shop')}<p>Nothing is here yet.</p></div>`}</section>
      <section class="card list"><a class="line" href="/${s.handle}/ask">${icon('tag')}
        <span class="grow"><b>Something of your own?</b><small>Say what you wish for, and get a price</small></span>${icon('caret-right')}</a>
        <a class="line" href="/${s.handle}/ask?chat=1">${icon('chat-text')}<span class="grow"><b>Write to ${s.name}</b>
          <small>A person answers, not a machine</small></span>${icon('caret-right')}</a></section>
      <section class="card"><h2>Good to know</h2><ul class="stack small">
        <li class="row">${icon('clock')}<span>Open ${clockHour(s.opens)} to ${clockHour(s.closes)}${s.closedWeekdays.length ? `. Closed on ${s.closedWeekdays.map(d => WEEKDAYS[d]).join(' and ')}` : ''}</span></li>
        <li class="row">${icon('package')}<span>${s.handover.map((h, n) => n ? HANDOVER[h].toLowerCase() : HANDOVER[h]).join(', or ')}</span></li>
        <li class="row">${icon('arrow-u-up-left')}<span>${s.cancelRule}</span></li>
        ${s.fssai && html`<li class="row">${icon('check-circle')}<span>Food licence (FSSAI) ${s.fssai}</span></li>`}
        ${s.instagram && html`<li class="row">${icon('instagram-logo')}
          <a href="https://instagram.com/${s.instagram}" target="_blank" rel="noopener">${s.instagram} on Instagram</a></li>`}</ul></section>
      ${s.answers.length > 0 && html`<section class="card"><h2>Questions people ask</h2>
        <dl class="stack">${s.answers.map(a => html`<div><dt>${a.question}</dt><dd class="small">${a.answer}</dd></div>`)}</dl></section>`}
      ${s.reviews.length > 0 && html`<section class="card"><h2>What buyers say</h2><ul class="list">${s.reviews.slice(0, 5).map(r => html`<li class="stack close line">
        <span class="row ends">${stars(r.stars)}<small>${r.by}, ${day(r.at)}</small></span><p>${r.words}</p>
        ${r.reply && html`<p class="small soft"><b>${s.name}:</b> ${r.reply}</p>`}</li>`)}</ul></section>`}
      <footer class="small soft"><p>Payments go straight to ${s.name}. This page is made with TheZeroApp. <a href="/privacy">What we keep about you</a>, <a href="/orders">your orders</a></p></footer>
    </div>${bagButton(s, bag)}`
  },
}

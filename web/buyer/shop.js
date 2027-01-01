// The page of a shop: what it sells, and that it is real.
import { html, icon, pic } from '../shared/html.js'
import { tell } from '../shared/app.js'
import { whatOf } from '../shared/offer.js'
import { copy, folder, letter, sign, stars } from '../shared/pieces.js'
import { count, day, rupees } from '../shared/words.js'
import { card, openNow, photo, readyIn } from './goods.js'
import { heartTaps } from './hearts.js'
import { cancelLine, fact, nothing, strip } from './parts.js'
import { at, lastShop, ours, readBag, shopOf } from './store.js'

const where = s => [s.area, s.city].filter(Boolean).join(', ')
const offerStrip = o => strip('buyer', `${o.name}, ${whatOf(o)}`, `${o.some ? 'On some things' : 'By itself in your bag'}${o.leastPaise ? `, from ${rupees(o.leastPaise)}` : ''}, until ${day(o.until, { near: false })}`)
export const review = (s, r, small) => html`<li class="stack said-by"><div class="row">${letter(r.by, 'buyer')}<div class="grow"><b class="small">${r.by}</b>
  <p class="row">${stars(r.stars)}<small>${small ?? `${r.stars} of 5`}</small></p></div></div><p>${r.words}</p>${r.reply && html`<p class="small soft"><b>${s.name}:</b> ${r.reply}</p>`}</li>`

const hero = (s, bag) => {
  const [kind, words] = openNow(s), sells = s.items.length > 0
  return html`<section class="hero">${s.cover ? html`<img class="front" src="${photo(s.cover)}" alt="" fetchpriority="high">` : pic('gift')}
    <div class="over"><button type="button" class="round" data-do="share" aria-label="Share this shop">${icon('share-network')}</button>
      <a class="round" href="${at(s, '/bag')}" aria-label="Your bag, ${count(bag.count, 'thing')}">${icon('bag')}${bag.count > 0 && html`<b class="how-many">${bag.count}</b>`}</a></div>
    <div class="glass plate"><div class="row">${s.logo ? html`<img class="letter" src="${photo(s.logo, true)}" alt="">` : letter(s.name, 'buyer')}
        <div class="grow"><h1>${s.name}</h1><p class="small">${s.kindName}${where(s) && html` · <span class="near">${s.area ?? s.city}</span><span class="far">${where(s)}</span>`}</p></div>
        ${s.instagram && html`<a class="round insta" href="https://instagram.com/${s.instagram}" target="_blank" rel="noopener" aria-label="@${s.instagram} on Instagram">${icon('instagram-logo-fill')}</a>`}</div>
      <div class="wrap">${s.stars.count > 0 ? html`<span class="pill needs">${icon('star-fill')}${s.stars.average} · ${count(s.stars.count, 'buyer')}</span>` : html`<span class="pill tap">${icon('sparkle')}New here</span>`}
        ${(sells || kind) && html`<span class="pill ${kind}">${icon(kind ? 'clock-fill' : 'clock')}${words}</span>`}
        ${s.instagram && html`<a class="pill buyer insta" href="https://instagram.com/${s.instagram}" target="_blank" rel="noopener">${icon('instagram-logo-fill')}@${s.instagram}</a>`}</div></div></section>`
}
const search = (s, ui) => html`<div class="find"><label class="unseen" for="find">Search this shop</label><input id="find" class="box" type="text" inputmode="search" enterkeyhint="search" autocomplete="off" maxlength="60" placeholder="Search this shop" value="${ui.find ?? ''}" data-input="find">
  ${ui.find ? html`<button type="button" data-do="clear" aria-label="Clear the search">${icon('x')}</button>` : icon('magnifying-glass')}</div>`
const known = s => {
  const sent = s.items.map(i => i.courierPaise).filter(p => p !== null), least = Math.min(...sent), ready = readyIn(s)
  const rows = [['Ready in', ready], ['Delivery', s.handover.includes('courier') && sent.length ? `Courier ${new Set(sent).size > 1 ? 'from ' : ''}${rupees(least)}` : s.handover.includes('buyer_cab') && 'Send your own driver'],
    ['Collect', s.handover.includes('pickup') && (s.area ?? s.city)], ['Food licence', s.fssai]].filter(([, v]) => v)
  return html`<section class="card known"><h2>Good to know</h2>${s.about && html`<p class="small">${s.about}</p>`}<dl class="sum small">${rows.map(([k, v]) => html`<div><dt>${k}</dt><dd>${v}</dd></div>`)}</dl><hr>${cancelLine(s)}</section>`
}
const links = s => html`<section class="card list"><a class="line" href="${at(s, '/ask?chat=1')}">${sign('tap', 'chat-text')}<b class="grow">Write to ${s.name}</b>${icon('caret-right')}</a>
  ${s.answers.length > 0 && html`<details class="asked-often"><summary>${sign('tap', 'question')}<b class="grow">Questions people ask</b>${icon('caret-right')}</summary>
    <dl class="stack small">${s.answers.map(a => html`<div><dt>${a.question}</dt><dd>${a.answer}</dd></div>`)}</dl></details>`}</section>`
const wanted = s => html`<a class="plain-line" href="${at(s, '/ask')}">${folder({ kind: 'buyer', picture: 'gift', tab: '' }, html`<h2>Want something of your own?</h2><p>Send a photo and your day. The shop answers with a price. Asking is free.</p>`)}</a>`
const said = (s, ui) => html`<section class="card"><h2>What buyers say</h2><p class="small soft">Only people who ordered and paid can write here.</p>
  <ul class="stack">${s.reviews.slice(0, ui.all ? 20 : 2).map(r => review(s, r))}</ul>${s.reviews.length > 2 && !ui.all && html`<button type="button" class="plain small" data-do="all">See all ${s.reviews.length}</button>`}</section>`
/** The same words in another order are found too: "cake pista" finds the pista rose cake. */
const found = (s, words) => s.items.filter(i => { const all = `${i.title} ${i.about}`.toLowerCase(); return words.toLowerCase().split(/\s+/).every(w => all.includes(w)) })

export default {
  title: c => c.data.name, ui: () => ({}),
  wait: c => html`<div class="page full shop-wait"><div class="row"><b class="grow">${lastShop()?.handle === c.params.shop && lastShop().name}</b><span class="round">${icon('bag')}</span></div>
    <div class="bones" role="status"><span class="unseen">Opening</span><i></i><i></i></div><div class="goods">${[1, 2, 3, 4, 5, 6].map(() => html`<div class="bones"><i></i><i></i><i></i></div>`)}</div></div>`,
  load: c => shopOf(c.params.shop),
  view({ data: s, ui }) {
    const shown = ui.find?.trim() ? found(s, ui.find.trim()) : s.items
    return html`<div class="page full bars">${hero(s, readBag(s))}
      ${s.items.length > 0 && search(s, ui)}
      ${!s.takingOrders && fact('needs', 'moon-fill', 'This shop is taking a short break', 'You can look around, and order when it opens again.')}
      ${s.takingOrders && !ui.find && s.offers.map(o => offerStrip(o))}
      ${!s.items.length ? nothing(pic('shop'), 'This shop is still adding its items.')
        : !shown.length ? nothing(pic('search'), `Nothing matches that. Ask ${s.name} for it.`, { soft: 'A price costs you nothing.', button: html`<a class="quiet" href="${at(s, '/ask')}">Ask for it</a>` })
        : html`<ul class="goods" aria-label="What you can order">${shown.map(i => card(s, i))}</ul>`}
      ${s.items.length > 0 && shown.length > 0 ? html`<div class="two"><div>${wanted(s)}${s.reviews.length > 0 && said(s, ui)}</div><aside>${known(s)}${links(s)}</aside></div>` : html`${known(s)}${links(s)}`}
      <p class="small soft">Payments go straight to ${s.name}. <a class="plain" href="${ours('/privacy')}">What we keep about you</a></p>
    </div>`
  },
  do: {
    ...heartTaps,
    find: c => { c.ui.find = c.el.value; c.draw() },
    clear: c => { c.ui.find = ''; document.querySelector('#find')?.focus() },
    all: c => { c.ui.all = true },
    async share(c) { const { name, link } = c.data; if (!navigator.share) return copy(link, tell); try { await navigator.share({ title: name, url: link }) } catch { /* they closed it */ } },
  },
}

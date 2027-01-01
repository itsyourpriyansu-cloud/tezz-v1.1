// One item: what it is, when it can be ready, what to choose, and on to the day.
import { html, icon } from '../shared/html.js'
import { go, tell } from '../shared/app.js'
import { No } from '../shared/net.js'
import { whatOf } from '../shared/offer.js'
import { choose, copy, letter, note, stars } from '../shared/pieces.js'
import { count, day, month, rupees, today } from '../shared/words.js'
import { daysFrom, goesWell, putIn } from './bagged.js'
import { after, mark, offerOn, photo, place, ready, readyIn } from './goods.js'
import { heart, heartTaps } from './hearts.js'
import { cancelLine, fact, foot, line, strip, told, way } from './parts.js'
import { review } from './shop.js'
import { at, bagOf, saveBag, savedHere, shopOf } from './store.js'

const ALLERGENS = { gluten: 'Gluten', milk: 'Milk', egg: 'Egg', nuts: 'Nuts', peanuts: 'Peanuts', soy: 'Soy', sesame: 'Sesame' }
/** What the buyer has picked so far, and what it costs. */
function now({ data: { shop, item }, ui }) {
  const size = item.sizes.find(s => s.id === ui.answers.size) ?? (item.sizes.length === 1 ? item.sizes[0] : undefined),
    extra = item.choices.reduce((n, c) => n + (c.picks.find(p => p.name === ui.answers[c.key])?.extraPaise ?? 0), 0)
  const offer = offerOn(shop, item), was = (size ? size.pricePaise : Math.min(...item.sizes.map(s => s.pricePaise))) + extra, paise = after(offer, was)
  return { size, offer, was, paise, first: Math.min(paise, Math.ceil(paise * (item.advancePercent ?? shop.advancePercent) / 10_000) * 100) }
}
const shots = (i, ui) => html`<div class="shots" ${i.photos.length > 1 ? html`data-swipe` : ''}>${i.photos.length ? html`<img class="photo" src="${photo(i.photos[ui.shot])}" alt="${i.title}, photo ${ui.shot + 1}" fetchpriority="high">` : place(undefined, i.title)}
  ${i.photos.length > 1 && html`<div class="small-ones">${i.photos.slice(0, 5).map((p, n) => html`<button type="button" data-do="shot" data-n="${n}" aria-label="Photo ${n + 1}" aria-pressed="${String(n === ui.shot)}"><img src="${photo(p, true)}" alt=""></button>`)}</div><span class="which">${ui.shot + 1} of ${i.photos.length}</span>`}</div>`
const reason = (kind, sign, title, words) => html`<li><span class="sign ${kind}">${icon(sign)}</span><b>${title}</b><span>${words}</span></li>`
const reasons = (s, i, out) => html`<ul class="card reasons">
  ${i.courierPaise !== null && s.handover.includes('courier') ? reason('tap', 'package-fill', i.courierPaise ? `Courier ${rupees(i.courierPaise)}` : 'Free courier', 'or collect it free')
    : reason('tap', 'map-pin-fill', 'Collect free', s.area ?? s.city ? `in ${s.area ?? s.city}` : 'at the shop')}
  ${i.takesWords ? reason('buyer', 'text-aa', 'Your words', 'on it')
    : !out && reason('buyer', s.food ? 'cake-fill' : 'gift-fill', ...i.sizes.some(x => x.stock === null) ? ['Made for you', 'after you order'] : ['Ready now', 'no waiting'])}
  ${reason('money', 'arrow-u-up-left', 'Cancel free', 'until we start')}</ul>`
const MARKS = { veg: 'Vegetarian', egg: 'Made with egg', nonveg: 'Not vegetarian' }
const more = (s, i) => {
  const rows = [...Object.entries(i.details).map(([k, v]) => [s.detailNames[k] ?? k, v]),
    ['Ready', i.sizes.some(x => x.stock === null) && `${readyIn({ ...s, items: [i] })} after you order`], ['Food mark', MARKS[i.foodMark]]].filter(([, v]) => v)
  return html`<section class="card known"><h2>Good to know</h2><dl class="sum small">${rows.map(([k, v]) => line(k, v))}</dl>
    ${i.allergens?.length ? note('needs', html`<b>Contains</b> ${i.allergens.map(a => ALLERGENS[a]).join(', ')}`) : s.food ? note('needs', 'The shop has not said what this contains. If you are allergic to something, please write to them first.') : ''}<hr>${cancelLine(s)}</section>`
}
/** The things that go along, with a button that puts them in. */
export const along = (s, items) => items.length > 0 && html`<section class="card"><div><h2>Goes well with it</h2><p class="small soft">From the same shop, ready the same day</p></div>
  <ul class="list">${items.map(i => html`<li class="line">${place(i.photos[0], i.title, { more: 'small' })}<div class="grow"><b>${i.title}</b><small>${rupees(after(offerOn(s, i), i.sizes[0].pricePaise))}</small></div>
    <button type="button" class="quiet soft-blue small" data-do="along" data-id="${i.id}" aria-label="Add ${i.title}">${icon('plus-bold')}Add</button></li>`)}</ul></section>`
const state = (s, i, c, size, out) => {
  const few = size?.stock > 0 && size.stock <= 5
  return out ? told('tap', 'package-fill', 'Sold out', `Ask when it comes back. ${s.name} answers here.`) : html`${few && told('tap', 'package-fill', '', `${size.stock === 1 ? 'Only 1 is' : `${size.stock} are`} ready to go now. ${i.sizes.some(x => x.stock === null) ? '' : 'Then it is sold out.'}`)}
    ${savedHere().includes(i.id) && c.ui.justSaved && told('buyer', 'heart', '', 'Saved. You find it under Saved.')}
    ${!few && c.data.first && (!size || size.id === c.data.of.id) && fact('tap', 'calendar-check-fill', `${!size && i.sizes.some(x => x.stock > 0) && c.data.of.stock === null ? `${c.data.of.label}, ready` : 'Ready'} from ${day(c.data.first, { near: false })}`, `If you order today, ${day(today(), { near: false }).split('\u00a0').slice(1).join(' ')}`)}`
}

export default {
  title: c => c.data.item.title,
  ui: () => ({ answers: {}, shot: 0 }),
  async load(c) {
    const shop = await shopOf(c.params.shop), item = shop.items.find(i => i.id === c.params.id)
    if (!item) throw new No('NOT_FOUND', 'This item is no longer for sale.')
    if (!item.sizes.length) return go(at(shop, `/ask?item=${item.id}`), { replace: true })                      // it has no price yet
    const from = new URLSearchParams(location.search).get('from')          // from a message of the shop on Instagram
    if (from) saveBag(shop.handle, { ...bagOf(shop.handle), from })
    const size = item.sizes.find(s => s.stock === null) ?? item.sizes[0]
    return { shop, item, of: size, first: size.stock === 0 ? undefined : (await daysFrom(shop, [{ sizeId: size.id, quantity: 1 }], today()).catch(() => [])).find(d => d.free)?.day }
  },
  view(c) {
    const { shop: s, item: i } = c.data, { size, offer, was, paise, first } = now(c), out = ready(s, i)[1] === 'Sold out',
      open = s.takingOrders && !out, place_ = [s.area, s.city].filter(Boolean).join(', '), said = s.reviews.filter(r => r.items?.includes(i.id))
    const share = html`<button type="button" class="round" data-do="share" aria-label="Share ${i.title}">${icon('share-network')}</button>`, from = !size && html`<small>From</small>`
    return html`<form class="page full has-foot one-item" data-do="next"><div class="two parted">
      <div class="first">${way(s.name, at(s), { right: html`${share}${heart(i)}` })}${shots(i, c.ui)}</div>
      <aside>${i.stars && html`<p class="row stars-row">${stars(i.stars.average)}<b class="small">${i.stars.average}</b><small>${count(i.stars.count, 'review')}</small></p>`}
        <div class="titled"><h1>${mark(i.foodMark)} ${i.title}</h1>${i.about && html`<p>${i.about}</p>`}</div><div class="wrap wide-only">${heart(i)}${share}</div>
        <div class="row ends price-row"><p class="big-price number" aria-live="polite">${from}${rupees(paise)}</p><p>${offer ? html`<b>Was ${rupees(was)}</b><small>${rupees(first)} now${paise > first ? `, ${rupees(paise - first)} later` : ''}</small>` : html`<b>${rupees(first)} now</b>${paise > first && html`<small>${rupees(paise - first)} when it is ready</small>`}`}</p></div>
        ${offer && strip('buyer', `${offer.name}, ${whatOf(offer)}`, `Order until ${day(offer.until, { near: false })}. It is in this price`)}
        ${reasons(s, i, out)}${!s.takingOrders && told('needs', 'moon-fill', 'This shop is taking a short break', 'You can look around, and order when it opens again.')}${state(s, i, c, size, out)}
        ${!out && (i.sizes.length > 1 || i.choices.length > 0) && html`<section class="card">${i.sizes.length > 1 && choose('answers.size', 'Which one?',
            i.sizes.map(x => [x.id, `${x.label}, ${rupees(after(offer, x.pricePaise))}${x.stock === 0 ? ', sold out' : ''}`, x.stock === 0]), size?.id, { redraw: 'pick' })}
          ${i.choices.map(x => choose(`answers.${x.key}`, x.name, x.picks.map(p => [p.name, `${p.name}${p.extraPaise ? `, + ${rupees(p.extraPaise)}` : ''}`]), c.ui.answers[x.key], { redraw: 'pick' }))}</section>`}
        ${open ? foot(html`<button class="go"><span><b>Pick a day</b></span></button>`, { paise, now: first }) : foot(html`<a class="go" href="${at(s, '/ask?chat=1')}"><span><b>Ask ${s.name}</b></span></a>`)}</aside>
      <div class="rest">${more(s, i)}
        ${said.length > 0 && html`<section class="card"><div class="row ends"><h2>What buyers say</h2>${said.length > 1 && !c.ui.all && html`<button type="button" class="plain small" data-do="all">See all ${said.length}</button>`}</div>
          <ul class="stack">${said.slice(0, c.ui.all ? 20 : 1).map(r => review(s, r, `bought it in ${month(r.at).split(' ')[0]}`))}</ul></section>`}
        ${open && along(s, goesWell(s, [i]))}
        <a class="row plain-line whose-shop" href="${at(s)}">${s.logo ? html`<img class="letter" src="${photo(s.logo, true)}" alt="">` : letter(s.name, 'tap')}<span class="grow"><b>${s.name}</b><small>${s.kindName}${place_ && ` · ${place_}`}</small></span></a></div>
    </div></form>`
  },
  do: {
    heart: async c => { c.ui.justSaved = !savedHere().includes(c.data.item.id); await heartTaps.heart(c) },
    pick: c => { c.ui.answers[c.el.name.replace('answers.', '')] = c.el.value },
    shot: c => { c.ui.shot = Number(c.set.n) }, all: c => { c.ui.all = true },
    swipe: c => { const n = c.ui.shot + Number(c.set.n); if (c.data.item.photos[n]) c.ui.shot = n },
    along: c => { const i = c.data.shop.items.find(x => x.id === c.set.id); putIn(c.data.shop, i, i.sizes[0]); tell(`${i.title} is in your bag`) },
    async share(c) { const { shop, item } = c.data, url = `${shop.link}/item/${item.id}`; if (!navigator.share) return copy(url, tell); try { await navigator.share({ title: `${item.title}, ${shop.name}`, url }) } catch { /* they closed it */ } },
    next(c) {
      const { shop, item } = c.data, { size } = now(c), answers = {}
      const need = (key, question) => { throw new No('ANSWER_NEEDED', 'Please choose one. We never guess.', { field: `answers.${key}`, question }) }
      if (!size) need('size', '')
      for (const x of item.choices) { const v = c.values[`answers.${x.key}`]; if (v) answers[x.key] = v; else if (x.must) need(x.key, '') }
      putIn(shop, item, size, answers)
      c.go(at(shop, '/bag/day'))
    },
  },
}

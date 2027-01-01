// The bag: what is in it, a code, and what it costs. The day comes on the next page.
import { html, icon, pic } from '../shared/html.js'
import { tell } from '../shared/app.js'
import { count, day, rupees } from '../shared/words.js'
import { goesWell, nextDays, priceFor, putIn, store } from './bagged.js'
import { NO_CODE, openCode } from './code.js'
import { place } from './goods.js'
import { along } from './item.js'
import { fact, foot, line, minus, nothing, strip, titled, told, way } from './parts.js'
import { advanceOf, at, readBag, shopOf } from './store.js'

const GIFTS = { note: ['pencil-simple-line-fill', 'Gift note, in your words'], hide_price: ['eye-slash-fill', 'Leave the price out of the box'] }
const noticeOf = (s, l) => l.size.stock === null ? Math.max(1, Math.ceil((l.item.noticeHours ?? s.noticeHours) / 24)) : 0
/** "Name hamper takes 3 days, Photo mug 2", the slowest first. */
function why(s, lines) {
  const all = new Map(lines.map(l => [l.title, noticeOf(s, l)])), [[first, days], ...rest] = [...all].sort((a, b) => b[1] - a[1]), other = rest.find(([, n]) => n < days)
  return days ? `${first} takes ${count(days, 'day')}${other ? `, ${other[0]} ${other[1] || 'is ready now'}` : ''}` : 'It stands ready in the shop'
}
const row = (s, l) => html`<li class="bag-line" data-key="${l.key}">${place(l.item.photos[0], l.title)}<div class="stack close"><div class="row ends top-row"><b>${l.title}</b><b class="number">${rupees(l.each * l.quantity)}</b></div>
  <p class="small soft">${[l.size.label !== 'Standard' && l.size.label, ...Object.entries(l.answers).map(([k, v]) => k === 'words' ? `"${v}"` : v)].filter(Boolean).join(', ')}</p>
  <div class="row ends"><span class="stepper"><button type="button" data-do="less" data-key="${l.key}" aria-label="One less of ${l.title}" ${l.quantity === 1 ? html`disabled` : ''}>${icon('minus-bold')}</button><b class="number" aria-live="polite">${l.quantity}</b>
    <button type="button" data-do="more" data-key="${l.key}" aria-label="One more of ${l.title}">${icon('plus-bold')}</button></span><button type="button" class="bare red" data-do="out" data-key="${l.key}" aria-label="Take ${l.title} out">${icon('trash')}</button></div></div></li>`
/** What counts for this price: the offer by itself, or the code. */
export const offerLine = price => price?.savedPaise > 0 && minus(price.code ?? price.offer, price.savedPaise)
export const codeCard = price => html`<section class="card row code-in">${icon('check-circle-fill')}<div class="grow"><b>${price.code}</b><small>${rupees(price.savedPaise)} off this order</small></div><button type="button" class="bare" data-do="noCode" aria-label="Take the code out">${icon('x')}</button></section>`
const gifts = (s, bag) => {
  const asked = s.questions.filter(q => GIFTS[q.key])
  return asked.length > 0 && html`<section class="card gifts"><div><h2>Make it a gift</h2><p class="small soft">Only if you like. Nothing is ticked for you</p></div><ul class="list">${asked.map(q => html`<li><label class="tick"><input type="checkbox" name="${q.key}" data-change="gift" ${bag.more?.[q.key] !== undefined ? html`checked` : ''}>
    ${icon(GIFTS[q.key][0])}<span class="grow">${GIFTS[q.key][1]}</span><b class="small free">Free</b></label></li>`)}</ul></section>`
}
/** A code that does not fit the bag any more goes out by itself, and the page says why. */
async function askAgain(c) {
  const { shop } = c.data
  c.data.price = await priceFor(shop, readBag(shop))
  if (c.data.price?.no) { c.ui.gone = { ...c.data.price.no, bagPaise: readBag(shop).paise }; store(shop, { code: undefined }) }
}

export default {
  title: 'Your bag',
  async load(c) {
    const shop = await shopOf(c.params.shop), bag = readBag(shop)
    c.data = { shop }
    const [days] = await Promise.all([bag.lines.length ? nextDays(shop, bag.lines).catch(() => []) : [], askAgain(c)])
    return { shop, days, price: c.data.price }
  },
  view({ data: { shop: s, days, price }, ui }) {
    const bag = readBag(s), head = html`${way(s.name, at(s))}${titled('Your bag', `All from ${s.name}, on one day`)}`
    if (!bag.lines.length) return html`<div class="page">${head}${bag.gone.length > 0 && told('needs', 'warning-circle-fill', '', `${bag.gone.join(' and ')} is no longer for sale, so we took it out.`)}
      ${nothing(pic('bag'), 'Nothing in your bag yet.', { button: html`<a class="quiet" href="${at(s)}">Look around ${s.name}</a>` })}</div>`
    const total = price?.totalPaise ?? bag.paise, first = price?.advancePaise ?? Math.min(total, advanceOf(s, bag)), from = days.find(d => d.free)?.day
    return html`<div class="page has-foot"><div class="two"><div>${head}
        ${bag.gone.length > 0 && told('needs', 'warning-circle-fill', '', `${bag.gone.join(' and ')} is no longer for sale, so we took it out.`)}
        ${from ? fact('tap', 'calendar-check-fill', `All ready from ${day(from, { near: false })}`, why(s, bag.lines)) : told('needs', 'calendar-x-fill', 'No free day in the next weeks', `Ask ${s.name}, it may find a way.`)}
        <ul class="card list bag-list">${bag.lines.map(l => row(s, l))}</ul>${along(s, goesWell(s, bag.lines.map(l => l.item)))}</div>
      <aside>${gifts(s, bag)}
        ${ui.gone && strip('needs', `${ui.gone.code} was taken out`, NO_CODE[ui.gone.why](ui.gone, s, price))}
        ${price?.code ? codeCard(price) : s.codes && html`<section class="card list"><button type="button" class="line" data-do="code"><span class="sign needs">${icon('tag-fill')}</span><span class="grow"><b>I have a code</b><small>${s.name} gave it to you</small></span>${icon('caret-right')}</button></section>`}
        <section class="card"><dl class="sum small">${line(count(bag.count, 'thing'), rupees(bag.paise))}${offerLine(price)}
          ${bag.more?.note !== undefined && line('Gift note', 'Free', 'free')}</dl><hr>
          <dl class="sum">${line('Total', rupees(total), 'total')}${line('To pay now', rupees(first), 'total now')}
            ${total > first && line(bag.count > 1 ? 'When they are ready' : 'When it is ready', rupees(total - first), 'small')}</dl>
          ${s.handover.includes('courier') && html`<p class="small soft">Courier, if you want it, is chosen on the next page.</p>`}</section>
        ${foot(s.takingOrders ? html`<a class="go" href="${at(s, '/bag/day')}"><span><b>Pick a day</b></span></a>` : html`<button type="button" class="go" disabled><span><b>No new orders right now</b></span></button>`, { paise: total, now: first })}</aside></div></div>`
  },
  do: {
    more: c => change(c, 1), less: c => change(c, -1), out: c => change(c, -Infinity),
    gift(c) { const { shop } = c.data, { [c.el.name]: _, ...rest } = readBag(shop).more ?? {};
      store(shop, { more: c.el.checked ? { ...rest, [c.el.name]: c.el.name === 'hide_price' ? 'Yes' : '' } : rest }) },
    async along(c) { const i = c.data.shop.items.find(x => x.id === c.set.id); putIn(c.data.shop, i, i.sizes[0]); await c.reload() },
    code: c => { c.ui.gone = undefined; openCode(c) },
    async noCode(c) { store(c.data.shop, { code: undefined }); c.ui.gone = undefined; await askAgain(c) },
  },
}
async function change(c, by) {
  const { shop } = c.data, bag = readBag(shop), now = bag.lines.find(l => l.key === c.set.key), put = lines => store(shop, { lines, screenKey: undefined })
  if (now.size.stock !== null && now.quantity + by > now.size.stock) return tell(`Only ${now.size.stock} left`)
  const changed = l => l.key !== now.key ? l : { ...l, quantity: l.quantity + by }
  put(bag.lines.map(changed).filter(l => l.quantity > 0))
  c.ui.gone = undefined
  if (by === -Infinity) tell(`${now.title} is out`, () => put(bag.lines))
  const next = readBag(shop)
  if (next.lines.length) [c.data.days] = await Promise.all([nextDays(shop, next.lines), askAgain(c)])
}

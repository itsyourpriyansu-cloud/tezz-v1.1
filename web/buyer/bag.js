// The bag: what, when, how and who. Then the order is booked, and the next page is for paying.
import { html, icon, pic } from '../shared/html.js'
import { tell } from '../shared/app.js'
import { get, newKey, No, post } from '../shared/net.js'
import { choose, field, monthOf, monthSpan, note, send, top } from '../shared/pieces.js'
import { asked, clockHour, day, dayKey, HANDOVER, rupees, today } from '../shared/words.js'
import { photo } from './shop.js'
import { advanceOf, emptyBag, me, readBag, saveBag, saveMe, shopOf } from './store.js'

function store(c, more) {
  const { lines, handover, day: on, hour, notes, screenKey, said } = { ...readBag(c.data.shop), ...more }
  saveBag(c.data.shop.handle, { lines: lines.map(({ key, sizeId, title, quantity, answers }) => ({ key, sizeId, title, quantity, answers })), handover, day: on, hour, notes, screenKey, said })
}
const daysFor = async (shop, bag, shown) => {
  const { from, days } = monthSpan(shown)
  return new Map((await get(`/api/shop/${shop.handle}/days?from=${from}&days=${days}&bag=${bag.lines.map(l => `${l.sizeId}:${l.quantity}`).join(',')}`)).map(d => [d.day, d]))
}
const line = (s, l) => html`<li class="line" data-key="${l.key}">${l.item.photos[0] ? html`<img class="photo small" src="${photo(l.item.photos[0], true)}" alt="">` : ''}
  <div class="grow"><b>${l.title}</b>${l.size.label !== 'Standard' && html`<small>${l.size.label}</small>`}
    ${Object.entries(l.answers).map(([k, v]) => html`<small>${asked(l.item.choices.find(x => x.key === k)?.name ?? s.questions.find(q => q.key === k)?.name ?? '')} <b>${v}</b></small>`)}
    <div class="row ends"><span class="count"><button class="round" type="button" data-do="less" data-key="${l.key}"
      aria-label="One less of ${l.title}">${icon(l.quantity === 1 ? 'trash' : 'minus')}</button>
      <b class="number" aria-live="polite">${l.quantity}</b>
        <button class="round" type="button" data-do="more" data-key="${l.key}" aria-label="One more of ${l.title}">${icon('plus')}</button></span><b class="number">${rupees(l.each * l.quantity)}</b></div></div></li>`

export default {
  title: 'Your bag',
  async load(c) {
    const shop = await shopOf(c.params.shop), bag = readBag(shop)
    c.ui.month ??= bag.day && bag.day >= today() ? bag.day : today()
    const days = bag.lines.length ? await daysFor(shop, bag, c.ui.month) : new Map()
    return { shop, days }
  },
  view({ data: { shop: s, days }, ui }) {
    const bag = readBag(s), who = me(), handover = bag.handover ?? (s.handover.length === 1 ? s.handover[0] : undefined), courier = handover === 'courier'
    if (!bag.lines.length) return html`<div class="page">${top('Your bag', { back: `/${s.handle}`, under: s.name })}<div class="empty">${pic('bag')}<p>Your bag is empty.</p>
      <a class="quiet" href="/${s.handle}">See what ${s.name} makes</a></div></div>`
    const sent = courier ? Math.max(0, ...bag.lines.map(l => l.item.courierPaise ?? 0)) : 0
    const cannot = courier && bag.lines.find(l => l.item.courierPaise === null), total = bag.paise + sent, now = Math.min(total, advanceOf(s, bag, sent))
    const picked = days.get(bag.day), chosen = picked && !picked.free ? undefined : bag.day, hours = picked?.hours ?? []
    return html`<form class="page has-foot" data-do="book">${top('Your bag', { back: `/${s.handle}`, under: s.name })}
      ${bag.gone.length > 0 && note('needs', `${bag.gone.join(' and ')} is no longer for sale, so we took it out.`)}
      <ul class="card list">${bag.lines.map(l => line(s, l))}</ul>
      <section class="card">${choose('handover', 'How do you get it?', s.handover.map(h => [h, HANDOVER[h]]), handover, { redraw: 'set' })}
        ${cannot && note('stop', `${cannot.title} cannot be sent by courier.`)}
        ${courier && !cannot ? html`<div class="stack">${field('shipTo.name', 'Name on the parcel', { value: who.ship?.name ?? who.name, most: 60 })}
          ${field('shipTo.address', 'House, street and area', { value: who.ship?.address, long: true, most: 300 })}
          ${field('shipTo.city', 'City', { value: who.ship?.city, most: 60 })}
            ${field('shipTo.pincode', 'Pincode', { value: who.ship?.pincode, most: 6, more: html`inputmode="numeric" autocomplete="postal-code"` })}</div>` : ''}</section>
      <section class="card"><h2 id="day">${courier ? 'When should it leave?' : 'Which day?'}</h2>
        ${monthOf(ui.month, { chosen, info: d => { const x = days.get(d); return { off: !x?.free, label: x?.free ? 'free' : { closed: 'closed', soon: 'too soon', full: 'full' }[x?.why] } } })}
        ${!courier && chosen && html`${choose('hour', `What time on ${day(chosen)}?`, hours.map(h => [h, clockHour(h)]), bag.hour, { redraw: 'set' })}`}</section>
      <section class="card"><h2>Who is it for?</h2>${field('name', 'Your name', { value: who.name, most: 60, more: html`autocomplete="name"` })}
        ${field('phone', 'Your WhatsApp number', { value: who.phone, type: 'tel', most: 16, more: html`autocomplete="tel" inputmode="tel"`, hint: 'So the shop can reach you about this order. No adverts.' })}
        ${field('notes', 'Anything else?', { value: bag.notes, long: true, most: 1000, must: false })}</section>
      <section class="card"><h2>What it costs</h2><dl class="sum"><div><dt>Things</dt><dd>${rupees(bag.paise)}</dd></div>${courier && html`<div><dt>Courier</dt><dd>${rupees(sent)}</dd></div>`}
        <div class="total"><dt>Together</dt><dd>${rupees(total)}</dd></div>
          <div class="total"><dt>To pay now</dt><dd>${rupees(now)}</dd></div>${total > now && html`<div><dt>Later</dt><dd>${rupees(total - now)}</dd></div>`}</dl>
        <p class="small soft">${s.cancelRule}</p></section>
      <div class="foot">${send(s.takingOrders ? `Book it, pay ${rupees(now)} next` : 'No new orders right now', { off: !s.takingOrders || !!cannot })}</div></form>`
  },
  do: {
    more: c => change(c, 1), less: c => change(c, -1),
    set: c => store(c, { [c.el.name]: c.el.value }),
    async month(c) { c.data.days = await daysFor(c.data.shop, readBag(c.data.shop), c.set.to); c.ui.month = c.set.to },
    day: c => store(c, { day: c.set.day, hour: c.data.days.get(c.set.day)?.hours.includes(readBag(c.data.shop).hour) ? readBag(c.data.shop).hour : undefined }),
    async book(c) {
      const { shop } = c.data, bag = readBag(shop), v = c.values, handover = v.handover ?? bag.handover ?? shop.handover[0], courier = handover === 'courier'
      // The same again keeps its number. Something else is another order.
      const said = JSON.stringify([v, bag.lines.map(l => [l.sizeId, l.quantity, l.answers]), bag.day, bag.hour])
      const screenKey = bag.said === said && bag.screenKey || newKey()
      saveMe({ ...me(), name: v.name, phone: v.phone, ...(courier ? { ship: { name: v['shipTo.name'], address: v['shipTo.address'], city: v['shipTo.city'], pincode: v['shipTo.pincode'] } } : {}) })
      store(c, { notes: v.notes, screenKey, said })
      if (!bag.day || !c.data.days.get(bag.day)?.free) { document.querySelector('#day').scrollIntoView({ block: 'center' }); throw new No('DAY', 'Please choose a day first.') }
      if (!courier && !bag.hour) throw new No('HOUR', 'Please choose a time.', { field: 'hour' })
      const sent = courier ? Math.max(0, ...bag.lines.map(l => l.item.courierPaise ?? 0)) : 0
      try {
        const { link } = await post(`/api/shop/${shop.handle}/orders`, {
          screenKey, name: v.name, phone: v.phone, handover, day: dayKey(bag.day), ...(courier ? { shipTo: me().ship } : { hour: bag.hour }), notes: v.notes || undefined,
          items: bag.lines.map(l => ({ sizeId: l.sizeId, quantity: l.quantity, answers: l.answers })), expectedPaise: bag.paise + sent,
        })
        emptyBag(shop.handle)
        await c.go(new URL(link).pathname, { replace: true })
      } catch (err) {
        // The same key gives the same order. After a "no" the next try is a new one, because something will be different.
        if (err.code !== 'OFFLINE') store(c, { screenKey: undefined })
        if (['DAY_FULL', 'TOO_SOON', 'CLOSED_THAT_DAY', 'OUT_OF_STOCK', 'PRICE_CHANGED', 'ITEM_NOT_FOUND'].includes(err.code)) {
          c.data.shop = await shopOf(shop.handle, true)
          c.data.days = await daysFor(c.data.shop, readBag(c.data.shop), c.ui.month)
          c.draw()
        }
        throw err
      }
    },
  },
}
async function change(c, by) {
  const bag = readBag(c.data.shop), now = bag.lines.find(l => l.key === c.set.key)
  if (now.size.stock !== null && now.quantity + by > now.size.stock) return tell(`Only ${now.size.stock} left`)
  store(c, { lines: bag.lines.flatMap(l => l.key !== c.set.key ? [l] : l.quantity + by ? [{ ...l, quantity: l.quantity + by }] : []), screenKey: undefined })
  const next = readBag(c.data.shop)
  if (next.lines.length) c.data.days = await daysFor(c.data.shop, next, c.ui.month)
}

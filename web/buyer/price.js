// A price on request: waiting for it, and saying yes or no.
import { html, icon, pic } from '../shared/html.js'
import { listen } from '../shared/app.js'
import { get, No, post } from '../shared/net.js'
import { choose, field, monthOf, monthSpan, note, send, sure, top } from '../shared/pieces.js'
import { clockHour, day, HANDOVER, hour, rupees, today } from '../shared/words.js'
import { me } from './store.js'

const at = c => `/api/q/${c.params.link}`
async function loadDays(c, shown) {
  const s = monthSpan(shown)
  c.ui.days = new Map((await get(`${at(c)}/days?from=${s.from}&days=${s.days}`)).map(d => [d.day, d]))
  c.ui.month = shown
}
const SAYS = {
  asked: ['Waiting for the price', 'The shop looks at your wish. Keep this link, the price comes here.'],
  refused: ['You said no', 'Nothing was ordered.'], ended: ['This price is over', 'You can ask again at any time.'],
}

export default {
  title: 'Your price',
  async load(c) {
    const q = await get(at(c))
    if (q.status === 'sent' && !c.ui.days) { c.ui.day = q.wantedOn; await loadDays(c, q.wantedOn < today() ? today() : q.wantedOn) }
    return q
  },
  live: (c, again) => listen(`kind=quote&link=${c.params.link}`, again),
  view({ data: q, ui }) {
    const wish = html`<section class="card"><h2>What you asked for</h2><p>${q.wish}</p>
      <p class="small soft">For ${day(q.wantedOn, { near: false })}${q.photos.length ? `, with ${q.photos.length} ${q.photos.length === 1 ? 'picture' : 'pictures'}` : ''}</p></section>`
    if (q.status === 'accepted') return html`<div class="page">${top('Your price', { back: `/${q.shop.handle}`, under: q.shop.name })}<section class="card"><h2>It is an order now</h2>
      <a class="go" href="${q.order}"><span><b>See my order</b></span></a></section>${wish}</div>`
    if (q.status !== 'sent') return html`<div class="page">${top('Your price', { back: `/${q.shop.handle}`, under: q.shop.name })}<div class="empty">${pic('envelope')}
      <h2>${SAYS[q.status][0]}</h2><p class="soft">${SAYS[q.status][1]}</p>
      ${q.status === 'asked' ? '' : html`<a class="quiet" href="/${q.shop.handle}/ask">Ask again</a>`}</div>${wish}</div>`
    const courier = (ui.handover ?? q.handover[0]) === 'courier', picked = ui.days.get(ui.day), who = me(), words = q.questions.find(x => x.key === 'words')
    return html`<form class="page has-foot" data-do="yes">${top(q.title, { back: `/${q.shop.handle}`, under: q.shop.name })}
      <section class="fold buyer"><p class="tab">Your price, until ${hour(q.endsAt)} on ${day(q.endsAt)}</p><div class="top"><div class="row">${pic('tag')}
        <div><h1 class="number">${rupees(q.totalPaise)}</h1><p class="small soft">${rupees(q.advancePaise)} now, the rest later</p></div></div>${q.words && html`<p>${q.words}</p>`}</div></section>
      ${wish}<section class="card">${field('words', words.name, { most: words.max, hint: words.hint })}
        <label class="tick"><input type="checkbox" name="none" data-change="none">${words.none}</label></section>
      <section class="card">${choose('handover', 'How do you get it?', q.handover.map(h => [h, HANDOVER[h]]), ui.handover ?? q.handover[0], { redraw: 'how' })}
        ${courier && html`${field('shipTo.name', 'Name on the parcel', { value: who.ship?.name ?? who.name, most: 60 })}
          ${field('shipTo.address', 'House, street and area', { long: true, most: 300, value: who.ship?.address })}${field('shipTo.city', 'City', { most: 60, value: who.ship?.city })}
          ${field('shipTo.pincode', 'Pincode', { most: 6, value: who.ship?.pincode, more: html`inputmode="numeric"` })}`}</section>
      <section class="card"><h2>Which day?</h2>${monthOf(ui.month, { chosen: ui.day, info: d => ({ off: !ui.days.get(d)?.free }) })}
        ${!courier && ui.day && choose('hour', `What time on ${day(ui.day)}?`, (picked?.hours.length ? picked.hours : []).map(h => [h, clockHour(h)]), ui.hour, { redraw: 'time' })}</section>
      ${note('money', q.cancelRule)}<button class="quiet" type="button" data-do="no">${icon('x')}No, thank you</button>
      <div class="foot">${send(`Yes, pay ${rupees(q.advancePaise)} next`)}</div></form>`
  },
  do: {
    how: c => { c.ui.handover = c.el.value }, time: c => { c.ui.hour = c.el.value }, day: c => { c.ui.day = c.set.day; c.ui.hour = undefined }, month: c => loadDays(c, c.set.to),
    none: c => { const q = c.data.questions.find(x => x.key === 'words'); c.form.elements.words.value = c.el.checked ? q.none : ''; c.form.elements.words.readOnly = c.el.checked },
    async yes(c) {
      const v = c.values, handover = c.ui.handover ?? c.data.handover[0], courier = handover === 'courier'
      if (!courier && !c.ui.hour) throw new No('HOUR', 'Please choose a time.', { field: 'hour' })
      const shipTo = courier ? { name: v['shipTo.name'], address: v['shipTo.address'], city: v['shipTo.city'], pincode: v['shipTo.pincode'] } : undefined
      const { link } = await post(`${at(c)}/yes`, { handover, day: c.ui.day, hour: courier ? undefined : c.ui.hour, words: v.words || undefined, shipTo })
      await c.go(new URL(link).pathname, { replace: true })
    },
    no: c => sure('Say no to this price?', 'The shop hears about it. You can ask again at any time.', 'Say no', async () => { await post(`${at(c)}/no`); await c.reload() }),
  },
}

// A price on request: waiting for it, and saying yes or no.
import { html, icon, pic } from '../shared/html.js'
import { listen } from '../shared/app.js'
import { get, No, post } from '../shared/net.js'
import { choose, field, folder, send, sign, sure } from '../shared/pieces.js'
import { addDays, clockHour, day, hour, onDay, rupees, today } from '../shared/words.js'
import { slot } from './bagged.js'
import { openNow } from './goods.js'
import { row } from './order-parts.js'
import { cancelWords, dayRow, foot, line, nothing, showDay, titled, told, way } from './parts.js'
import { rowOfPrice } from './kept.js'
import { keepAsk, keepLink, me, shopOf } from './store.js'
import { askedFor, partsOf, rowsOf } from './wish.js'

const at = c => `/api/q/${c.params.link}`, long = d => day(d, { near: false }), WEEKS = 42
const GET = { pickup: 'I collect it', courier: 'By courier', buyer_cab: 'I send a driver' }
const daysFrom = (c, from) => get(`${at(c)}/days?from=${from}&days=${WEEKS}`)
const again = (q, words = 'Ask again', kind = 'go') => html`<button type="button" class="${kind}" data-do="again">${kind === 'go' ? html`<span><b>${words}</b></span>` : words}</button>`
const wide = (q, left, right) => html`<div class="page has-foot"><div class="two"><div>${way(q.shop.name, `/${q.shop.handle}`)}${left}</div><aside>${right}</aside></div></div>`

const waiting = (q, s) => wide(q, html`${folder({ kind: 'info', picture: 'envelope', tab: `Sent to ${q.shop.name}` }, html`<h2>${q.shop.name} works out your price</h2><p>${s && `${openNow(s)[1]}. `}You can close this page. Keep its link, the price comes here.</p>`)}${askedFor(q)}`,
  html`<section class="card list">${row('tap', 'chat-text-fill', `Message ${q.shop.name}`, '', `/${q.shop.handle}/ask?chat=1`)}${row('tap', 'pencil-simple-fill', 'Add something', '', `/${q.shop.handle}/ask?chat=1&add=${q.wantedOn}`)}</section>`)
const money = (q, s) => html`<section class="card"><dl class="sum">${line('Total', rupees(q.totalPaise), 'small')}${line('To pay now', rupees(q.advancePaise), 'total now')}${q.totalPaise > q.advancePaise && line('When it is ready', rupees(q.totalPaise - q.advancePaise), 'small')}</dl><hr>
  <div class="row small known-line">${sign('money', 'arrow-u-up-left')}<p>${s ? cancelWords(s.cancelHours) : q.cancelRule}</p></div></section>`
/** What the price is for: the shop's words, and what was chosen. */
const included = q => { const { text, more } = partsOf(q.wish), rows = rowsOf(more); return html`<section class="card">${q.words && html`<p class="lines">${q.words}</p>`}${q.words && rows.length > 0 && html`<hr>`}
  ${rows.length > 0 ? html`<dl class="sum small">${rows}</dl>` : !q.words && html`<p class="small soft">You asked for</p><p class="lines">${text}</p>`}</section>` }
/** What the shop has to know before it is an order. Most of it is chosen already. */
function choices(q, s, ui, days) {
  const how = ui.handover ?? q.handover[0], courier = how === 'courier', on = days.find(d => d.day === ui.day), w = q.questions.find(x => x.key === 'words'), who = me(), none = ui.words === w.none
  return html`<section class="card" id="day"><h3>Your day</h3>${days.some(d => d.free) ? dayRow(days, ui.day) : ''}
      ${!on?.free && told('needs', 'calendar-x-fill', `${long(q.wantedOn)} is full now`, days.some(d => d.free) ? 'Please pick another day.' : 'Please write to the shop.')}
      ${!courier && on?.free && choose('hour', 'What time?', on.hours.map(h => [h, s ? slot(s, on.day, h) : clockHour(h)]), ui.hour, { redraw: 'time' })}</section>
    <section class="card">${q.handover.length > 1 && choose('handover', 'How do you get it?', q.handover.map(h => [h, GET[h]]), how, { redraw: 'how' })}
      ${courier && html`${field('shipTo.name', 'Name on the parcel', { value: who.ship?.name ?? who.name, most: 60 })}${field('shipTo.address', 'Flat, street, area', { most: 300, value: who.ship?.address, more: html`autocomplete="street-address"` })}
        ${field('shipTo.city', 'City', { most: 60, value: who.ship?.city, more: html`autocomplete="address-level2"` })}${field('shipTo.pincode', 'PIN code', { most: 6, value: who.ship?.pincode, more: html`inputmode="numeric" autocomplete="postal-code"` })}`}
      <div class="stack words"><label class="field"><span>${w.name}</span>
          <input class="exact" name="words" value="${none ? '' : ui.words}" maxlength="${w.max}" placeholder="${none ? w.none : ''}" autocomplete="off" data-input="words">
          <span class="why" role="alert"></span></label>
        <button type="button" class="chip" data-do="none" aria-pressed="${String(none)}">No words, please</button><p class="small soft">We copy every letter exactly as you type it.</p></div></section>`
}
const sent = (q, s, ui, days) => html`<form class="page has-foot" data-do="yes"><div class="two"><div>${way(q.shop.name, `/${q.shop.handle}`)}
    ${folder({ kind: 'needs', picture: 'tag', tab: 'Your price is here' }, html`<h1>${rupees(q.totalPaise)} for ${q.title}</h1><p>${ui.day && `Ready ${long(ui.day)}${ui.hour ? `, ${s ? slot(s, ui.day, ui.hour) : clockHour(ui.hour)}` : ''}. `}Open until ${long(q.endsAt)}, ${hour(q.endsAt)}.</p>`)}
    ${included(q)}${choices(q, s, ui, days)}</div>
  <aside>${money(q, s)}<div class="foot"><div class="stack close-by">${send(`Say yes, pay ${rupees(q.advancePaise)}`)}<button type="button" class="quiet" data-do="no">No, thank you</button></div></div></aside></div></form>`
const ended = (q, s) => q.totalPaise ? html`<div class="page has-foot"><div class="two"><div>${way(q.shop.name, `/${q.shop.handle}`)}${told('tap', 'clock-fill', 'This price has ended', 'Ask again, your words are kept.')}
    <section class="card"><h2>${rupees(q.totalPaise)} for ${q.title}</h2><p class="small soft">It was open until ${long(q.endsAt)}, ${hour(q.endsAt)}.</p></section>${included(q)}</div><aside>${money(q, s)}${foot(again(q))}</aside></div></div>`
  : html`<div class="page has-foot"><div class="two"><div>${way(q.shop.name, `/${q.shop.handle}`)}${told('tap', 'clock-fill', `${q.shop.name} cannot do this one`, 'Nothing was ordered. You can ask for something else.')}${askedFor(q)}</div><aside>${foot(again(q))}</aside></div></div>`

export default {
  title: 'Your price',
  async load(c) {
    const q = await get(at(c)), shop = await shopOf(q.shop.handle).catch(() => undefined)
    keepLink(rowOfPrice(`/q/${c.params.link}`, q))
    if (q.status !== 'sent' || c.ui.days) return { q, shop }
    c.ui.days = await daysFrom(c, q.wantedOn > addDays(today(), WEEKS - 7) ? addDays(q.wantedOn, -7) : today())
    c.ui.day = c.ui.days.find(d => d.day === q.wantedOn)?.free ? q.wantedOn : undefined
    c.ui.words = partsOf(q.wish).more.words ?? ''
    return { q, shop }
  },
  live: (c, look) => { showDay(); return listen(`kind=quote&link=${c.params.link}`, look) },
  view({ data: { q, shop: s }, ui }) {
    if (q.status === 'sent') return sent(q, s, ui, ui.days)
    if (q.status === 'asked') return waiting(q, s)
    if (q.status === 'ended') return ended(q, s)
    return html`<div class="page narrow">${way(q.shop.name, `/${q.shop.handle}`)}${titled(q.status === 'accepted' ? 'It is an order now' : 'You said no')}
      ${q.status === 'accepted' ? html`<a class="go" href="${q.order}"><span><b>See my order</b></span></a>` : nothing(pic('envelope'), 'Nothing was ordered.', { button: again(q, 'Ask again', 'quiet') })}${askedFor(q)}</div>`
  },
  do: {
    how: c => { c.ui.handover = c.el.value }, time: c => { c.ui.hour = c.el.value }, day: c => { c.ui.day = c.set.day; c.ui.hour = undefined },
    async later(c) { c.ui.days = [...c.ui.days, ...await daysFrom(c, addDays(c.ui.days.at(-1).day, 1))] },
    words: c => { c.ui.words = c.el.value },
    none(c) { const w = c.data.q.questions.find(x => x.key === 'words'); c.ui.words = c.ui.words === w.none ? '' : w.none; document.querySelector('[name=words]').value = '' },
    again(c) { const { q } = c.data, { text, more } = partsOf(q.wish); keepAsk(q.shop.handle, { text, ...more, day: q.wantedOn }); return c.go(`/${q.shop.handle}/ask?again=1`) },
    async yes(c) {
      const v = c.values, { q } = c.data, handover = c.ui.handover ?? q.handover[0], courier = handover === 'courier', w = q.questions.find(x => x.key === 'words')
      if (!c.ui.day) { document.querySelector('#day').scrollIntoView({ block: 'center' }); throw new No('DAY', 'Please choose a day first.') }
      if (!courier && !c.ui.hour) { document.querySelector('#day').scrollIntoView({ block: 'center' }); throw new No('HOUR', `Please choose a time ${onDay(c.ui.day)}.`, { field: 'hour' }) }
      const words = c.ui.words === w.none ? w.none : v.words?.trim()
      if (!words) throw new No('ANSWER_NEEDED', 'Type the words, or tap "No words, please".', { field: 'words' })
      const shipTo = courier ? { name: v['shipTo.name'], address: v['shipTo.address'], city: v['shipTo.city'], pincode: v['shipTo.pincode'] } : undefined
      const { link } = await post(`${at(c)}/yes`, { handover, day: c.ui.day, hour: courier ? undefined : c.ui.hour, words, shipTo })
      await c.go(new URL(link).pathname, { replace: true })
    },
    no: c => sure('Say no to this price?', 'The shop hears about it. You can ask again at any time.', 'Say no', async () => { await post(`${at(c)}/no`); await c.reload() }),
  },
}

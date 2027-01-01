// "Your order": the day, how they get it, the exact words, and who it is for. Then it is booked, and the next page is for checking and paying.
import { html, icon, pic } from '../shared/html.js'
import { draw, go } from '../shared/app.js'
import { newKey, No, post } from '../shared/net.js'
import { choose, field, send } from '../shared/pieces.js'
import { addDays, clockHour, day, dayKey, rupees, today } from '../shared/words.js'
import { offerLine } from './bag.js'
import { daysFrom, itemsOf, nextDays, priceFor, sentPaise, slot, store } from './bagged.js'
import { place, readyIn } from './goods.js'
import { dayRow, foot, line, nothing, showDay, strip, switched, titled, told, way } from './parts.js'
import { advanceOf, at, emptyBag, keepPlaced, me, openMade, readBag, saveMe, shopOf } from './store.js'

const OTHER = 'Something else', SAME = 'The same day'
const GONE = ['DAY_FULL', 'TOO_SOON', 'CLOSED_THAT_DAY', 'OUT_OF_STOCK', 'PRICE_CHANGED', 'ITEM_NOT_FOUND', 'OFFER_OVER']
const long = d => day(d, { near: false })
const way_ = { pickup: () => 'I collect it, free', courier: bag => `Courier, ${rupees(sentPaise({ ...bag, handover: 'courier' }))}`, buyer_cab: () => 'I send a driver' }
const how = (s, bag) => bag.handover ?? s.handover[0]
/** The hour of the party, when they told one for the same day. */
const partyAt = bag => { const said = bag.more?.party ?? '', h = said.startsWith(SAME) && /(\d+)(?::(\d+))? ([AP])M/i.exec(said.replace(/\u00a0/g, ' ')); return h && `${String(Number(h[1]) % 12 + (/p/i.test(h[3]) ? 12 : 0)).padStart(2, '0')}:${h[2] ?? '00'}` }

const whichDay = (s, days, chosen) => html`<section class="card" id="day"><h3>When do you need it?</h3>
  ${dayRow(days, chosen)}
  ${told('tap', 'calendar-blank-fill', '', `Earliest: ${long(days.find(d => d.free).day)}. ${s.noticeHours ? `${s.name} needs ${readyIn(s)}. ` : ''}Full and closed days are not shown.`)}</section>`
const getting = (s, bag, on) => {
  const handover = how(s, bag), courier = handover === 'courier', who = me(), cannot = courier && bag.lines.find(l => l.item.courierPaise === null), area = s.area ?? s.city
  return html`<section class="card">${choose('handover', 'How do you get it?', s.handover.map(h => [h, way_[h](bag)]), handover, { redraw: 'handover' })}
    ${cannot ? told('stop', 'warning-circle-fill', '', `${cannot.title} cannot be sent by courier.`) : html`<p class="small soft">${courier ? 'The courier decides the hour.' : `${area ? `${area}. ` : ''}You see the full address after you pay.`}</p>`}
    ${courier && !cannot ? html`${field('shipTo.address', 'Flat, street, area', { value: who.ship?.address, most: 300, more: html`autocomplete="street-address" data-change="who"` })}
      ${field('shipTo.city', 'City', { value: who.ship?.city, most: 60, more: html`autocomplete="address-level2" data-change="who"` })}
      ${field('shipTo.pincode', 'PIN code', { value: who.ship?.pincode, most: 6, more: html`inputmode="numeric" autocomplete="postal-code" data-change="who"` })}` : ''}
    ${!courier && on && choose('hour', 'What time?', on.hours.map(h => [h, slot(s, on.day, h)]), bag.hour, { redraw: 'hour' })}</section>`
}
/** The words that are written on a thing, one box for each. */
const wordsOf = (q, l, several, typing) => {
  const said = l.answers.words ?? '', none = said === q.none
  return html`<div class="stack words" data-key="${l.key}"><label class="field"><span>${q.name}${several && html` <small>${l.title}</small>`}</span>
      <input class="exact" name="words.${l.key}" value="${none ? '' : said}" maxlength="${q.max}" placeholder="${none ? q.none : ''}"
        autocomplete="off" data-input="words" data-key="${l.key}"><span class="why" role="alert"></span></label>
    <button type="button" class="chip" data-do="noWords" data-key="${l.key}" aria-pressed="${String(none)}">No words, please</button>
    <p class="small soft">${typing ? `${said.length} of ${q.max} letters. ` : ''}We copy every letter exactly as you type it.</p></div>`
}
const more = (q, bag, s) => {
  const now = bag.more?.[q.key] ?? '', name = `more.${q.key}`
  if (q.ask === 'switch') return switched(name, q.name.replace('?', ''), now === 'Yes', html`data-change="switched"`)
  if (q.ask === 'hour') { const same = now.startsWith(SAME); return html`<div class="stack">${choose(name, q.name, [[SAME, SAME], ['Another day', 'Another day'], ['', 'I do not say']], same ? SAME : now, { redraw: 'picked' })}
    ${same && html`<label class="field"><span>At what hour?</span><select name="partyHour" data-change="partyHour"><option value="">Choose the hour</option>${Array.from({ length: 16 }, (_, i) => clockHour(`${String(i + 8).padStart(2, '0')}:00`)).map(h => html`<option ${now.endsWith(h) ? html`selected` : ''}>${h}</option>`)}</select></label>`}</div>` }
  if (!q.picks) return field(name, q.name, { value: now, most: q.max, more: html`data-input="typed" placeholder="${q.hint ?? ''}"` })
  const own = now && !q.picks.includes(now)
  return html`<div class="stack">${choose(name, q.name, [...q.picks.map(p => [p, p]), [OTHER, OTHER]], own ? OTHER : now, { redraw: 'picked' })}
    ${own && html`<label class="field"><span class="unseen">${q.name}</span><input name="${name}" value="${now === OTHER ? '' : now}" maxlength="${q.max}" placeholder="${q.hint ?? ''}" data-input="typed"></label>`}</div>`
}
const questions = (s, bag, ui) => {
  const q = s.questions.find(x => x.key === 'words'), lines = bag.lines.filter(l => q && l.item.takesWords), others = s.questions.filter(x => !x.must)
  return html`<section class="card">${lines.map(l => wordsOf(q, l, lines.length > 1, ui.typing === l.key))}${ui.open || bag.notes || Object.values(bag.more ?? {}).length ? html`${lines.length > 0 && html`<hr>`}${others.map(x => more(x, bag, s))}${field('notes', 'Anything else?', { value: bag.notes, long: true, most: 1000, must: false, more: html`data-input="notes"` })}`
    : html`<button type="button" class="plain" data-do="open">${icon('plus')}Add more, if you like</button><p class="small soft">${[...others.map(x => x.name.replace(/\?$/, '')), 'Anything else'].join(', ')}</p>`}</section>`
}
const sum = (s, bag, price) => {
  const sent = sentPaise(bag), total = price?.totalPaise ?? bag.paise + sent, first = price?.advancePaise ?? Math.min(total, advanceOf(s, bag, sent)), courier = how(s, bag) === 'courier'
  const on = bag.day && (courier ? `${long(bag.day)}, by courier` : `${long(bag.day)}${bag.hour ? `, ${slot(s, bag.day, bag.hour)}` : ''}`)
  return html`<section class="card"><ul class="stack">${bag.lines.map(l => html`<li class="row">${place(l.item.photos[0], l.title, { more: 'small' })}<div class="grow"><b>${l.quantity > 1 && `${l.quantity} × `}${l.title}</b>
      <small class="block">${[on, l.size.label !== 'Standard' && l.size.label, ...l.item.choices.map(x => l.answers[x.key])].filter(Boolean).join(' · ')}</small></div></li>`)}</ul><hr>
    <dl class="sum">${(sent > 0 || price?.savedPaise > 0) && line('Things', rupees(bag.paise), 'small')}${sent > 0 && line('Courier', rupees(sent), 'small')}${offerLine(price)}${line('Total', rupees(total), 'small')}${line('To pay now', rupees(first), 'total now')}</dl></section>`
}

export default {
  title: 'Your order',
  ui: () => ({}),
  async load(c) {
    const shop = await shopOf(c.params.shop), bag = readBag(shop)
    if (!bag.lines.length) return go(at(shop, '/bag'), { replace: true })
    const [days, price] = await Promise.all([nextDays(shop, bag.lines), priceFor(shop, bag)]), first = days.find(d => d.free)?.day
    // A day from last time that is not free any more goes out, and the page says why.
    if (bag.day && bag.day <= days.at(-1).day && !days.find(d => d.day === bag.day)?.free) { c.ui.was = { day: bag.day, soon: first && bag.day < first };
      store(shop, { day: undefined, hour: undefined }) }
    return { shop, days, price }
  },
  live(c) { showDay(); const again = () => draw(); addEventListener('online', again); addEventListener('offline', again);
    return () => { removeEventListener('online', again); removeEventListener('offline', again) } },
  view({ data, ui }) {
    if (!data) return ''
    const { shop: s, days, price } = data, bag = readBag(s), who = me(), head = html`${way(s.name, at(s, '/bag'))}${titled('Your order', 'Step 1 of 2')}`, first = days.find(d => d.free)?.day
    const ask = html`<a class="quiet" href="${at(s, '/ask?chat=1')}">Ask ${s.name}</a>`
    if (!first) return html`<div class="page">${head}${nothing(pic('calendar'), 'No free day in the next weeks.', { soft: 'Ask the shop, it may find a way.', button: ask })}</div>`
    const on = days.find(d => d.day === bag.day), courier = how(s, bag) === 'courier', party = partyAt(bag), late = !courier && on && bag.hour && party && party <= bag.hour
    const off = !s.takingOrders ? 'This shop takes no new orders right now' : !navigator.onLine ? 'Works again when you are online' : !on ? 'Choose a day first'
      : !courier && !bag.hour ? 'Choose a time first' : courier && bag.lines.some(l => l.item.courierPaise === null) ? 'Choose another way to get it' : ''
    return html`<form class="page has-foot" data-do="book"><div class="two"><div>${head}
        ${ui.offerGone && strip('needs', ui.offerGone.title, ui.offerGone.words)}
        ${ui.was && !ui.was.soon && !on && told('needs', 'calendar-x-fill', `${long(ui.was.day)} was just taken`, 'Your words are kept. Please pick another day.')}
        ${whichDay(s, days, bag.day)}
        ${ui.was?.soon && !on && html`<div class="stack close-by">${told('tap', 'calendar-blank-fill', '', `You asked for ${long(ui.was.day)}. The earliest is ${long(first)}.`)}<button type="button" class="quiet" data-do="day" data-day="${first}">Take ${long(first)}</button></div>`}
        ${late && told('needs', 'warning-circle-fill', 'Look at the hour', `Your party is at ${clockHour(party)}, and you collect it from ${clockHour(bag.hour)}. Is that right?`)}
        ${getting(s, bag, on)}${questions(s, bag, ui)}
        <section class="card">${field('name', 'Your name', { value: who.name, most: 60, more: html`autocomplete="name" data-change="who"` })}
          ${field('phone', 'Your phone', { value: who.phone, type: 'tel', most: 16, more: html`autocomplete="tel" inputmode="tel" data-change="who"` })}
          <p class="small soft">So the shop can reach you about this order. No account needed.</p></section></div>
      <aside>${sum(s, bag, price)}${foot(send('Check and pay', { off: !!off }), { under: off })}</aside></div></form>`
  },
  do: {
    day(c) {
      const { shop, days } = c.data, bag = readBag(shop), on = days.find(d => d.day === c.set.day)
      store(shop, { day: c.set.day, hour: on.hours.includes(bag.hour) ? bag.hour : on.hours.length === 1 ? on.hours[0] : undefined })
      c.ui.was = undefined
    },
    async later(c) { const { shop, days } = c.data; c.data.days = [...days, ...await daysFrom(shop, readBag(shop).lines, addDays(days.at(-1).day, 1))] },
    hour: c => store(c.data.shop, { hour: c.el.value }),
    async handover(c) { const { shop } = c.data; store(shop, { handover: c.el.value }); c.data.price = await priceFor(shop, readBag(shop)) },
    who: c => keepWho(c.values),
    words(c) { const { shop } = c.data, { lines } = readBag(shop); store(shop, { lines: lines.map(l => l.key === c.set.key ? { ...l, answers: { ...l.answers, words: c.el.value } } : l) });
      c.ui.typing = c.set.key; c.draw() },
    noWords(c) {
      const { shop } = c.data, { lines } = readBag(shop), none = shop.questions.find(q => q.key === 'words').none
      store(shop, { lines: lines.map(l => l.key === c.set.key ? { ...l, answers: { ...l.answers, words: l.answers.words === none ? '' : none } } : l) })
      document.querySelector(`[name="words.${CSS.escape(c.set.key)}"]`).value = ''
    },
    open: c => { c.ui.open = true },
    picked: c => keep(c, c.el.value), typed: c => keep(c, c.el.value), switched: c => keep(c, c.el.checked ? 'Yes' : ''),
    partyHour: c => store(c.data.shop, { more: { ...readBag(c.data.shop).more, party: c.el.value ? `${SAME}, ${c.el.value}` : SAME } }),
    notes: c => store(c.data.shop, { notes: c.el.value }),
    book,
  },
}
const keep = (c, v) => store(c.data.shop, { more: { ...readBag(c.data.shop).more, [c.el.name.slice(5)]: v } })
const keepWho = v => saveMe({ ...me(), name: v.name, phone: v.phone, ...'shipTo.city' in v ? { ship: { address: v['shipTo.address'], city: v['shipTo.city'], pincode: v['shipTo.pincode'] } } : {} })

async function book(c) {
  const { shop, days, price } = c.data, v = c.values, bag = readBag(shop), handover = how(shop, bag), courier = handover === 'courier', q = shop.questions.find(x => x.key === 'words')
  keepWho(v)
  if (!days.find(d => d.day === bag.day)?.free) { document.querySelector('#day').scrollIntoView({ block: 'center' }); throw new No('DAY', 'Please choose a day first.') }
  if (!courier && !bag.hour) throw new No('HOUR', 'Please choose a time.', { field: 'hour' })
  const silent = q && bag.lines.find(l => l.item.takesWords && !l.answers.words?.trim())
  if (silent) throw new No('ANSWER_NEEDED', `Type the words for the ${silent.title}, or tap "No words, please".`, { field: `words.${silent.key}` })
  // The same again keeps its number. Something else is another order.
  const order = {
    name: v.name, phone: v.phone, handover, day: dayKey(bag.day), ...courier ? { shipTo: me().ship } : { hour: bag.hour }, notes: bag.notes?.trim() || undefined, code: bag.code, from: bag.from,
    items: itemsOf(shop, bag), expectedPaise: price?.totalPaise ?? bag.paise + sentPaise(bag),
  }
  const said = JSON.stringify(order), screenKey = bag.said === said && bag.screenKey || newKey()
  store(shop, { screenKey, said })
  try {
    const { link } = await post(`/api/shop/${shop.handle}/orders`, { screenKey, ...order })
    keepPlaced(link, shop.handle)
    emptyBag(shop.handle)
    await openMade(c, link)
  } catch (err) {
    // The same key gives the same order. After a "no" the next try is a new one, because something will be different.
    // No answer, or a fault of ours: the order may be saved already, so the next tap has to be the same one.
    if (err.more?.status < 500) store(shop, { screenKey: undefined })
    if (GONE.includes(err.code)) {
      const was = price?.savedPaise > 0 && (price.code ?? price.offer)
      await shopOf(shop.handle, true)
      await c.reload()
      const now = c.data.price
      if (was && !(now?.savedPaise > 0)) { c.ui.offerGone = { title: `${was} ended`, words: `The price is now ${rupees(now?.totalPaise ?? readBag(c.data.shop).paise)}. Nothing was ordered yet.` }; if (price.code) store(shop, { code: undefined }) }
      c.draw()
    }
    throw err
  }
}

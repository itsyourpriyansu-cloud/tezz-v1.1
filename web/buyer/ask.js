// "Ask for a price", or simply a message to the shop.
import { html, icon } from '../shared/html.js'
import { keyFor, No, post } from '../shared/net.js'
import { choose, field, photoTaps, send } from '../shared/pieces.js'
import { addDays, clockHour, day, today } from '../shared/words.js'
import { daysFrom, nextDays } from './bagged.js'
import { hoursOn, place } from './goods.js'
import { path } from './order-parts.js'
import { dayRow, foot, showDay, titled, way } from './parts.js'
import { askedBefore, at, keepAsk, me, openMade, saveMe, shopOf } from './store.js'
import { wishOf } from './wish.js'
import { photoBoxes } from './wrong.js'

const MANY = ['1', '10', '25', '50'], BUDGET = ['Up to ₹3,000', '₹3,000 to ₹6,000', 'More than ₹6,000', 'I do not know']
const GET = { pickup: 'I collect it', courier: 'Courier', buyer_cab: 'I send a driver' }
const pairs = list => list.map(x => [x, x])
const you = (who, hint) => html`<section class="card">${field('name', 'Your name', { value: who.name, most: 60, more: html`autocomplete="name"` })}
  ${field('phone', 'Your phone', { value: who.phone, type: 'tel', most: 16, more: html`autocomplete="tel" inputmode="tel"` })}${hint && html`<p class="small soft">${hint}</p>`}</section>`
const wantedDay = (days, chosen) => html`<section class="card" id="day"><h3>When do you need it?</h3>
  ${days.some(d => d.free) ? html`${dayRow(days, chosen)}<p class="small soft">Not sure yet? Choose the nearest day.</p>` : html`<label class="field"><span class="unseen">The day</span><input type="date" name="day" min="${today()}" value="${chosen ?? ''}"><span class="why" role="alert"></span></label>`}</section>`
const more = (s, was) => html`<section class="card">${choose('budget', 'About how much do you want to spend?', pairs(BUDGET), was.budget)}
  ${field('words', 'Names or words', { value: was.words, most: 120 })}${field('colours', 'Colours', { value: was.colours, most: 80 })}
  ${choose('get', 'How do you get it?', pairs(s.handover.map(h => GET[h])), was.get)}</section>`

function price({ data: { shop: s, item, days }, ui }) {
  const was = ui.was
  return html`<form class="page has-foot" data-do="ask"><div class="two"><div>${way(s.name, at(s))}${titled('Ask for a price', 'Free. You decide after you see it')}
      ${wantedDay(days, ui.day)}
      <section class="card">${item && html`<div class="row">${place(item.photos[0], item.title, { more: 'small' })}<b class="grow">${item.title}</b></div><hr>`}
        ${field('wish', 'What would you like?', { value: was.text, long: true, most: 600 })}
        <div class="stack close-by"><h3>A photo helps</h3>${photoBoxes(ui.photos, 4)}<p class="small soft">Only the shop sees it.</p></div>
        ${choose('many', 'How many?', [...pairs(MANY), ['more', 'More']], ui.many, { redraw: 'many' })}
        ${ui.many === 'more' && html`<label class="field"><span class="unseen">How many?</span><input name="count" value="${was.many ?? ''}" inputmode="numeric" maxlength="6" placeholder="How many?"><span class="why" role="alert"></span></label>`}
        ${!ui.open && html`<div><button type="button" class="plain" data-do="open">${icon('plus')}Add more, if you like</button><p class="small soft">Budget, colours, words, delivery</p></div>`}</section>
      ${ui.open && more(s, was)}${you(me())}</div>
    <aside><section class="card"><h2>What happens next</h2>
        ${path([['now', 'You ask', 'Now'], ['later', 'The shop sends a price', 'It comes to your own page'], ['later', 'You say yes or no', 'Open for 48 hours']])}</section>
      ${foot(send(`Ask ${s.name}`))}</aside></div></form>`
}
function message({ data: { shop: s }, query }) {
  const about = query.get('add'), [opens, closes] = hoursOn(s, today())
  return html`<form class="page narrow has-foot" data-do="write">${way(s.name, at(s))}${titled(about ? 'Add something' : `Write to ${s.name}`, `A person answers, ${clockHour(opens)} to ${clockHour(closes)}`)}
    <section class="card">${field('text', 'Your message', { value: about ? `For my price, ${day(about, { near: false })}: ` : '', long: true, most: 2000 })}</section>${you(me(), 'So the shop can reach you. No adverts.')}${foot(send('Send'))}</form>`
}

export default {
  title: c => c.query.get('chat') ? 'Write to the shop' : 'Ask for a price',
  ui: () => ({ photos: [] }), asks: true,
  async load(c) {
    const shop = await shopOf(c.params.shop), was = c.query.get('again') ? askedBefore(shop.handle) : {}, days = c.query.get('chat') ? [] : await nextDays(shop, [])
    if (!c.ui.was) Object.assign(c.ui, { was, day: days.some(d => d.free && d.day === was.day) ? was.day : undefined,
      many: was.many && (MANY.includes(was.many) ? was.many : 'more'), open: Boolean(was.budget || was.words || was.colours || was.get) })
    return { shop, days, item: shop.items.find(i => i.id === c.query.get('item')) }
  },
  live: () => { showDay(); return () => {} },
  view: c => c.query.get('chat') ? message(c) : price(c),
  do: {
    ...photoTaps(c => `/api/shop/${c.data.shop.handle}/photos`),
    day: c => { c.ui.day = c.set.day }, many: c => { c.ui.many = c.el.value }, open: c => { c.ui.open = true },
    async later(c) { const { shop, days } = c.data; c.data.days = [...days, ...await daysFrom(shop, [], addDays(days.at(-1).day, 1))] },
    async ask(c) {
      const { name, phone, wish, count, ...v } = c.values, photos = c.ui.photos.map(p => p.id), wanted = c.ui.day ?? v.day, { handle } = c.data.shop
      saveMe({ ...me(), name, phone })
      if (!wanted) { document.querySelector('#day').scrollIntoView({ block: 'center' }); throw new No('DAY', 'Please choose a day first.', { field: 'day' }) }
      if (!wish?.trim()) throw new No('WISH', 'Please say in a few words what you would like.', { field: 'wish' })
      const what = { ...v, many: v.many === 'more' ? count : v.many }, full = wishOf(wish, what)
      const { link } = await post(`/api/shop/${handle}/prices`, { screenKey: keyFor(c.ui, name, phone, full, wanted, photos), name, phone, wish: full, day: wanted, item: c.data.item?.id, photos })
      keepAsk(handle, {})
      await openMade(c, link)
    },
    async write(c) {
      const { name, phone, text } = c.values
      saveMe({ ...me(), name, phone })
      await openMade(c, (await post(`/api/shop/${c.data.shop.handle}/chat`, { name, phone, text, key: keyFor(c.ui, name, phone, text) })).link)
    },
  },
}

// One wish: read it, see whether the day has room, and name one price.
import { html, icon } from '../shared/html.js'
import { tell } from '../shared/app.js'
import { del, get, post } from '../shared/net.js'
import { choose, field, send, sure } from '../shared/pieces.js'
import { day, hour, onDay, rupees } from '../shared/words.js'
import { line, path, titled, told, way } from '../buyer/rows.js'
import { stateOf } from './prices.js'
import { api, shopOf, toPaise } from './shop.js'

const at = c => `${api(c)}/prices/${c.params.id}`, sat = d => day(d, { near: false })
/** What the work of this wish would take, and what that day still has. */
function roomFor({ data: { shop, room }, ui }) {
  const points = ui.points ?? shop.weights[0].points, left = room ? Math.max(0, room.holds - room.used) : undefined
  return { points, left, full: room && !room.closed && points > left }
}
const first = (c, total) => { const n = Number(c.ui.percent ?? c.data.shop.advancePercent); return total > 0 && n >= 25 && n <= 100 ? `To pay first: ${rupees(Math.ceil(total * n / 10_000) * 100)}` : 'For everything, in rupees' }

function wish({ data: { q, room, shop } }, photo) {
  const [big, ...more] = q.photos, link = (p, kind) => html`<a href="${photo(p)}" target="_blank"><img class="${kind}" src="${photo(p)}" alt="Picture from the buyer"></a>`
  return html`<section class="card">${big && link(big, 'wish-photo')}${more.length > 0 && html`<div class="wrap">${more.map(p => link(p, 'photo small'))}</div>`}
    <p class="asked">"${q.wish}"</p><dl class="sum"><div class="total"><dt>Day</dt><dd>${sat(q.wantedOn)}</dd></div>
      ${room && line('That day', room.closed ? 'Closed' : `${room.used} of ${room.holds} ${shop.dayIn === 'orders' ? 'orders ' : ''}taken`)}</dl></section>`
}
const yours = c => {
  const { shop } = c.data, { points, left, full } = roomFor(c), { q, room } = c.data
  return html`<section class="card">${field('title', 'What you will make', { most: 80, hint: 'Such as: Two tier flower cake' })}
      ${field('totalPaise', 'Your price', { value: c.ui.price, hint: first(c, toPaise(c.ui.price)), more: html`inputmode="numeric" placeholder="₹" data-input="price"` })}
      ${choose('points', 'How much of your day?', shop.weights.map(w => [w.points, w.name]), points, { redraw: 'points' })}
      <details><summary class="plain">${icon('plus')}Another part first, or a few words</summary><div class="stack">
        ${field('advancePercent', 'How much is paid first, in percent', { value: c.ui.percent ?? shop.advancePercent, type: 'number', more: html`min="25" max="100" inputmode="numeric" data-input="percent"` })}
        ${field('words', 'A few words to the buyer', { long: true, most: 500, must: false })}</div></details>
      <p class="small soft">Open for 2 days. The day is kept only after ${q.buyer} has paid.</p></section>
    ${room?.closed ? told('needs', 'warning-circle-fill', `You are closed on ${sat(q.wantedOn)}`, 'Please write to them about another day before you send a price.')
      : full && told('needs', 'warning-circle-fill', left ? `${sat(q.wantedOn)} has room for ${left} more` : `${sat(q.wantedOn)} is full`, `This needs ${points}. You can send the price all the same, or write to them about another day.`)}`
}
/** What happens with a price that was sent. */
function sent(c) {
  const { q } = c.data, owner = c.data.shop.role === 'owner', over = stateOf(q)[1] === 'Over', open = q.status === 'sent' && !over
  return html`<section class="card">${q.title && html`<h2>${q.title}</h2>`}${q.totalPaise && html`<dl class="sum"><div class="total"><dt>Price</dt><dd>${rupees(q.totalPaise)}</dd></div>${line('Paid first', rupees(q.advancePaise))}</dl>`}${q.words && html`<p class="asked">${q.words}</p>`}</section>
    <section class="card">${path([...q.sentAt ? [['done', 'Price sent', `${day(q.sentAt)}, ${hour(q.sentAt)}`]] : [],
      ...open ? [['now', `${q.buyer} decides`, `Open until ${sat(q.endsAt)}, ${hour(q.endsAt)}`], ['later', 'The order comes by itself', owner ? `After ${q.buyer} pays ${rupees(q.advancePaise)}` : `After ${q.buyer} pays`]]
        : q.status === 'accepted' ? [['done', `${q.buyer} said yes`, 'It stands in your orders']] : q.status === 'refused' ? [['done', `${q.buyer} said no`]] : [['done', 'It is over', `${q.buyer} can ask again`]]])}</section>`
}

export default {
  title: 'A price', asks: true,
  async load(c) {
    const [shop, q] = await Promise.all([shopOf(c), get(at(c))])
    const room = q.status === 'asked' ? await get(`${api(c)}/plan/month?from=${q.wantedOn}&days=1`).then(m => m.days[0]).catch(() => undefined) : undefined      // a day that is over has no plan
    return { shop, q, room }
  },
  view(c) {
    const { q, shop } = c.data, owner = shop.role === 'owner', asked = q.status === 'asked', back = `/${c.params.shop}/prices`, can = asked && owner
    const inside = html`${way(q.buyer, back, { from: 'Prices' })}${titled(q.title ?? 'What would it cost?')}<div class="two"><div class="stack">${wish(c, p => `${api(c)}/photos/${p}`)}${can ? yours(c) : asked ? html`<p class="soft">Only the owner can name a price.</p>` : sent(c)}</div>
      <div class="stack">${asked && told('money', 'shield-check-fill', '', `${q.buyer} pays nothing before saying yes.`)}
        ${asked && !q.hears && told('needs', 'warning-circle-fill', `${q.buyer} gets no messages from us`, 'They see your price only when they open their page again. Please call them.')}
        ${q.chat && html`<a class="quiet" href="/${c.params.shop}/inbox/${q.chat}">Write to ${q.buyer}</a>`}
        ${can ? html`<div class="foot"><div class="stack">${send('Send the price')}<button type="button" class="quiet" data-do="no">I cannot make this</button></div></div>`
      : owner && q.status === 'sent' && stateOf(q)[1] !== 'Over' && html`<button type="button" class="quiet stop" data-do="no">Take the price back</button>`}</div></div>`
    return can ? html`<form class="page has-foot" data-do="send">${inside}</form>` : html`<div class="page">${inside}</div>`
  },
  do: {
    points: c => { c.ui.points = Number(c.el.value) },
    price: c => { c.ui.price = c.el.value },
    percent: c => { c.ui.percent = c.el.value },
    async send(c) {
      const v = c.values
      Object.assign(c.data.q, await post(at(c), { title: v.title, totalPaise: toPaise(v.totalPaise), advancePercent: Number(v.advancePercent), points: Number(v.points), words: v.words || undefined }))
      c.data.room = undefined
      scrollTo(0, 0)
      tell(c.data.q.hears ? `${c.data.q.buyer} gets your price` : `Your price stands on their page. Please call ${c.data.q.buyer}`)
    },
    no: c => sure('No price for this wish?', 'The buyer sees that it is over, and can ask again.', 'End it', async () => { await del(at(c)); await c.go(`/${c.params.shop}/prices`) }),
  },
}

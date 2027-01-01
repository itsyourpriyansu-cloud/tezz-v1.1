// One order behind its private link: what comes next, paying, and every question between buyer and shop.
import { html, icon } from '../shared/html.js'
import { listen, tell } from '../shared/app.js'
import { del, get, post } from '../shared/net.js'
import { copy, field, folder, stars } from '../shared/pieces.js'
import { day, hour, hours, onDay, rupees, today, when, within } from '../shared/words.js'
import { shareDriver } from './driver.js'
import { act, askUpdates, cancelSheet, changeSheet, designNo } from './order-do.js'
import { answer, answersOf, api, changes, driverRow, getsIt, help, money, path, row, sameHour, shopHours, updates, wentTo, where, wordsOf, yours } from './order-parts.js'
import { foot, line, told, titled, way } from './parts.js'
import { isPaying, payPage } from './pay.js'
import { rowOfOrder } from './kept.js'
import { keepLink, shopOf } from './store.js'

const weekday = d => new Date(d).toLocaleDateString('en-GB', { weekday: 'long', timeZone: 'Asia/Kolkata' }), long = d => day(d, { near: false })
const BACK = {
  cancelled: 'because the order was cancelled', too_late: 'because it came too late', other_amount: 'because it was another amount', paid_twice: 'because it was paid twice',
  not_collected: 'because it was not collected', part: 'as agreed with the shop',
}
const back = o => way(o.shop.name, `/${o.shop.handle}`)
const wide = (o, left, right, { mist = false, feet = '' } = {}) => html`<div class="page ${mist ? 'mist' : ''} ${feet ? 'has-foot' : ''}"><div class="two"><div>${back(o)}${left}</div><aside>${right}${feet}</aside></div></div>`
const write = o => html`<button type="button" class="plain middle" data-do="chat">Write to ${o.shop.name}</button>`
/** Money that went back while the order goes on. */
const refunds = o => o.refunds.map(r => told(r.status === 'failed' ? 'needs' : 'money', 'arrow-u-up-left', '', `${rupees(r.paise)} ${r.status === 'sent' ? `went back to you ${onDay(r.sentAt)}` : 'is going back to you'}${BACK[r.why] ? `, ${BACK[r.why]}` : ''}.${r.status === 'sent' ? ' Your bank may need some days to show it.' : ''}`))
const beingChecked = o => o.paymentBeingChecked && told('tap', 'clock-fill', '', `${o.shop.name} is looking for your payment in the bank app. Please do not pay again.`)
const side = (c, s) => html`${yours(c, s)}${changes(c.data.order)}${updates(c.data.order)}${help(c, s)}`

const askedDate = (c, o, s) => {
  const q = o.questions.date, [dayName, oldName] = [weekday(q.due), weekday(o.due)], courier = o.handover === 'courier', same = dayName === oldName
  return wide(o, html`${folder({ kind: 'needs', picture: 'calendar', tab: `${o.shop.name} asks` }, html`<h1>Can it be ${dayName}, ${long(q.due).split('\u00a0').slice(1).join('\u00a0')}?</h1>${!courier && html`<p>${hours(q.due, q.until)}${sameHour(o, q) ? ', the same hour' : ''}.</p>`}`)}
      <section class="card"><dl class="sum">${line('Now', when(o), 'total')}${line('Asked for', when({ ...o, due: q.due, until: q.until }), 'small')}</dl>${q.reason && html`<hr><p class="small soft">Why</p><p>"${q.reason}"</p>`}</section>
      <div class="both">${answer('money', 'check-circle-fill', same ? 'Yes, that day' : `Yes, ${dayName}`, 'dateYes', q.id)}${q.canCancel ? answer('stop', 'x-circle-fill', 'No, cancel it', 'dateCancel', q.id) : answer('tap', 'arrow-u-up-left', same ? 'No, keep mine' : `No, keep ${oldName}`, 'dateNo', q.id)}</div>
      ${q.canCancel && html`<button type="button" class="plain middle" data-do="dateNo" data-id="${q.id}">No, keep ${same ? 'my day' : oldName}</button>`}${write(o)}`,
  html`${told('money', 'shield-check-fill', '', `${q.canCancel && o.money.paidPaise > 0 ? `If you cancel it, all ${rupees(o.money.paidPaise)} goes back to you. ` : ''}If you do not answer, ${same ? 'your day' : oldName} stays. This question ends ${within(day(q.endsAt))} at ${hour(q.endsAt)}.`)}${yours(c, s)}`)
}
const askedPrice = (c, o, s) => {
  const q = o.questions.price, paid = o.money.paidPaise + o.money.cashPaise
  return wide(o, html`${folder({ kind: 'needs', picture: 'tag', tab: `${o.shop.name} asks` }, html`<h1>A new price: ${rupees(q.totalPaise)}</h1><p>Until now it is ${rupees(o.money.totalPaise)}.</p>`)}
      <section class="card"><dl class="sum">${line('New price', rupees(q.totalPaise), 'total')}${line('Already paid', rupees(paid), 'small')}${line('When it is ready', rupees(Math.max(0, q.totalPaise - paid)), 'small')}${line('Day', `Still ${within(when(o))}`, 'small')}</dl>${q.reason && html`<hr><p class="small soft">Why</p><p>"${q.reason}"</p>`}</section>
      ${told('needs', 'tag-fill', '', 'Nothing changes until you say yes.')}
      <div class="both">${answer('money', 'check-circle-fill', `Yes, ${rupees(q.totalPaise)}`, 'priceYes', q.id)}${answer('tap', 'arrow-u-up-left', `No, keep ${rupees(o.money.totalPaise)}`, 'priceNo', q.id)}</div>${write(o)}`, yours(c, s))
}
/** One last look at the words, before the work begins. */
const check = (c, o, s) => {
  const words = wordsOf(o, s), photo = o.items.find(i => i.photo)?.photo, said = c.ui.checked
  return html`<div class="page has-foot"><div class="two"><div>${back(o)}${titled(said ? 'All right, we make it like this' : 'Please check your order', `${o.shop.name} starts soon`)}
      ${words.length > 0 && html`<section class="card exactly"><p class="small soft">The words on it, letter by letter</p>${words.map(w => html`<p class="large">${w}</p>`)}</section>`}
      <section class="card"><dl class="sum small">${line('Day', long(o.due))}${o.handover !== 'courier' && line('Time', hours(o.due, o.until))}
        ${words.length || o.items.length > 1 ? '' : line('Item', o.items[0]?.title)}
          ${answersOf(o, s, false).map(([k, v]) => line(k.replace(/\?$/, ''), v))}${line('You get it', getsIt(o, s))}</dl></section>
      ${photo && html`<img class="photo wide-photo" src="/api/photos/${photo}" alt="">`}</div>
    <aside>${said ? told('money', 'check-circle-fill', '', `You said "All right" today at ${hour(said)}. ${o.shop.name} has it.`) : told('tap', 'clock-fill', '', 'No answer? Then we make it as written here.')}
      ${said ? html`<button type="button" class="quiet" data-do="seen">See my order</button>` : html`<div class="foot"><div class="stack close-by"><button type="button" class="go" data-do="allRight"><span><b>All right</b></span></button><button type="button" class="quiet" data-do="change">Change something</button></div></div>`}</aside></div></div>`
}
const booked = (c, o, s) => {
  const d = o.questions.design, next = !o.updates && !c.ui.checked && !o.story?.some(x => x.kind === 'checked') && new Date(o.due) - Date.now() > 2 * 86_400_000
  return wide(o, html`${d ? html`<section class="card"><h2>Is it right like this?</h2><img class="photo wide-photo" src="${api(c)}/photos/${d.photo}" alt="The design">${d.words && html`<p>${d.words}</p>`}<p class="small soft">${o.shop.name} starts after your yes. Cancelling stays free until then.</p>
      <div class="both">${answer('money', 'check-circle-fill', 'Yes, make it', 'designYes', d.id)}${answer('tap', 'arrow-u-up-left', 'Change it', 'designNo', d.id)}</div></section>`
    : folder({ kind: 'buyer', picture: 'gift', tab: 'You are booked' }, html`<h1>${when(o)}</h1><p>${o.shop.name} makes your order.</p>`)}
    ${beingChecked(o)}${refunds(o)}${where(c, s)}${o.handover === 'buyer_cab' && driverRow(o)}
    ${o.updates ? told('tap', 'bell-fill', '', 'We remind you two days before. You read the words once more then.') : next && told('tap', 'bell-fill', '', 'Look here again two days before. You read the words once more then.')}`, side(c, s), { mist: true })
}
/** Where it is now, step after step. */
const steps = o => {
  const on = state => wentTo(o, state), last = o.handover === 'courier' ? 'Sent' : 'Collected', all = [['confirmed', 'Booked'], ['in_progress', 'Being made'],
    ['ready', o.handover === 'courier' ? 'Packed' : 'Ready'], ['handed_over', last]].filter(([state]) => state !== 'in_progress' || on(state) || o.state === 'confirmed')
  const now = all.findIndex(([state]) => state === o.state), end = o.state === 'handed_over'
  return html`<section class="card">${path(all.map(([state, title], i) => [i < now || end ? 'done' : i === now ? 'now' : 'later', i === now && !end ? o.stage : title, on(state) ? `${i === now && !end ? 'Since ' : ''}${long(on(state))}${state === 'handed_over' ? `, ${hour(on(state))}` : ''}` : state === 'ready' ? `For ${when(o)}` : '']))}</section>`
}
const made = (c, o, s) => wide(o, html`${folder({ kind: 'info', picture: 'gift', tab: o.stage }, html`<h1>On time for ${long(o.due)}</h1><p>${o.handover === 'courier' ? 'Then it goes to the courier' : `${hours(o.due, o.until)}${s?.area ?? s?.city ? `, ${s.area ?? s.city}` : ''}`}. Nothing to do now.</p>`)}
  ${beingChecked(o)}${refunds(o)}${steps(o)}${o.handover === 'buyer_cab' && where(c, s)}`, side(c, s))

const ready = (c, o, s) => {
  const photo = o.story?.findLast(x => x.kind === 'photo' && x.photo)?.photo, courier = o.handover === 'courier', left = o.money.leftPaise > 0
  const late = o.code && new Date(o.until) < Date.now(), closes = s?.dayNow?.closes ?? s?.closes
  if (o.code) return wide(o, html`${late && told('needs', 'clock-fill', long(o.due) === long(today()) && closes ? `Your order is waiting until ${hour(`${today()}T${closes}:00+05:30`)}` : 'Your order is still waiting', 'After that the shop decides what happens with your money.')}
      ${folder({ kind: 'buyer', picture: 'key', tab: 'Your code. Say it when you collect' }, html`<h1 class="code">${[...o.code].join(' ')}</h1><p>Not even the shop can see it.</p>`)}${refunds(o)}${where(c, s, true)}${driverRow(o)}`, side(c, s))
  return wide(o, html`${photo && html`<img class="photo made" src="${api(c)}/photos/${photo}" alt="Your order, ready">`}${folder({ kind: 'buyer', picture: 'ribbon', tab: courier ? 'It is packed' : 'It is ready' }, html`<h2>${courier ? `It leaves on ${long(o.due)}` : `Collect it ${within(when(o))}`}</h2>`)}
    ${beingChecked(o)}${refunds(o)}`,
  html`<section class="card">${money(o, c, left ? courier ? 'It goes to the courier after this.' : 'You get your pickup code after this.' : courier ? 'Nothing left to pay.' : 'Nothing left to pay. Your pickup code is ready.')}</section>
    ${where(c, s)}${changes(o)}${updates(o)}${help(c, s)}`, { mist: true, feet: o.can.pay && left ? foot(html`<button type="button" class="go" data-do="bill"><span><b>Pay the rest, ${rupees(o.money.leftPaise)}</b></span></button>`) : '' })
}
const PRAISE = ['On time', 'Well packed', 'Looks like the photo']
const again = (o, s) => { const item = s?.items.find(i => i.title === o.items[0]?.title.split(', ')[0]); return html`<a class="plain-line" href="/${o.shop.handle}${item ? `/item/${item.id}` : ''}">${folder({ kind: 'buyer', picture: 'star' }, html`<h2>Order it again</h2><p>The same once more, new words and day.</p>`)}</a>` }
const wrong = (c, o) => o.can.report && html`<section class="card list">${row('stop', 'warning-circle-fill', 'Something is wrong', 'Tell the shop within 24 hours', `/o/${c.params.link}/wrong`)}</section>`
/** In their hands, or with the courier. */
const given = (c, o, s) => {
  const courier = o.handover === 'courier', at = wentTo(o, 'handed_over') ?? o.since, name = o.items[0]?.title ?? 'Your order'
  if (courier && !c.ui.how && !o.review) return wide(o, html`${folder({ kind: 'info', picture: 'parcel', tab: 'On its way' }, html`<h1>Left the shop on ${long(at)}</h1><p>The courier decides the day it arrives.</p>`)}${refunds(o)}
      ${o.tracking && html`<section class="card"><dl class="sum small">${line('Parcel number', o.tracking)}</dl><button type="button" class="quiet" data-do="copyNumber">Copy the number</button></section>`}${steps(o)}`,
  html`${yours(c, s)}${o.can.review && html`<section class="card list">${row('needs', 'star-fill', 'How was it?', 'When it is with you', 'how')}</section>`}${help(c, s)}`)
  const picked = c.ui.praise ?? [], choices = [...wordsOf(o, s).length ? ['Exact words'] : [], ...PRAISE]
  const stand = html`${refunds(o)}${again(o, s)}${c.ui.see ? html`${yours(c, s)}${help(c, s)}` : html`${wrong(c, o)}<button type="button" class="plain middle" data-do="see">See my order</button>`}`
  const note = told('money', 'check-circle-fill', '', courier ? `Left the shop on ${long(at)}.` : `Collected ${within(day(at))} at ${hour(at)}. Enjoy it.`)
  if (!o.can.review) return html`<div class="page narrow mist">${back(o)}${titled(o.review ? 'Thank you' : 'We hope you love it', o.review && `${o.shop.name} reads this`)}${o.review ? '' : note}
      ${o.review && html`<section class="card">${stars(o.review.stars)}${o.review.words && html`<p>${o.review.words}</p>`}<p class="small soft">Shown in the shop with your first name.</p>${o.review.reply && html`<hr><p class="small"><b>${o.shop.name}:</b> ${o.review.reply}</p>`}</section>`}${stand}</div>`
  return html`<form class="page narrow mist ${c.ui.stars ? 'has-foot' : ''}" data-do="review">${back(o)}${titled('How was it?', `${name}, for ${long(o.due)}`)}${note}
      <section class="card how"><div class="stars" role="group" aria-label="Stars">${[1, 2, 3, 4, 5].map(n => html`<button type="button" data-do="star" data-n="${n}" aria-label="${n} of 5 stars" aria-pressed="${String(n === c.ui.stars)}" class="${n <= (c.ui.stars ?? 0) ? '' : 'off'}">${icon(n <= (c.ui.stars ?? 0) ? 'star-fill' : 'star')}</button>`)}</div>
        ${c.ui.stars && html`<div class="wrap">${choices.map(p => html`<button type="button" class="chip buyer" data-do="praise" data-say="${p}" aria-pressed="${String(picked.includes(p))}">${p}</button>`)}</div><label class="field"><span class="unseen">Say more, if you like</span><textarea name="words" maxlength="900" placeholder="Say more, if you like"></textarea><span class="why" role="alert"></span></label>`}</section>
      ${stand}${c.ui.stars && foot(html`<button class="go"><span><b>Send</b></span></button>`)}</form>`
}
const cancelled = (c, o, s) => {
  const r = o.refunds.at(-1), all = o.refunds.reduce((n, x) => n + x.paise, 0), home = o.refunds.length > 0 && o.refunds.every(x => x.status === 'sent')
  return html`<div class="page narrow">${back(o)}${titled(home ? `${rupees(all)} is back` : 'Cancelled')}
    ${path([['done', 'Cancelled', `${long(o.since)}, ${hour(o.since)}`], ...!r ? [] : home ? [['done', `${rupees(all)} returned to you`, long(r.sentAt)]] : [['now', `${rupees(all)} is on its way back`, 'To the same account'], ['later', 'In your bank', 'May take a few days']]])}
    ${o.cancelReason && html`<p class="small soft">${o.cancelReason}</p>`}<a class="quiet" href="/${o.shop.handle}">Look around ${o.shop.name}</a>${c.ui.see ? yours(c, s) : html`<button type="button" class="plain middle" data-do="see">See the order</button>`}</div>`
}
function view(c) {
  const { order: o, shop: s } = c.data, q = o.questions
  if (o.state === 'cancelled') return cancelled(c, o, s)
  if (isPaying(o, c)) return payPage(c, s)
  if (o.state === 'handed_over') return given(c, o, s)
  if (q.date) return askedDate(c, o, s)
  if (q.price) return askedPrice(c, o, s)
  if (!q.design && (o.can.check || c.ui.checked) && !c.ui.seen) return check(c, o, s)
  return o.state === 'ready' ? ready(c, o, s) : o.state === 'in_progress' ? made(c, o, s) : booked(c, o, s)
}

export default {
  title: c => c.data?.order ? `Order ${c.data.order.ref}` : 'Your order',
  // The opening hours and the names of the questions are the shop's. An order shows without them too.
  async load(c) { const order = await get(api(c)); keepLink(rowOfOrder(`/o/${c.params.link}`, order)); return { order, shop: await shopOf(order.shop.handle).catch(() => undefined) } },
  live: (c, again_) => listen(`kind=order&link=${c.params.link}`, again_),
  view,
  do: {
    ...payPage.do,
    chat: async c => c.go((await post(`${api(c)}/chat`)).link),
    dateYes: act('date', c => ({ question: c.set.id, answer: 'yes' })), dateNo: act('date', c => ({ question: c.set.id, answer: 'no' })), dateCancel: c => cancelSheet(c, c.set.id),
    priceYes: act('price', c => ({ question: c.set.id, yes: true })), priceNo: act('price', c => ({ question: c.set.id, yes: false })),
    designYes: act('design', c => ({ design: Number(c.set.id), yes: true })), designNo,
    async allRight(c) { await act('all-right', {})(c); c.ui.checked = new Date().toISOString() },
    seen: c => { c.ui.seen = true }, how: c => { c.ui.how = true },
    star: c => { c.ui.stars = Number(c.set.n) },
    praise: c => { const now = c.ui.praise ?? []; c.ui.praise = now.includes(c.set.say) ? now.filter(p => p !== c.set.say) : [...now, c.set.say] },
    review: act('review', c => ({ stars: c.ui.stars, words: [...(c.ui.praise ?? []).map(p => `${p}.`), c.values.words?.trim()].filter(Boolean).join(' ') || undefined })),
    cancel: c => cancelSheet(c), change: changeSheet, askCode: askUpdates,
    noUpdates: async c => { c.data.order = await del(`${api(c)}/updates`) },
    driver: async c => shareDriver((await post(`${api(c)}/driver`)).link, c.data.order.shop.name),
    copyPlace: c => copy([c.data.order.shop.name, c.data.order.address.address].join(', '), tell), copyNumber: c => copy(c.data.order.tracking, tell),
  },
}

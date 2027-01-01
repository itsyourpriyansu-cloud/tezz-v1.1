// One order from the shop's side: what was agreed, what to do next, and what to ask the buyer. The calendar stands beside it on a wide screen.
import { html, icon, pic } from '../shared/html.js'
import { openSheet, tell } from '../shared/app.js'
import { del, get, post } from '../shared/net.js'
import { bones, note, pill, sign, stars, top } from '../shared/pieces.js'
import { ago, asked, COMES, day, dayKey, hour, hours, rupees, today, when, within } from '../shared/words.js'
import { beside, madeIcon, outIcon, taskLine } from './calendar.js'
import { weekPlan } from './days.js'
import { addSheet, daySheet, moveSheet, pinWork, tickTask } from './days-do.js'
import { act, askedSheet, backPart, cashSheet, dateSheet, endIt, handSheet, money, photoSheet, priceSheet, replySheet, unheard } from './order-do.js'
import { STATE } from './orders.js'
import { api, shopOf } from './shop.js'
import { tick } from './today.js'

const STORY = {
  cash: d => `Cash ${d.paise ? rupees(d.paise) : ''}`, date_agreed: d => `New date, agreed: ${day(d.to)}`, date_asked: d => `Asked for ${day(d.to)}`, date_back: () => 'Question about a new date taken back', date_yes: () => 'Yes to the new date', date_no: () => 'Keeps the old date',
  date_cancel: () => 'Cancelled instead of a new date', design: d => `Design shown${d.words ? `: ${d.words}` : ''}`, design_yes: () => 'Design is right', design_no: d => `Design should change${d.words ? `: ${d.words}` : ''}`,
  photo: () => 'Photo of the finished order', price_asked: d => `Asked for a new price${d.paise ? `: ${rupees(d.paise)}` : ''}`, price_yes: () => 'Yes to the new price', price_no: () => 'Keeps the old price',
  change_yes: d => `Your yes: ${d.becomes ?? 'the new time'}`, change_no: () => 'Your no to a change', checked: () => 'Looked at everything, all right', problem: d => `Something is wrong: ${d.words ?? ''}`, ill: d => `Somebody feels ill: ${d.words ?? ''}`,
  part_back: d => `Money back ${d.paise ? rupees(d.paise) : ''}`, rest_paid: () => 'Paid the rest', words: d => `New words: ${d.becomes ?? ''}`, state: d => STATE[d.to] ?? 'Changed', no_code: () => 'Handed over without the code. The owner knows the person',
}
const WHO = { shop: 'Shop', buyer: 'Buyer', app: 'App', desk: 'Our team' }, WORKING = ['confirmed', 'in_progress'], LIVE = [...WORKING, 'ready']
const last = (o, ...kinds) => o.story.findLast(e => kinds.includes(e.kind)), stamp = d => `${within(day(d))}, ${hour(d)}`
const look = c => c.query.get('look'), to = (c, part = '') => `/${c.params.shop}/orders/${c.params.id}${part && `?look=${part}`}`
const titleOf = o => o.items.map(i => `${i.title}${i.quantity > 1 ? `, ${i.quantity}` : ''}`).join(' and ')
const nobody = o => o.state === 'ready' && o.handover !== 'courier' && Date.now() > new Date(o.until).getTime() + 86_400_000
const withAct = (kind, sign_, title, words, button, work, extra = '') => html`<div class="note ${kind}">${icon(sign_)}<p class="grow"><b>${title}</b>${words && html`<br><small>${words}</small>`}</p><button type="button" class="quiet small" data-do="${work}" ${extra}>${button}</button></div>`

const TAG = (o, shop) => ({ pending_payment: ['clock-fill', 'Waiting for payment'], confirmed: [madeIcon(shop), o.work.length ? 'To make' : 'Booked'], in_progress: [madeIcon(shop),
  'Being made'], ready: [outIcon(o), o.handover === 'courier' ? 'Ready to send' : 'Ready to collect'],
  handed_over: ['check-circle-fill', o.handover === 'courier' ? 'Sent' : 'Handed over'], cancelled: ['x-circle-fill', 'Cancelled'], expired: ['x-circle-fill', 'Not paid in time'] })[o.state]

/** What is special about this order right now, most urgent first. */
function news(c, o) {
  const out = [], b = o.buyer.name, x = o.questions.change, claimed = o.money?.payments.find(p => p.status === 'claimed'), wrong = o.state === 'handed_over' && last(o, 'ill', 'problem'),
    next = o.work.find(w => !w.done), due = dayKey(o.due)
  const allergy = o.items.flatMap(i => Object.entries(i.answers)).find(([k, v]) => /allerg/i.test(k) && !/^(no|none|nothing|-)\.?$/i.test(v.trim()))?.[1]
  if (allergy) out.push(note('stop', html`<b>Allergy:</b> ${allergy}`, 'warning-circle-fill'))
  if (wrong) out.push(note('stop', html`<b>${wrong.kind === 'ill' ? 'Somebody feels ill' : `${b} says something is wrong`}</b><br>Told you ${stamp(wrong.at)}`, 'warning-circle-fill'),
    html`<section class="card"><h2>What</h2><p class="lines">${wrong.data?.words ?? ''}</p>${wrong.photo && photo(c, wrong.photo)}</section><ul class="card list">${c.data.owner && o.money.payments.some(p => p.status === 'paid' && !p.refund) && html`<li>
      <a class="line" href="${to(c, 'back')}">${sign('money', 'arrow-u-up-left')}<span class="grow"><b>Give back a part</b><small>You type how much</small></span>${icon('caret-right')}</a></li>`}<li><button type="button" class="line" data-do="chat">${sign('tap', 'chat-text-fill')}<span class="grow"><b>Write to ${b}</b><small>${b} waits for an answer</small></span>${icon('caret-right')}</button></li></ul>`)
  if (claimed) out.push(html`<section class="card"><h2>${rupees(claimed.paise)}, is it there?</h2><p class="small">UPI number <b class="number">${claimed.ref}</b>. Look in your bank app, never at a screenshot.</p>
    <div class="tiles"><button type="button" class="tile money" data-do="money" data-id="${claimed.id}" data-there="yes">${icon('check-circle-fill')}It is there</button><button type="button" class="tile tap" data-do="money" data-id="${claimed.id}">${icon('magnifying-glass')}Not there</button></div></section>`)
  if (x) out.push(html`<section class="card"><h2>${b} ${{ words: 'wants other words', hour: 'wants another time', other: 'has a wish' }[x.field]}</h2><dl class="facts">${x.field === 'hour' ? html`<div><dt>Now</dt><dd>${when(o)}</dd></div>` : x.field === 'words' ? html`<div><dt>Now</dt><dd>${o.items.find(i => i.words)?.words}</dd></div>` : ''}
      <div class="strong"><dt>Asked for</dt><dd>${x.field === 'hour' ? `${day(x.due)}, ${hour(x.due)}` : x.becomes}</dd></div></dl><p class="small soft">${o.state === 'confirmed' ? 'You have not started. ' : ''}Nothing changes until you say yes.</p>
    <div class="tiles"><button type="button" class="tile money" data-do="wish" data-id="${x.id}" data-yes="yes">${icon('check-circle-fill')}Yes, we do it</button><button type="button" class="tile tap" data-do="wish" data-id="${x.id}">${icon('arrow-u-up-left')}Not possible</button></div></section>`)
  if (o.questions.date) out.push(withAct('tap', 'clock-fill', `You asked ${b} for ${within(day(o.questions.date.due))}`, `${day(o.due)} stays until ${b} says yes.`, 'See', 'asked'))
  if (o.questions.price) out.push(note('tap', html`<b>You asked for ${rupees(o.questions.price.totalPaise)}</b><br>The old price counts until ${b} says yes.`, 'clock-fill'))
  if (o.state === 'pending_payment' && !claimed) out.push(note('needs', html`<b>The day is kept</b><br>If nobody pays by ${hour(o.payUntil)}, it is free again.`, 'clock-fill'))
  if (o.state === 'cancelled') out.push(note(o.cancelledBy === 'buyer' ? 'tap' : 'stop', html`<b>${o.cancelledBy === 'buyer' ? `${b} cancelled` : 'Cancelled'} ${last(o, 'state') ? stamp(last(o, 'state').at) : ''}</b>${o.cancelReason && html`<br>${o.cancelReason}`}`, 'info-fill'))
  for (const t of o.tasks.filter(t => t.over && !t.done)) out.push(html`<section class="card"><h2>Do you still need this?</h2><p>${t.title}${t.day ? `, ${within(day(t.day))}` : ''}</p><div class="tiles"><button type="button" class="tile money" data-do="keepTask" data-id="${t.id}">${icon('check-circle-fill')}Yes, keep it</button>
    <button type="button" class="tile tap" data-do="dropTask" data-id="${t.id}">${icon('arrow-u-up-left')}No, take it off</button></div></section>`)
  if (WORKING.includes(o.state)) {
    if (next && next.day > due) out.push(html`<div class="stack tight">${note('needs', html`<b>This work day is after the promised day</b><br>It must be ready ${within(day(o.due))}.`, 'warning-circle-fill')}<button type="button" class="quiet" data-do="move">Move it</button></div>`)
    else if (next && next.day < today()) out.push(note('needs', html`<b>This is late</b><br>It was planned for ${day(next.day)}.`, 'warning-circle-fill'))
    if (next?.fixed) out.push(withAct('tap', 'push-pin-fill', `It stays ${next.day === today() ? 'today' : `on ${day(next.day)}`}`, '"Make room" never moves it', 'Let go', 'unpin'))
    if (o.state === 'in_progress') { const s = o.story.findLast(e => e.kind === 'state' && e.data?.to === 'in_progress'); out.push(note('tap', html`<b>You started${s ? ` ${stamp(s.at)}` : ''}</b><br>${b} sees "${o.stage}" on the order page.`, 'circle-notch')) }
    const shown = last(o, 'design', 'design_no')
    if (o.design && !o.design.ok) out.push(shown?.kind === 'design' ? html`${note('tap', html`<b>Your drawing waits for a yes</b><br>${b} did not answer yet. You start after the yes.`, 'clock-fill')}${photo(c, shown.photo)}`
      : note('needs', html`<b>${shown ? `${b} wants something changed` : 'First a drawing'}</b><br>${shown?.data?.words ?? `${b} wants to see it before you start.`}`, 'image-fill'))
  }
  if (LIVE.includes(o.state) && !o.buyer.hears) out.push(unheard(o))
  return out
}
const photo = (c, id) => html`<a href="${api(c)}/photos/${id}" target="_blank"><img class="photo" src="${api(c)}/photos/${id}" alt="Photo" loading="lazy"></a>`

/** What exactly to make. */
const what = (c, o) => html`<section class="card">${o.items.map(i => html`<div class="thing">${o.items.length > 1 && html`<h2>${i.title}${i.quantity > 1 ? `, ${i.quantity}` : ''}</h2>`}${i.words && html`<p class="small soft">Write exactly this</p><p class="exact">${i.words}</p>`}
    <dl class="facts">${Object.entries(i.answers).map(([k, v]) => html`<div><dt>${asked(k).replace(/:$/, '')}</dt><dd>${v}</dd></div>`)}${i.pricePaise !== undefined && html`<div><dt>Price</dt><dd>${rupees(i.pricePaise * i.quantity)}</dd></div>`}</dl></div>`)}
  ${o.wish && html`<p class="small"><b>The wish:</b> <span class="lines">${o.wish}</span></p>`}${o.wishPhotos.length > 0 && html`<div class="wrap">${o.wishPhotos.map(p => html`<a href="${api(c)}/photos/${p}" target="_blank"><img class="photo small" src="${api(c)}/photos/${p}" alt="Picture from the buyer"></a>`)}</div>`}
  ${o.notes && o.notes !== o.wish && html`<p class="small"><b>Note:</b> <span class="lines">${o.notes}</span></p>`}</section>`
/** The two days: the one only the shop sees, and the promised one. */
function dates(o) {
  const next = o.work.find(w => !w.done), b = o.buyer.name, gets = o.handover === 'courier' ? `It leaves for ${b}` : `${b} gets it`, open = WORKING.includes(o.state) || o.state === 'ready'
  return html`<section class="card list">${next && WORKING.includes(o.state) && html`<div class="line"><span class="grow"><b>You make it ${within(day(next.day))}</b><small>Only you see this</small></span><button type="button" class="quiet small" data-do="move">Move</button></div>`}
    <div class="line"><span class="grow"><b>${gets} ${o.handover === 'courier' ? within(day(o.due)) : within(when(o))}</b><small>${open ? `A change needs the yes of ${b}` : COMES[o.handover]}</small></span>${open && html`<button type="button" class="quiet small" data-do="date">Ask</button>`}</div>
    ${o.shipTo?.address && html`<div class="line"><span class="grow"><b>${o.shipTo.name}</b><small>${o.shipTo.address}, ${o.shipTo.city} ${o.shipTo.pincode}</small>${o.tracking && html`<small>Parcel number ${o.tracking}</small>`}</span></div>`}</section>`
}
const todo = (c, o) => (o.work.length > 0 || o.tasks.length > 0) && html`<section class="card"><h2>What to do</h2>${o.work.length > 0 && html`<ul class="list">${o.work.map(w => html`<li class="line" data-key="${w.id}"><label class="tick grow"><input type="checkbox" data-redraw data-change="${w.done ? 'undone' : 'made'}"
    data-id="${w.id}" ${w.done ? html`checked` : ''} ${WORKING.includes(o.state) ? '' : html`disabled`}><span>${w.name}</span></label>${o.work.length > 1 && !w.done && html`<small class="soft">${day(w.day)}</small>`}</li>`)}</ul>`}
  ${o.tasks.length > 0 && html`<p class="small soft">Your own tasks for this order</p><ul class="list">${o.tasks.map(t => taskLine(t, c.params.shop))}</ul>`}${LIVE.includes(o.state) && html`<button type="button" class="plain" data-do="newTask">${icon('plus')}Add a task</button>`}</section>`
const talkAndMoney = (c, o) => { const m = o.money; return html`<section class="card">${o.said && html`<a class="line first-line" href="/${c.params.shop}/inbox/${o.chat}">${sign('tap', 'chat-text-fill')}<span class="grow"><b class="clip">"${o.said.words ?? 'A photo'}"</b><small>${o.said.who === 'shop' ? 'You' : o.buyer.name}, ${stamp(o.said.at)}</small></span>${icon('caret-right')}</a>`}
  <dl class="facts">${m?.savedPaise > 0 && html`<div><dt>Taken off, ${m.offer}</dt><dd>− ${rupees(m.savedPaise)}</dd></div>`}${m && html`<div><dt>Together</dt><dd>${rupees(m.totalPaise)}</dd></div><div><dt>Paid</dt><dd class="in-full">${rupees(m.paidPaise + m.cashPaise)}${m.cashPaise > 0 ? `, ${rupees(m.cashPaise)} of it in cash` : ''}</dd></div>`}
    <div class="strong"><dt>Still to come</dt><dd class="${o.leftPaise > 0 ? 'owed' : ''}">${rupees(['cancelled', 'expired'].includes(o.state) ? 0 : o.leftPaise)}</dd></div></dl></section>` }

/** The one button at the foot, and sometimes a second one. */
function foot(c, o) {
  const go = (words, work, extra = '') => html`<button type="button" class="go" data-do="${work}" ${extra}><span><b>${words}</b></span></button>`, shown = last(o, 'design', 'design_no')?.kind === 'design'
  const in_ = o.state === 'confirmed' ? o.design && !o.design.ok ? shown ? html`${go('Start', '', html`disabled`)}<button type="button" class="quiet" data-do="design">Send another drawing</button>` : go('Show a drawing', 'design') : go(o.work.length ? 'Start' : 'It is ready', o.work.length ? 'start' : 'readyNow')
    : o.state === 'in_progress' ? go('Mark ready', 'readyNow') : o.state === 'ready' && !nobody(o) ? go(o.handover === 'courier' ? 'Send it' : 'Hand it over', 'hand') : ''
  return in_ && html`<div class="foot still">${in_}</div>`
}

const PARTS = {
  changes: c => html`<h2 class="h1">What was changed</h2><ol class="card past">${[...c.data.o.story].reverse().map(e => html`<li><b>${(STORY[e.kind] ?? (() => e.kind))(e.data ?? {})}</b><small>${e.person ?? WHO[e.who] ?? ''}, ${stamp(e.at)}</small>${e.photo && photo(c, e.photo)}</li>`)}
    <li><b>Ordered</b><small>${stamp(c.data.o.bookedAt)}</small></li></ol>${note('money', 'Nobody can change this list. It helps when two people remember it differently.', 'shield-check-fill')}`,
  cancel: endIt, back: backPart,
}
/** Nobody came for it. Only the owner decides about the money. */
const noShow = (c, o) => { const b = o.buyer.name, row = (kind, s, title, words, work) => html`<li><button type="button" class="line" data-do="${work}">${sign(kind, s)}<span class="grow"><b>${title}</b><small>${words}</small></span>${icon('caret-right')}</button></li>`
  return html`<p>${b} was due ${within(when(o))} and did not come.${o.money ? ` ${rupees(o.money.paidPaise)} is paid.` : ''}</p>${!c.data.owner && note('tap', html`<b>Only the owner decides about money</b><br>You can still write to ${b}, or offer another day.`, 'lock-simple-fill')}
    <ul class="card list">${row('tap', 'calendar-blank-fill', 'Offer another day', `${b} says yes or no`, 'date')}${row('buyer', outIcon(o), 'They came after all', 'Hand it over with the code', 'hand')}${c.data.owner && html`<li><a class="line" href="${to(c, 'cancel')}">${sign('money', 'arrow-u-up-left')}<span class="grow">
      <b>Give back everything</b><small>The order ends</small></span>${icon('caret-right')}</a></li>${o.money.payments.some(p => p.status === 'paid' && p.purpose === 'advance') && row('needs', 'arrows-split', 'Give back a part', 'You type how much, and why', 'part')}${row('needs', 'lock-simple-fill', 'Keep it', 'The order ends. What was paid first stays with you', 'keepAll')}`}</ul>` }

export default {
  title: c => c.data ? `Order ${c.data.o.ref}` : 'Order',
  async load(c) {
    const [shop, o] = await Promise.all([shopOf(c), get(`${api(c)}/orders/${c.params.id}`)]), on = o.work.find(w => !w.done && WORKING.includes(o.state))?.day ?? dayKey(o.due)
    return { shop, o, owner: shop.role === 'owner', on, plan: innerWidth < 600 ? undefined : await weekPlan(c, on < today() && WORKING.includes(o.state) ? today() : on) }
  },
  wait: () => html`<div class="page">${bones(24, 48, 120, 180)}</div>`,
  view(c) {
    const { o } = c.data, [tagIcon, tag] = TAG(o, c.data.shop), part = PARTS[look(c)], main = part ? part(c) : html`<div class="what"><p class="small soft row">${icon(tagIcon)}${tag}</p><h2 class="h1">${titleOf(o)}</h2><p class="soft"><a class="plain-line" href="/${c.params.shop}/buyers/${o.buyer.id}">${o.buyer.name}</a> · ${o.ref}</p></div>
      ${nobody(o) ? noShow(c, o) : ''}${news(c, o)}${what(c, o)}${dates(o)}${todo(c, o)}${talkAndMoney(c, o)}
      ${o.review && html`<section class="card"><h2>Review</h2>${stars(o.review.stars)}<p>${o.review.words}</p>${o.review.reply ? html`<p class="small soft"><b>You:</b> ${o.review.reply}</p>` : c.data.owner && html`<button type="button" class="quiet" data-do="reply">Answer it</button>`}</section>`}${foot(c, o)}`
    return beside(c, c.data.on, o.id, html`${top(part ? titleOf(o) : 'Calendar', { back: part ? to(c) : `/${c.params.shop}/days?day=${c.data.on}`, from: part ? 'Back' : 'Close', right: !part && html`<button type="button" class="round" data-do="more" aria-label="More">${icon('dots-three')}</button>` })}${main}`)
  },
  do: {
    chat: async c => c.go(`/${c.params.shop}/inbox/${(await post(`${api(c)}/orders/${c.params.id}/chat`)).id}`),
    start: async c => { await act('step', { to: 'in_progress' })(c); await c.reload() }, readyNow: photoSheet('step'), design: photoSheet('design'), hand: handSheet, date: dateSheet,
      asked: askedSheet, reply: replySheet,
    move: c => { const { o } = c.data, w = o.work.find(w => !w.done); return moveSheet(c, { ...w, item: titleOf(o), buyer: o.buyer.name, due: o.due, order: o.id }) },
    unpin: c => pinWork(c, c.data.o.work.find(w => !w.done)), made: tick, undone: async c => { await post(`${api(c)}/plan/${c.set.id}/done`, { done: false }); await c.reload() },
    task: tickTask, newTask: c => addSheet(c, { order: c.data.o.id, day: c.data.on > today() ? c.data.on : today() }), add: c => addSheet(c, { day: c.data.on }),
      daySheet: c => { c.ui.day = c.data.on; return daySheet(c) },
    keepTask: async c => { await post(`${api(c)}/tasks/${c.set.id}/keep`); await c.reload(); tell('It stays on your list') }, dropTask: async c => { await del(`${api(c)}/tasks/${c.set.id}`); await c.reload(); tell('Taken off the list') },
    wish: async c => { await act('change', { question: c.set.id, yes: !!c.set.yes })(c); await c.reload() }, print: () => print(), money,
    day: c => c.go(`/${c.params.shop}/days?day=${c.set.day}`), open: c => c.go(`/${c.params.shop}/days?day=${c.set.day}`), drop: c => moveSheet(c, c.data.plan.days.flatMap(d => d.work).find(w => w.id === c.set.work), c.set.day),
    keepAll: c => endIt.keep(c), part: c => endIt.part(c), endNow: c => endIt.now(c), backNow: c => backPart.now(c),
    more(c) {
      const { o, owner } = c.data, line = (s, words, work) => html`<li><button type="button" class="line" data-do="${work}">${sign('', s)}<b class="grow">${words}</b></button></li>`, link = (s, words, href) => html`<li><a class="line" href="${href}">${sign('', s)}<b class="grow">${words}</b></a></li>`, page = c
      openSheet({ title: `Order ${o.ref}`, view: () => html`<ul class="list">${o.buyer.phone && link('phone-fill', `Call ${o.buyer.name}`, `tel:${o.buyer.phone}`)}${o.buyer.phone && line('chat-text-fill', `Write to ${o.buyer.name}`, 'chat')}${line('printer', 'Print the slip', 'print')}${link('list-checks', 'Everything that was changed', to(c, 'changes'))}
        ${owner && WORKING.includes(o.state) && line('currency-inr', 'Ask for a new price', 'price')}${owner && o.leftPaise > 0 && LIVE.includes(o.state) && line('bank', 'I got cash', 'cash')}
          ${owner && o.state === 'handed_over' && o.money.payments.some(p => p.status === 'paid' && !p.refund) && link('arrow-u-up-left', 'Give some money back', to(c, 'back'))}
        ${owner && ['pending_payment', ...LIVE].includes(o.state) && link('x-circle', 'Cancel this order', to(c, 'cancel'))}</ul>`, do: { price: () => priceSheet(page), cash: () => cashSheet(page), print: x => { x.closeSheet(); setTimeout(print, 300) } } })
    },
  },
}

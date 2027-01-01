// The questions and steps of one order that need a few words more than one tap.
import { openSheet, tell } from '../shared/app.js'
import { html, icon } from '../shared/html.js'
import { del, get, post } from '../shared/net.js'
import { field, note, photoTaps, send, sure } from '../shared/pieces.js'
import { addDays, clockHour, day, dayKey, hour, hourKey, rupees, today, when, within } from '../shared/words.js'
import { dayCards } from './days-do.js'
import { api, hoursOf, inRupees, toPaise } from './shop.js'

/** Sends one thing and shows the order as it is then. */
export const act = (path, body) => async c => { c.data.o = await post(`${api(c)}/orders/${c.params.id}/${path}`, body) }
const sheet = (c, title, view, work, more = {}) => openSheet({ title, ui: more.ui, view: x => html`<form class="stack" data-do="send">${view(x)}</form>`, do: { ...more.do, send: async x => { await work(x); x.closeSheet(); c.draw() } } })

/** Without a yes to our messages the buyer finds news only on the order page. Nobody should believe they know. */
export const unheard = o => o.buyer.hears ? '' : note('needs', html`<b>${o.buyer.name} gets no messages from us.</b> They see it only when they open their order page. Please call them.`)
/** "Is the money there?" The same question on Today and on the order page. */
export async function money(c) {
  const say = async there => { await post(`${api(c)}/payments/${c.set.id}/answer`, { there }); await c.reload() }
  if (!c.set.there) return sure('The money is not there?',
    'The order page of the buyer says that you could not find it, and they can try again. The day stays kept for 30 minutes.', 'Not there', () => say(false))
  await say(true)
  tell('Counted as paid')
}

/** Where a photo goes, as one large place to tap. */
const bigPhoto = (ui, words, hint) => ui.photos.length ? html`<div class="stack tight"><img class="photo" src="${ui.photos[0].url}" alt="Your photo"><button class="plain small" type="button" data-do="dropPhoto" data-id="${ui.photos[0].id}">Another photo</button></div>`
  : html`<label class="take-photo">${icon('camera')}<b>${words}</b><small>${hint}</small><input class="unseen" type="file" accept="image/*" data-change="addPhoto"></label>`
/** Ready, or a design: both may carry a photo. */
export const photoSheet = path => c => { const { o } = c.data, b = o.buyer.name, words = o.items.map(i => i.words).filter(Boolean); return sheet(c, path === 'step' ? 'Is it ready?' : 'Show a drawing',
  ({ ui }) => path === 'design' ? html`${bigPhoto(ui, 'Take a photo of it', `${b} says yes, or what to change`)}${field('words', 'A few words', { most: 500, must: false })}${unheard(o)}${send(`Show it to ${b}`, { off: !ui.photos.length })}`
    : html`${bigPhoto(ui, 'Take a photo', `${b} sees it. You may also go on without one`)}${words.length > 0 && html`<div><p class="small soft">Look once more. It should say</p>${words.map(w => html`<p class="exact">${w}</p>`)}</div>`}
      ${o.buyer.hears ? note('tap', `${b} is told now${o.leftPaise > 0 ? `, and asked for the last ${rupees(o.leftPaise)}` : ''}.`, 'bell-fill') : unheard(o)}${send('It is ready')}`,
  async x => { await act(path, path === 'step' ? { to: 'ready', photo: x.ui.photos[0]?.id } : { photo: x.ui.photos[0].id, words: x.values.words || undefined })(c); await c.reload() },
  { ui: { photos: [] }, do: photoTaps(() => `${api(c)}/photos?for=order`) }) }

const CARRIERS = ['Speed Post', 'DTDC', 'Another'], known = c => c.data.owner && html`<button type="button" class="plain" data-do="known">They cannot show the code</button>`
export const handSheet = c => c.data.o.handover === 'courier' ? sendSheet(c) : openSheet({
  title: 'Hand it over', ui: {},
  view: ({ ui }) => { const { o, owner } = c.data, left = o.leftPaise, b = o.buyer.name
    if (ui.locked) return html`${note('stop', html`<b>The code is locked for a while</b><br>That was five wrong codes. This protects ${b}. You can try again in 15 minutes.`, 'lock-simple-fill')}${known(c)}<button type="button" class="quiet" data-do="close">Close</button>`
    if (left > 0 && !owner) return html`${note('tap', html`<b>${rupees(left)} is still to come</b><br>${b} can pay it on the order page. Cash is for the owner to count.`, 'lock-simple-fill')}<button type="button" class="quiet" data-do="close">Close</button>`
    return html`<form class="stack" data-do="send">${left > 0 ? html`<dl class="facts"><div class="strong"><dt>Still to come</dt><dd class="owed">${rupees(left)}</dd></div></dl>${field('paise', 'Got in cash, in rupees', { value: inRupees(left), more: html`inputmode="decimal"` })}` : html`<p>Ask for the code. It is on their phone.</p>`}
      <label class="field four-code ${ui.wrong ? 'wrong' : ''}"><span class="${left > 0 ? '' : 'unseen'}">Then the code</span><input name="code" required maxlength="4" inputmode="numeric" pattern="[0-9]{4}" autocomplete="off" ${ui.wrong ? html`aria-invalid="true"` : ''}><small class="why" role="alert">${ui.wrong && 'That is not the code. After five wrong ones it is locked.'}</small></label>
      ${left > 0 ? '' : html`<dl class="facts"><div class="strong"><dt>Paid</dt><dd class="in-full">${o.money ? `${rupees(o.money.paidPaise + o.money.cashPaise)}, everything` : 'Everything'}</dd></div></dl>`}${send(left > 0 ? 'Got it, handed over' : 'Handed over')}
      ${left > 0 ? html`<button type="button" class="quiet" data-do="online">${b} pays online instead</button>` : ''}${known(c)}</form>` },
  do: {
    known: () => knownSheet(c), online: x => { x.closeSheet(); tell(`${c.data.o.buyer.name} can pay on the order page. It counts here at once`) },
    async send(x) {
      const left = c.data.o.leftPaise
      x.ui.wrong = false
      try {
        if (left > 0) await act('cash', { paise: toPaise(x.values.paise), leftPaise: left })(c)
        await act('hand-over', { code: x.values.code })(c)
      } catch (err) { if (err.code === 'WRONG_CODE') { x.ui.wrong = true; return } if (err.code === 'TOO_MANY_TRIES') { x.ui.locked = true; return } throw err }
      x.closeSheet(); await c.reload(); tell('Handed over')
    },
  },
})
const sendSheet = c => { const b = c.data.o.buyer.name, left = c.data.o.leftPaise; return left > 0 ? openSheet({ title: 'Not paid yet', view: () => html`${note('needs', html`<b>${rupees(left)} is still to come</b><br>${b} can pay on the order page. Send it when it is there.`, 'clock-fill')}<button type="button" class="quiet" data-do="close">Close</button>` })
  : sheet(c, 'Send it', ({ ui }) => html`<fieldset><legend>Who takes it?</legend><div class="wrap">${CARRIERS.map(n => html`<label class="chip"><input type="radio" name="who" value="${n}" data-change="who" ${n === ui.who ? html`checked` : ''}>${n}</label>`)}</div></fieldset>
    ${field('tracking', 'Parcel number', { most: 40, hint: `${b} can follow it with this` })}${send('It is sent')}`, async x => { await act('hand-over', { tracking: `${x.ui.who === 'Another' ? '' : `${x.ui.who} `}${x.values.tracking}` })(c); await c.reload() }, { ui: { who: CARRIERS[0] }, do: { who: x => { x.ui.who = x.el.value } } }) }
/** An empty phone or a lost link. Only the owner, and it is written down. */
const knownSheet = c => sure('Do you know this person?', `Hand it over only if you are sure that this is ${c.data.o.buyer.name}, or somebody they have sent. "Without the code" is written into the order.`, 'Yes, hand it over',
  async () => { await act('hand-over', { known: true })(c); await c.reload(); tell('Handed over') }, { colour: 'green' })

export const cashSheet = c => { const left = c.data.o.leftPaise; sheet(c, 'Cash', () => html`${field('paise', `How much did you get? ${rupees(left)} is left`, { value: inRupees(left), more: html`inputmode="decimal"` })}${send('I have it')}`, x => act('cash', { paise: toPaise(x.values.paise), leftPaise: left })(c)) }

/** Another day. Nothing changes without the buyer's yes. Only days with room are offered. */
export async function dateSheet(c) {
  const { o, shop, owner } = c.data, b = o.buyer.name, due = dayKey(o.due), now = today(), from = addDays(now, 1), courier = o.handover === 'courier'
  const plan = await get(`${api(c)}/plan?from=${from}&days=42`), free = plan.days.filter(d => d.day !== due && !d.closed && !d.weekly && d.used < d.holds), rows = new Map(free.map(d => [d.day, d]))
  const ui = { day: free.find(d => d.day > due)?.day ?? free[0]?.day, hour: hourKey(o.due), many: 6, agreed: false }, near = () => { const at = Math.max(0,
    free.findIndex(d => d.day > due)); return [...free.slice(at), ...free.slice(0, at)].slice(0, ui.many).map(d => d.day).sort() }
  const until = () => `${within(day(new Date(Date.now() + 86_400_000)))}, ${hour(new Date())}`
  sheet(c, `Ask ${b} for another date`, x => !free.length ? html`<p>No day has room in the next six weeks.</p><a class="quiet" href="/${c.params.shop}/days">Open the calendar</a>` : html`<dl class="facts"><div class="strong"><dt>Now</dt><dd>${when(o)}</dd></div></dl>
    <fieldset><legend>Which day can you do?</legend>${dayCards(near(), x.ui.day, 'day')}<p class="small soft">Only days with room, from your calendar.${free.length > x.ui.many && html` <button type="button" class="plain small" data-do="more">More days</button>`}</p></fieldset>
    ${!courier && html`<label class="field"><span>What time?</span><select name="hour">${hoursOf(shop, x.ui.day, rows.get(x.ui.day)).map(h => html`<option value="${h}" ${h === x.ui.hour ? html`selected` : ''}>${clockHour(h)}</option>`)}</select></label>`}
    ${field('reason', `Why? ${b} reads this`, { long: true, most: 300, must: false })}${owner && html`<label class="row ends"><span><b>We agreed on this already</b><small class="block soft">${o.buyer.hears ? `${b} is told. No question is sent` : 'No question is asked'}</small></span><input class="switch" type="checkbox" role="switch" name="agreed" data-change="agreed" ${x.ui.agreed ? html`checked` : ''}></label>`}
    ${!x.ui.agreed && html`${owner && html`<label class="tick"><input type="checkbox" name="canCancel"><span>${b} may also cancel, with all the money back</span></label>`}${note('tap', `${day(x.ui.day)} is kept for ${b} until ${until()}. No answer means ${day(o.due)} stays.`, 'clock-fill')}`}${unheard(o)}
    ${send(x.ui.agreed ? 'Change the date' : `Ask ${b}`)}<button type="button" class="quiet" data-do="close">Not now</button>`,
  async x => {
    await act('date', { day: x.ui.day, hour: courier ? undefined : x.values.hour, reason: x.values.reason || undefined, ...owner ? { canCancel: !!x.values.canCancel,
      agreed: !!x.values.agreed } : {} })(c)
    await c.reload()
    if (x.values.agreed) tell('The new date is saved'); else setTimeout(() => askedSheet(c), 350)
  }, { ui, do: { day: x => { x.ui.day = x.set.to }, more: x => { x.ui.many += 12 }, agreed: x => { x.ui.agreed = x.el.checked } } })
}
/** What happens with a question about a new date. */
export const askedSheet = c => { const q = c.data.o.questions.date, b = c.data.o.buyer.name; if (q) openSheet({ title: `${b} was asked`, view: () => html`<ol class="past road-of"><li><b>Asked</b><small>${day(q.at)}, ${hour(q.at)}${q.by ? `, by ${q.by}` : ''}</small></li>
    <li class="now"><b>${b} decides</b><small>${day(q.due)} is kept until ${within(day(q.endsAt))}, ${hour(q.endsAt)}</small></li><li class="later"><b>The calendar moves</b><small>Only after a yes</small></li></ol>${unheard(c.data.o)}<button type="button" class="quiet" data-do="back">Take the question back</button>`,
  do: { back: async x => { await del(`${api(c)}/orders/${c.params.id}/date`); await c.reload(); x.closeSheet(); tell(`${day(c.data.o.due)} stays`) } } }) }
export const priceSheet = c => sheet(c, `A new price for ${c.data.o.buyer.name}`, () => html`<dl class="facts"><div><dt>Now</dt><dd>${rupees(c.data.o.money.totalPaise)}</dd></div></dl>
  ${field('totalPaise', 'New price, in rupees', { more: html`inputmode="numeric"` })}${field('reason', 'What changes?', { most: 300, hint: `${c.data.o.buyer.name} reads this` })}${note('money', `The old price stays until ${c.data.o.buyer.name} says yes.`, 'shield-check-fill')}${unheard(c.data.o)}${send(`Ask ${c.data.o.buyer.name}`)}`,
  x => act('price', { totalPaise: toPaise(x.values.totalPaise), reason: x.values.reason })(c))
export const replySheet = c => sheet(c, 'Answer the review', () => html`${field('reply', 'Everybody can read this', { long: true, most: 500 })}
  ${send('Send')}`, async x => { await post(`${api(c)}/orders/${c.params.id}/review`, { reply: x.values.reply }); await c.reload() })
/** A page of its own: some money goes back after the order is over. */
export const backPart = c => { const { o, owner } = c.data, paid = o.money?.payments.filter(p => p.status === 'paid' && !p.refund) ?? [], b = o.buyer.name
  if (!owner || !paid.length) return note('tap', owner ? 'Nothing is left that can go back. It works once for each payment.' : 'Only the owner decides about money.', 'lock-simple-fill')
  return html`<h2 class="h1">Give back a part</h2><form class="stack" data-do="backNow"><section class="card">${paid.length > 1 && html`<label class="field"><span>From which payment?</span><select name="id">${paid.map(p => html`<option value="${p.id}">${rupees(p.paise)}, ${day(p.at)}</option>`)}</select></label>`}
    ${field('paise', 'How much goes back, in rupees?', { more: html`inputmode="decimal"`, hint: `${b} paid ${rupees(paid[0].paise)}. You can do this once for each payment.` })}</section>${note('needs', 'You send it yourself from your UPI app. We put it on your list, and the order page says so.', 'bank-fill')}
    <div class="foot still">${send('Give it back')}<a class="quiet" href="/${c.params.shop}/orders/${o.id}">Not now</a></div></form>` }
backPart.now = async c => { const id = c.values.id ?? c.data.o.money.payments.find(p => p.status === 'paid' && !p.refund).id; await post(`${api(c)}/payments/${id}/back`, { paise: toPaise(c.values.paise) }); tell('It stands on your list to send'); await c.go(`/${c.params.shop}/orders/${c.params.id}`) }

/** A page of its own: the whole order ends, and what happens then. */
export const endIt = c => { const { o, owner } = c.data, b = o.buyer.name, own = o.tasks.filter(t => !t.done), paid = o.money?.paidPaise ?? 0, next = o.work.find(w => !w.done)
  if (!owner) return note('tap', 'Only the owner can cancel an order.', 'lock-simple-fill')
  return html`<h2 class="h1">Cancel this order?</h2><form class="stack" data-do="endNow"><section class="card"><h2>What happens</h2><dl class="facts"><div class="strong"><dt>Back to ${b}</dt><dd>${paid ? `${rupees(paid)}, all of it` : 'Nothing was paid'}</dd></div><div><dt>${b} is told</dt><dd>${o.buyer.hears ? 'At once' : 'Only on the order page. Please call'}</dd></div>
      ${next && html`<div><dt>${day(next.day)}</dt><dd>Has room again</dd></div>`}</dl></section><section class="card">${field('reason', `Why? ${b} reads this`, { long: true, most: 300 })}</section>
    ${own.length > 0 && html`<label class="card row ends"><span class="grow"><b>Take "${own[0].title}"${own.length > 1 ? ` and ${own.length - 1} more` : ''} off your list too</b><small class="block soft">It was for this order only</small></span><input class="switch" type="checkbox" role="switch" name="drop" checked></label>`}
    ${note('stop', 'This cannot be undone.', 'warning-circle-fill')}<div class="foot still">${send(paid ? `Cancel, give back ${rupees(paid)}` : 'Cancel the order')}<a class="quiet" href="/${c.params.shop}/orders/${o.id}">Keep the order</a></div></form>` }
endIt.now = async c => { const own = c.data.o.tasks.filter(t => !t.done); await act('cancel', { reason: c.values.reason })(c); if (c.values.drop) for (const t of own) await del(`${api(c)}/tasks/${t.id}`); tell('The order is cancelled'); await c.go(`/${c.params.shop}/orders/${c.params.id}`) }
/** Nobody came: the owner keeps what was paid first, or gives back a part of it. */
endIt.keep = c => sure('Keep what was paid first?', `The order ends, as your rule says. ${c.data.o.buyer.name} is told.`, 'Keep it, end the order', async () => { await act('not-collected', {})(c); await c.reload() })
endIt.part = c => sheet(c, 'Give back a part', () => html`<p>The order ends. You send this part yourself, and keep the rest of what was paid first.</p>${field('paise', 'How much goes back, in rupees', { more: html`inputmode="decimal"` })}
  ${field('reason', `Why? ${c.data.o.buyer.name} reads this`, { long: true, most: 300 })}${send('End the order')}`, async x => { await act('not-collected', { backPaise: toPaise(x.values.paise), reason: x.values.reason })(c); await c.reload() })

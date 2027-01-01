// The first page: the one thing to do next, the rest of the day, and what waits for the seller.
import { html, icon, pic } from '../shared/html.js'
import { go, tell } from '../shared/app.js'
import { get, post } from '../shared/net.js'
import { bones, folder, note, pill, sign, sure, top } from '../shared/pieces.js'
import { ago, clockHour, count, day, hourKey, hours, rupees, when, within } from '../shared/words.js'
import { madeIcon, outIcon, taskLine } from './calendar.js'
import { tickTask } from './days-do.js'
import { at, markDone, noticesNow } from './news.js'
import { money } from './order-do.js'
import { api, longDay, shopOf } from './shop.js'

const CHANGE = { words: 'wants new words', hour: 'wants another time', other: 'has a wish' }, LOUD = ['needs_you', 'trouble', 'danger']
const small = words => words[0].toLowerCase() + words.slice(1)
const line = (signed, title, under, to, end = '') => html`<li><a class="line" href="${to}">${signed}<span class="grow"><b class="clip">${title}</b>${under && html`<small class="clip">${under}</small>`}</span>${end}${icon('caret-right')}</a></li>`

const danger = () => noticesNow().find(n => n.tone === 'danger')
/** The one thing that should be done first: danger, money to look for, or the next work. */
function first(c, d, shop) {
  const n = danger(), p = d.payments[0], w = d.make[0]
  if (n) return html`${folder({ kind: 'danger', picture: 'bell', tab: n.label }, html`<h2>${n.title}</h2><p class="small">${ago(n.at)}</p>`)}<a class="go red" href="${at(n)}"><span><b>${n.button}</b></span></a>`
  if (p) return html`${folder({ kind: 'needs', picture: 'coin', tab: d.payments.length > 1 ? `${d.payments.length} payments to look for` : 'Look in your bank app' }, html`<h2>${p.buyer} says ${rupees(p.paise)} is paid</h2>
      <p class="small">UPI number <b class="number">${p.ref}</b>, ${ago(p.at)}. Look in your bank app, never at a screenshot.</p>`)}<div class="tiles"><button type="button" class="tile money" data-do="money" data-id="${p.id}" data-there="yes">${icon('check-circle-fill')}It is there</button>
      <button type="button" class="tile tap" data-do="money" data-id="${p.id}" data-there="">${icon('magnifying-glass')}Not there</button></div>`
  if (!w) return ''
  const started = w.state === 'in_progress'
  return html`${folder({ kind: 'needs', picture: shop.food ? 'cake' : 'gift', tab: w.late ? 'This is late' : started ? 'You are making this' : 'Make this next' }, html`<a class="plain-line" href="/${c.params.shop}/orders/${w.order}"><h2>${w.item}${started ? `, ${small(w.name)}` : ''}</h2>
    <p class="small">${w.buyer} gets it ${within(when(w))}</p></a>`)}<button type="button" class="go" data-do="${started ? 'made' : 'start'}" data-id="${started ? w.id : w.order}"><span><b>${started ? 'This is done' : 'Start'}</b></span></button>`
}
/** The own tasks and what goes out, in the order of the day. */
function yourDay(c, d, one) {
  const shop = c.params.shop, more = d.make.length - (danger() || d.payments.length ? 0 : 1)
  const rows = [...d.tasks.map(t => [t.time ?? '00', taskLine(t, shop)]), ...one.due.map(o => [o.handover === 'courier' ? '24' : hourKey(o.due), line(sign('buyer', outIcon(o)), `${o.item}, ${o.buyer}`,
    `${o.handover === 'courier' ? 'By courier, today' : hours(o.due, o.until)}${o.state === 'pending_payment' ? ' · payment not checked' : o.leftPaise > 0 ? ` · ${rupees(o.leftPaise)} to come` : ''}`, `/${shop}/orders/${o.id}`)])].sort((a, b) => a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : 0)
  return html`<section class="card"><div class="row ends"><h2>Your day</h2><span class="small soft">${one.holds ? `${one.used} of ${one.holds}` : 'Closed'}</span></div><ul class="list">
    ${more > 0 && line(sign('needs', madeIcon(c.data.shop)), `${count(more, 'more thing')} to make`, '', `/${shop}/days`)}${rows.map(r => r[1])}${line(sign('tap', 'calendar-blank-fill'), 'Open the calendar', '', `/${shop}/days`)}</ul></section>`
}
function waiting(c, d) {
  const shop = `/${c.params.shop}`, news = noticesNow().filter(n => LOUD.includes(n.tone) && n.tone !== 'danger' && !n.chat && !n.quote && n.event !== 'claimed'), rows = [
    ...(danger() ? d.payments : []).map(p => line(sign('money', 'currency-inr'), `${p.buyer} says ${rupees(p.paise)} is paid`, 'Look in your bank app', `${shop}/orders/${p.order}`)),
    d.chats && line(sign('tap', 'chat-text-fill'), d.chats === 1 ? 'Somebody wrote' : `${d.chats} people wrote`, 'Replies are ready to read', `${shop}/answer`),
    ...d.prices.slice(0, 3).map(p => line(sign('needs', 'tag-fill'), `${p.buyer} wants a price`, p.wantedOn ? `For ${within(day(p.wantedOn))}` : ago(p.at), `${shop}/prices/${p.id}`)),
    d.prices.length > 3 && line(sign('needs', 'tag-fill'), `${d.prices.length - 3} more prices to send`, '', `${shop}/prices`),
    ...d.changes.map(x => line(sign('needs', 'pencil-simple-fill'), `${x.buyer} ${CHANGE[x.field]}`, x.becomes, `${shop}/orders/${x.order}`)),
    ...d.notCollected.map(o => line(sign('needs', 'clock-fill'), `${o.buyer} did not come`, `${o.item}, ${within(when(o))}`, `${shop}/orders/${o.id}`)),
    ...news.filter(n => !n.order || ![...d.changes.map(x => x.order), ...d.notCollected.map(o => o.id)].includes(n.order)).map(n => line(sign('needs', 'bell-fill'), n.title, `${n.label}, ${ago(n.at)}`, at(n)))].filter(Boolean)
  return rows.length > 0 && html`<section class="card"><h2>Waiting for you</h2><ul class="list">${rows}</ul></section>`
}
/** What happened without the seller, and what others have to answer. */
function meanwhile(c, d) {
  const quiet = noticesNow().filter(n => !LOUD.includes(n.tone)), asked = d.waitingForBuyers
  return (quiet.length > 0 || asked.length > 0) && html`<section class="card"><h2>While you worked</h2><ul class="list">${quiet.slice(0, 3).map(n => line(sign({ money: 'money', buyer: 'buyer' }[n.tone] ?? 'tap', n.tone === 'money' ? 'check-circle-fill' : 'bell-fill'), n.title, `${n.label}, ${ago(n.at)}`, at(n)))}
    ${asked.map(q => line(sign('tap', 'clock-fill'), `${q.buyer} was asked for ${within(day(q.due))}`, `No answer yet, asked ${ago(q.at)}`, `/${c.params.shop}/orders/${q.order}`))}
    ${quiet.length > 3 && line(sign('', 'list-bullets'), `${quiet.length - 3} more`, '', `/${c.params.shop}/notices`)}</ul></section>`
}

export default {
  title: 'Today',
  async load(c) {
    const shop = await shopOf(c)
    if (shop.status === 'draft') { void go(`/${c.params.shop}/open`, { replace: true }); return new Promise(() => {}) }       // its first days have a page of their own
    const [d, plan] = await Promise.all([get(`${api(c)}/today`), get(`${api(c)}/plan?days=2`)])
    return { shop, plan, ...d }
  },
  wait: () => html`<div class="page mist"><header class="head"><div><h1>Today</h1><p class="soft">${longDay()}</p></div></header>${bones(120, 48, 300)}</div>`,
  view(c) {
    const d = c.data, { shop, plan } = d, [one, next] = plan.days, left = d.tasks.some(t => !t.done) || one.due.length > 0, then = next.work.find(w => !w.done),
      done = !d.make.length && !left && !d.payments.length
    return html`<div class="page mist has-foot">${top('Today', { under: longDay() })}
      ${shop.status === 'suspended' && note('stop', `We stopped your shop${shop.stoppedWhy ? `: ${shop.stoppedWhy}` : ''}. Buyers cannot order. Orders that are paid go on.`)}
      ${shop.status === 'paused' && note('needs', html`Your shop takes no new orders. <a href="/${c.params.shop}/settings/orders">Change it</a>`)}
      <div class="two"><div class="stack">${done ? html`<section class="card empty">${pic('day-done')}<h2>All done for today</h2><p class="small soft">${then ? `Tomorrow: ${then.item} for ${then.buyer}` : next.holds ? 'Nothing to make tomorrow yet' : 'Tomorrow you are closed'}</p></section>
          <a class="quiet" href="/${c.params.shop}/days?day=${next.day}">See tomorrow</a>` : first(c, d, shop)}
        ${meanwhile(c, d)}${!done && yourDay(c, d, one)}</div>
      <aside class="stack">${waiting(c, d)}${d.sendBack.length > 0 && html`<section class="card"><h2>Send money back</h2><p class="small soft">From your own UPI app, to the number of the buyer.</p>
        <ul class="list">${d.sendBack.map(r => html`<li class="line"><span class="grow"><b>${rupees(r.paise)}</b><small>${r.buyer}, ${r.phone}</small></span>
        <button type="button" class="quiet" data-do="sent" data-id="${r.id}" data-words="${rupees(r.paise)} to ${r.buyer}">I sent it</button></li>`)}</ul></section>`}</aside></div></div>`
  },
  do: {
    money, task: tickTask, made: tick,
    start: async c => { await post(`${api(c)}/orders/${c.set.id}/step`, { to: 'in_progress' }); await c.go(`/${c.params.shop}/orders/${c.set.id}`) },
    done: c => markDone(noticesNow().find(n => n.id === c.set.id)),
    sent: c => sure('Did you send it?', `${c.set.words}. The order page of the buyer then says that it is on its way.`, 'Yes, I sent it', async () => { await post(`${api(c)}/refunds/${c.set.id}/sent`); await c.reload() }, { colour: 'green' }),
  },
}
/** A step is finished. Ten seconds to take it back. */
export async function tick(c) {
  const path = `${api(c)}/plan/${c.set.id}/done`, { allDone, order } = await post(path, { done: true })
  await c.reload()
  tell(allDone ? 'All steps are done. Say on the order page that it is ready' : 'Done', async () => { await post(path, { done: false }); await c.reload() })
  return order
}

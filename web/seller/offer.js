// A new offer, or a change of one: for which day, what buyers get, and a look at it before it is on.
import { tell } from '../shared/app.js'
import { html, icon } from '../shared/html.js'
import { get, No, post, put } from '../shared/net.js'
import { choose, field, main, send, sign } from '../shared/pieces.js'
import { addDays, day, dayKey, rupees, today } from '../shared/words.js'
import { line, rowOf, titled, told, way } from '../buyer/rows.js'
import { ticket } from './offer-ticket.js'
import { api, inRupees, toPaise } from './shop.js'

const KINDS = [['percent', 'Percent off'], ['rupees', 'Rupees off'], ['courier', 'Free courier']], A_LOT = 50, TIMES = ['50', '100']
const turn = (name, words, why, on, more = '') => html`<label class="tick ends"><span class="grow"><b>${words}</b><small>${why}</small></span><input class="switch" type="checkbox" name="${name}" ${on ? html`checked` : ''} ${more}></label>`
const fromSaved = o => ({ ...o, value: o.kind === 'rupees' ? inRupees(o.value) : o.value, from: dayKey(o.startsAt), until: addDays(dayKey(o.endsAt), -1), open: !o.code,
  least: o.leastPaise ? inRupees(o.leastPaise) : '',
  some: o.items.length ? 'yes' : 'no', times: !o.mostTimes ? '' : TIMES.includes(String(o.mostTimes)) ? String(o.mostTimes) : 'other',
  mostTimes: o.mostTimes ?? '', more: !!(o.leastPaise || o.items.length || o.mostTimes || o.once) })
/** The last day to order, so that it can still be made for the day itself. */
const lastDay = (event, noticeHours) => { const d = addDays(event.day, -Math.ceil(noticeHours / 24)); return d < today() ? today() : d }
/** Ten days are long enough to be seen, and short enough to be something special. */
const datesOf = (event, noticeHours) => { const until = lastDay(event, noticeHours); return { until, from: [addDays(until, -9), today()].sort()[1] } }
/** What is typed right now, so a tap never loses a word. What is not on the page keeps its value. */
function read(c) {
  const v = c.values, d = Object.assign(c.ui.d, v, { open: !!v.open })
  if (d.more) Object.assign(d, { once: !!v.once }, d.some === 'yes' && { items: c.data.items.filter(i => v[`item.${i.id}`]).map(i => i.id) })
  return d
}
const amount = d => d.kind === 'percent' ? Number(d.value) || 0 : d.kind === 'rupees' ? toPaise(d.value) ?? 0 : 0
const bodyOf = d => ({
  name: d.name, kind: d.kind, value: d.kind === 'percent' ? Number(d.value) : amount(d), from: d.from, until: d.until, code: d.open ? null : d.code, leastPaise: d.least ? toPaise(d.least) : null,
  items: d.some === 'yes' ? d.items : [], mostTimes: !d.times ? null : Number(d.times === 'other' ? d.mostTimes : d.times), once: !!d.once,
})
/** What the dearest item costs then, in full rupees for the buyer, as the bag counts it. */
function example(d, items) {
  const i = items.filter(x => x.paise && (d.some !== 'yes' || d.items.includes(x.id))).sort((a, b) => b.paise - a.paise)[0], much = amount(d)
  if (!i || !much || d.kind === 'courier' || (d.kind === 'percent' && much > 90)) return d.kind === 'rupees' ? 'Off the items, once for each order.' : undefined
  const off = Math.min(d.kind === 'percent' ? Math.ceil(i.paise * much / 10_000) * 100 : much, i.paise - 100)
  return `${i.title}: ${rupees(i.paise - off)}, not ${rupees(i.paise)}`
}

/** A new offer. The helper can fill it in by the address. It is read and turned on here, as any other. */
function asked(q, all) {
  const d = { kind: 'percent', value: 10, from: today(), until: addDays(today(), 7), open: true, some: 'no', times: '', items: [] }
  const number = k => /^\d{1,7}$/.test(q.get(k) ?? '') ? q.get(k) : undefined
  const old = all.offers.find(x => x.id === q.get('like'))
  const shown = all.events.find(x => x.name === (old?.name ?? q.get('event')))
  if (old) return { ...fromSaved(old), event: shown?.name, ...shown ? datesOf(shown, all.noticeHours) : { from: d.from, until: d.until } }
  const isDay = x => /^\d{4}-\d\d-\d\d$/.test(x ?? '') && x >= today(), until = q.get('until'), code = q.get('code')
  // A day that is still far away is not in the list of this page, but it may have an offer.
  const e = shown ?? (q.get('event') && isDay(q.get('on')) ? { name: q.get('event').slice(0, 40), day: q.get('on') } : undefined)
  if (KINDS.some(([k]) => k === q.get('kind'))) d.kind = q.get('kind')
  // Nothing was said about how much, so the field stays empty.
  if (q.has('kind')) d.value = number('value') ?? ''
  if (number('least')) Object.assign(d, { least: number('least'), more: true })
  if (/^[A-Z0-9]{4,12}$/.test(code ?? '')) Object.assign(d, { open: false, code })
  if (e) Object.assign(d, { event: shown?.name, name: e.name }, datesOf(e, all.noticeHours))
  else if (isDay(until)) d.until = until
  return d
}

const more = (d, items) => html`${field('least', 'Smallest order', { value: d.least, more: html`inputmode="numeric" placeholder="₹1,000"`, hint: 'Items only. The courier does not count.' })}
  ${choose('some', 'For which items?', [['no', 'All items'], ['yes', 'Only some']], d.some, { redraw: 'again' })}
  ${d.some === 'yes' && html`<div>${items.map(i => html`<label class="tick"><input type="checkbox" name="item.${i.id}" ${d.items.includes(i.id) ? html`checked` : ''} data-change="again" data-redraw><span>${i.title}</span></label>`)}</div>`}
  ${choose('times', 'How many times in all?', [['', 'No end'], ...TIMES.map(n => [n, n]), ['other', 'Another number']], d.times, { redraw: 'again' })}
  ${d.times === 'other' && field('mostTimes', html`<span class="unseen">How many times</span>`, { value: d.mostTimes, most: 6, more: html`inputmode="numeric"` })}${turn('once', 'Once for each person', 'We look at the phone number', d.once)}`
/** Look once more: what a buyer reads and pays, before it is on. */
const once = (c, { seen, body, much }) => html`<div class="page has-foot">${way('Offers', `/${c.params.shop}/offers`, { from: 'Offers' })}${titled('Look once more')}<div class="two"><div class="stack">
    ${ticket(seen, `Order until ${day(seen.until, { near: false })}${seen.leastPaise ? `, from ${rupees(seen.leastPaise)}` : ''}${seen.some ? ', on some things' : ''}`)}
    ${seen.example && html`<section class="card"><h2>${seen.example.title}</h2><dl class="sum">${line('Without the offer', rupees(seen.example.paise))}${line(seen.name, `− ${rupees(seen.example.savedPaise)}`)}${line('Total', rupees(seen.example.paise - seen.example.savedPaise), 'total')}</dl></section>`}
    ${seen.example === null && told('needs', 'warning-circle-fill', 'Nobody gets this',
      body.kind === 'courier' ? 'None of your items can be sent by courier' : 'None of these items is on your page with a price')}
    ${much && told('needs', 'warning-circle-fill', `This is ${body.value}%`, 'More than half of the price is gone then')}</div>
  <div class="stack"><section class="card list">${rowOf(sign('tap', 'clock-fill'), `${body.from > today() ? `Starts ${day(body.from, { near: false })}, ends` : 'Starts now, ends'} by itself`, `${day(body.until, { near: false })}, at midnight`)}
      ${seen.code && rowOf(sign('buyer', 'chat-text-fill'), 'Nobody sees it on your page', `Give people the code ${seen.code}`)}${rowOf(sign('money', 'shield-check-fill'), 'Old orders keep their price', '')}${rowOf(sign('needs', 'tag-fill'), 'Not on prices you give by hand', '')}</section>
    <div class="foot"><div class="stack">${main(c.data.o ? 'Save it' : much ? 'Yes, turn it on' : 'Turn it on', { do: 'on' })}<button type="button" class="quiet" data-do="back">Change it</button></div></div></div></div></div>`

export default {
  title: 'An offer', asks: true,
  async load(c) {
    const all = await get(`${api(c)}/offers`), { id } = c.params, o = all.offers.find(x => x.id === id)
    if (id && !o) throw new No('NOT_FOUND', 'This offer is no longer there.')
    c.ui.d ??= o ? { ...fromSaved(o), event: all.events.find(e => e.name === o.name)?.name } : asked(c.query, all)
    return { ...all, o }
  },
  view(c) {
    const { data, ui, params } = c, d = ui.d, at = `/${params.shop}/offers`, e = data.events.find(x => x.name === d.event), much = amount(d), lot = d.kind === 'percent' && much > A_LOT, wrong = d.from && d.until && d.until < d.from
    if (ui.once) return once(c, ui.once)
    return html`<form class="page has-foot" data-do="look">${way('Offers', data.o ? `${at}/${data.o.id}` : at, { from: 'Offers' })}${titled(data.o ? 'Change the offer' : 'New offer')}<div class="two"><div class="stack">
        <section class="card">${choose('event', 'For which day?', [...data.events.map(x => [x.name, x.name]), ['', 'No special day']], d.event ?? '', { redraw: 'event' })}
          ${!d.event && field('name', 'What is it called?', { value: d.name, most: 40, hint: 'Buyers read this', more: html`data-input="typing"` })}</section>
        <section class="card">${choose('kind', 'What do buyers get?', KINDS, d.kind, { redraw: 'again' })}
          ${d.kind !== 'courier' ? field('value', d.kind === 'percent' ? 'How many percent?' : 'How many rupees?', { value: d.value, most: 8, hint: example(d, data.items), more: html`inputmode="numeric" data-input="typing"` }) : html`<p class="small soft">You pay for the courier then.</p>`}
          ${lot && told('needs', 'warning-circle-fill', much % 10 ? 'That is more than half' : `Did you mean ${much / 10}%?`, `Above ${A_LOT}% we ask once more, before it goes on`)}</section>
        <section class="card ${wrong ? 'wrong-days' : ''}"><div class="both">${field('from', 'From', { value: d.from, type: 'date', more: html`data-change="again" data-redraw` })}${field('until', 'Until', { value: d.until, type: 'date', more: html`data-change="again" data-redraw` })}</div>
          ${wrong ? html`<p class="small red-words" role="alert">${icon('warning-circle')}The last day is before the first day.</p>`
            : html`<p class="small soft">The last day to order.${e && addDays(e.day, -Math.ceil(data.noticeHours / 24)) >= today() && ` You need ${data.noticeHours % 24 ? `${data.noticeHours} hours` : data.noticeHours === 24 ? '1 day' : `${data.noticeHours / 24} days`}, so all is ready for ${day(e.day, { near: false })}.`}</p>`}</section></div>
      <div class="stack"><section class="card">${turn('open', 'By itself, for everybody', 'No code to type', d.open, html`data-change="again" data-redraw`)}
          ${!d.open && field('code', 'The code', { value: d.code, most: 14, hint: '4 to 12 letters and numbers. Small or big letters are the same.', more: html`autocapitalize="characters" autocomplete="off" spellcheck="false" data-input="typing"` })}<hr>
          ${d.more ? more(d, data.items) : html`<button type="button" class="plain-blue" data-do="more">${icon('plus')}Add more, if you like</button><p class="small soft">Smallest order, only some items, how many times</p>`}</section>
        ${ticket({ name: d.name, kind: d.kind, value: much, code: d.open ? '' : d.code?.toUpperCase() }, d.until && !wrong ? `Order until ${day(d.until, { near: false })}` : '')}
        <div class="foot">${send('See it as a buyer', { off: wrong })}</div></div></div></form>`
  },
  do: {
    again: c => { read(c) },
    typing: c => { read(c); c.draw() },
    more: c => { Object.assign(read(c), { more: true }) },
    event(c) {
      const d = read(c), e = c.data.events.find(x => x.name === d.event)
      if (!e) return void (d.name = '')
      Object.assign(d, { name: e.name }, datesOf(e, c.data.noticeHours))
    },
    async look(c) {
      const d = read(c), body = bodyOf(d)
      c.ui.once = { seen: await post(`${api(c)}/offers/look`, body), body, much: d.kind === 'percent' && Number(d.value) > A_LOT }
      scrollTo(0, 0)
    },
    back: c => { c.ui.once = undefined },
    async on(c) {
      const { body } = c.ui.once, { o } = c.data
      await (o ? put(`${api(c)}/offers/${o.id}`, body) : post(`${api(c)}/offers`, body))
      tell(body.from > today() ? `Saved. It starts ${day(body.from)}` : 'It is on')
      await c.go(`/${c.params.shop}/offers`, { replace: true })
    },
  },
}

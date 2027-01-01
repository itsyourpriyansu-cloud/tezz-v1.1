// The settings of a shop, one small page for each thing.
import { html } from '../shared/html.js'
import { tell } from '../shared/app.js'
import { put, sendPhoto } from '../shared/net.js'
import { field, note, send, top } from '../shared/pieces.js'
import { icon } from '../shared/html.js'
import { clockHour } from '../shared/words.js'
import { api, keep, shopOf } from './shop.js'

const DAYS = [[1, 'Mon'], [2, 'Tue'], [3, 'Wed'], [4, 'Thu'], [5, 'Fri'], [6, 'Sat'], [0, 'Sun']], ALL = Array.from({ length: 24 }, (_, h) => `${String(h).padStart(2, '0')}:00`)
const hour = (name, words, value) => html`<label class="field">
  <span>${words}</span><select name="${name}">${[...new Set([...ALL, value])].sort().map(h => html`<option value="${h}" ${h === value ? html`selected` : ''}>${clockHour(h)}</option>`)}</select><span class="why" role="alert"></span></label>`
const number = (name, words, value, hint, min, max) => field(name, words, { value, hint, type: 'number', more: html`min="${min}" max="${max}" inputmode="numeric"` })
const tickBox = (name, words, on) => html`<label class="tick"><input type="checkbox" class="switch" role="switch" name="${name}" ${on ? html`checked` : ''}><b>${words}</b></label>`
const picture = (c, name, words) => { const now = name in c.ui ? c.ui[name] : c.data[name]; return html`<div class="row">${now ? html`<img class="photo small" src="${api(c)}/photos/${now}" alt="">` : html`<span class="photo small"></span>`}<label class="quiet">${icon('camera')}${words}<input class="unseen" type="file" accept="image/*" data-change="picture" data-name="${name}"></label></div>` }

/** Each part: its title, its fields, and what is sent. */
const PARTS = {
  orders: ['Hours and rules', ({ data: s }) => html`<section class="card">${tickBox('takingOrders', 'Take new orders', s.status === 'live')}${s.status === 'draft' && html`<p class="small soft">You can switch this on after we have opened your shop.</p>`}</section>
    <section class="card"><div class="both">${hour('opens', 'Open from', s.opens)}${hour('closes', 'Until', s.closes)}</div><fieldset><legend>Closed on</legend>
      <div class="wrap">${DAYS.map(([d, words]) => html`<label class="chip"><input type="checkbox" name="closed.${d}" ${s.closedWeekdays.includes(d) ? html`checked` : ''}>${words}</label>`)}</div></fieldset></section>
    <section class="card">${number('dayHolds', s.dayIn === 'orders' ? 'How many orders fit into a day?' : 'How much work fits into a day?', s.dayHolds, s.dayIn === 'orders' ? '' : s.weights.map(w => `${w.points} is ${w.name.toLowerCase()}`).join('. '), 0, 1000)}${number('noticeHours', 'How many hours before must people order?', s.noticeHours, '24 is one day, 72 are three', 0, 2160)}
      ${number('advancePercent', 'How much is paid first, in percent?', s.advancePercent, 'The rest is paid before it is handed over', 25, 100)}
        ${number('cancelHours', 'Free to cancel until how many hours before?', s.cancelHours, 'But only as long as you have not started. New rules count for new orders', 0, 720)}</section>`,
    (v, s) => ({ ...(s.status === 'live' || s.status === 'paused' ? { takingOrders: v.takingOrders } : {}), opens: v.opens, closes: v.closes, closedWeekdays: DAYS.map(([d]) => d).filter(d => v[`closed.${d}`]), dayHolds: +v.dayHolds, noticeHours: +v.noticeHours, advancePercent: +v.advancePercent, cancelHours: +v.cancelHours })],
  about: ['About the shop', c => { const s = c.data; return html`<section class="card">${picture(c, 'logo', 'Your logo')}${picture(c, 'cover', 'A wide photo on top')}</section>
    <section class="card">${field('name', 'Name', { value: s.name, most: 80 })}
      ${field('handle', 'Link', { value: s.handle, most: 30, hint: 'Old links go on working', more: html`autocapitalize="none" spellcheck="false"` })}
      ${field('about', 'A few words', { value: s.about, long: true, most: 500, must: false })}</section>
    <section class="card">${field('city', 'City', { value: s.city, most: 60 })}${field('area', 'Area', { value: s.area, most: 60, must: false })}
      ${field('whatsapp', 'WhatsApp number of the shop', { value: s.whatsapp, type: 'tel', most: 16, hint: 'We write there when something is new' })}
      ${field('instagram', 'Instagram', { value: s.instagram, most: 80, must: false, more: html`autocapitalize="none" spellcheck="false"` })}</section>` },
    (v, s, ui) => ({ ...v, about: v.about || null, area: v.area || null, instagram: v.instagram || null, ...('logo' in ui ? { logo: ui.logo } : {}), ...('cover' in ui ? { cover: ui.cover } : {}) })],
  address: ['Pick-up address', ({ data: s }) => html`<section class="card">${field('address', 'Address', { value: s.address?.address, long: true, most: 300 })}
    ${field('map', 'Link from Google Maps', { value: s.address?.map, must: false, most: 500 })}
    ${field('note', 'How do they find you?', { value: s.address?.note, must: false, hint: 'Such as: blue gate, second floor' })}
    ${note('money', 'Only people who have paid see it. Never on your page.')}</section>`,
    v => ({ address: { text: v.address, map: v.map || undefined, note: v.note || undefined } })],
  licence: ['Food licence', ({ data: s }) => html`<section class="card">${field('fssai', 'FSSAI number', { value: s.fssai, most: 14, more: html`inputmode="numeric"`, hint: '14 digits' })}
    ${field('fssaiEndsOn', 'It ends on', { value: s.fssaiEndsOn, type: 'date' })}
    <p class="small soft">You get it on foscos.fssai.gov.in. A home baker usually needs the small registration.</p></section>`, v => v],
  money: ['Where the money goes', ({ data: s }) => html`<section class="card">
    ${field('upi', 'Your UPI name', { value: s.money?.upi, most: 80, hint: 'Such as name@okaxis. Your payment app shows it in your profile', more: html`autocapitalize="none" autocomplete="off" spellcheck="false"` })}${note('needs', 'Please read it twice. Buyers pay straight to this name, and we never touch the money.')}</section>`, v => v],
  answers: ['Questions people ask', ({ data: s }) => html`<section class="card">
    <p class="small soft">What you leave empty is not shown.</p>${s.answers.map(a => field(`answer.${a.topic}`, a.question, { value: a.answer, long: true, most: 1000, must: false }))}</section>`, (v, s) => ({ answers: s.answers.map(a => ({ topic: a.topic, question: a.question, answer: v[`answer.${a.topic}`] || null })) })],
  quiet: ['Quiet hours', ({ data: s }) => html`<section class="card">${tickBox('on', 'No messages to my phone at night', s.quiet.on)}<div class="both">${hour('from', 'From', s.quiet.from)}
    ${hour('until', 'Until', s.quiet.until)}</div><p class="small soft">Only for you. When somebody feels ill, we wake you in any case.</p></section>`],
}
export default {
  title: c => PARTS[c.params.part]?.[0],
  load: c => shopOf(c, true),
  view: c => html`<form class="page has-foot" data-do="save">${top(PARTS[c.params.part][0], { back: true })}${PARTS[c.params.part][1](c)}<div class="foot">${send('Save')}</div></form>`,
  do: {
    async picture(c) { const file = c.el.files[0]; if (file) c.ui[c.set.name] = await sendPhoto(`${api(c)}/photos?for=logo`, file) },
    async save(c) {
      const part = c.params.part, body = part === 'quiet' ? c.values : PARTS[part][2](c.values, c.data, c.ui), s = await put(`${api(c)}/${part === 'quiet' ? 'quiet' : 'settings'}`, body)
      if (part !== 'quiet') keep(s.handle, s)
      tell('Saved')
      await c.go(`/${s.handle ?? c.params.shop}/${c.data.status === 'draft' && part !== 'quiet' ? 'open' : 'shop'}`, { replace: true })
    },
  },
}

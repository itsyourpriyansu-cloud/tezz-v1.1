// Four parts of the settings: the page of the shop, how buyers get it, the food licence, and where the money goes.
import { html, icon } from '../shared/html.js'
import { openSheet } from '../shared/app.js'
import { No } from '../shared/net.js'
import { field, sign } from '../shared/pieces.js'
import { addDays, day, dayKey, today } from '../shared/words.js'
import { line, rowOf, told } from '../buyer/rows.js'
import { api } from './shop.js'

const plain = html`autocapitalize="none" autocomplete="off" spellcheck="false"`
const shot = (c, name) => { const now = name in c.ui ? c.ui[name] : c.data.s[name]; return now && `${api(c)}/photos/${now}` }
const change = (name, label) => html`<label class="quiet small-tap">Change<span class="unseen">: ${label}</span><input class="unseen" type="file" accept="image/*" data-change="picture" data-name="${name}"></label>`
const pictures = c => {
  const logo = shot(c, 'logo'), cover = shot(c, 'cover')
  return html`<section class="card"><div class="row">${logo ? html`<img class="photo shop-photo" src="${logo}" alt="">` : html`<span class="photo shop-photo none tap">${icon('image')}</span>`}
      <div class="stack close start"><b>Shop photo</b>${change('logo', 'shop photo')}</div></div><hr>
    <b>Wide picture on top</b><label class="wide-photo">${cover ? html`<img class="photo" src="${cover}" alt="">` : html`<span class="photo none money">${icon('image')}</span>`}
      <span class="unseen">Change the wide picture</span><input class="unseen" type="file" accept="image/*" data-change="picture" data-name="cover"></label></section>`
}
const place = a => html`<section class="card">${field('address', 'Where buyers collect', { value: a?.address, long: true, most: 300, hint: 'Buyers see it only after they pay.' })}
  ${field('map', 'Map link', { value: a?.map, must: false, most: 500, more: html`inputmode="url" placeholder="maps.app.goo.gl/"` })}
  ${field('note', 'How do they find you?', { value: a?.note, must: false, hint: 'Such as: blue gate, second floor' })}</section>`
const webAddress = v => v && !/^https?:\/\//i.test(v) ? `https://${v}` : v
const placeOf = v => ({ text: v.address, map: webAddress(v.map.trim()) || undefined, note: v.note || undefined })

export const about = {
  title: 'Shop and page',
  left: c => { const { s } = c.data; return html`${pictures(c)}
    <section class="card">${field('name', 'Shop name', { value: s.name, most: 80 })}
      ${field('about', 'One line about you', { value: s.about, long: s.about?.length > 60 || s.about?.includes('\n'), most: 500, must: false })}
      <div class="both">${field('area', 'Area', { value: s.area, most: 60, must: false })}${field('city', 'City', { value: s.city, most: 60 })}</div>
      ${field('handle', 'Link', { value: s.handle, most: 30, hint: 'Old links go on working', more: plain })}</section>` },
  right: ({ data: { s } }) => html`<section class="card">${field('instagram', 'Instagram name', { value: s.instagram && `@${s.instagram}`, most: 80, must: false, more: plain })}
      ${field('whatsapp', 'WhatsApp number', { value: s.whatsapp, type: 'tel', most: 16, hint: 'Notices about orders go to the number you sign in with' })}</section>
    ${s.handover.includes('pickup') && place(s.address)}`,
  under: ({ data: { s } }) => ['live', 'paused'].includes(s.status) && html`<a class="quiet" href="${s.link}" target="_blank" rel="noopener">See it as a buyer</a>`,
  /** The address is sent when there is one, or was one: an empty box may not take it away without a word. */
  body: (v, s, ui) => ({
    name: v.name, handle: v.handle, city: v.city, whatsapp: v.whatsapp, about: v.about || null, area: v.area || null, instagram: v.instagram || null,
    ...v.address || s.address ? { address: placeOf(v) } : {}, ...'logo' in ui ? { logo: ui.logo } : {}, ...'cover' in ui ? { cover: ui.cover } : {},
  }),
}

const WAYS = {
  pickup: ['storefront-fill', 'They collect it', 'At your place, in your open hours'], buyer_cab: ['map-pin-fill', 'They send a cab', 'The buyer books and pays it'],
  courier: ['package-fill', 'Courier', 'You bring it to the courier'],
}
export const address = {
  title: 'How buyers get it',
  left: ({ data: { s }, params }) => html`<section class="card list">${s.handover.map(h => { const [name, title, words] = WAYS[h]; return rowOf(sign('money', name), title, words) })}</section>
    ${s.handover.includes('pickup') && (s.address ? html`<section class="card list"><h2>Where buyers collect</h2>
      ${rowOf(sign('tap', 'map-pin-fill'), s.address.address, s.address.note, { to: `/${params.shop}/settings/about`, end: html`<b class="does">Change</b>` })}</section>` : place())}`,
  right: () => html`${told('tap', 'map-pin-fill', '', 'Only people who have paid see your address. It never stands on your page.')}${told('tap', 'package-fill', '', 'These are the ways that fit your kind of shop.')}`,
  /** Nothing to save when the address is there: it is changed on "Shop and page". */
  saves: s => s.handover.includes('pickup') && !s.address,
  body: v => ({ address: placeOf(v) }),
}

const SOON = 30, daysTo = d => Math.round((new Date(d) - new Date(today())) / 86_400_000)
const inFours = n => n.replace(/(\d{4})(?=\d)/g, '$1 ')
const howLong = n => n === 0 ? 'today' : n === 1 ? 'tomorrow' : n < 14 ? `in ${n} days` : `in ${Math.round(n / 7)} weeks`
/** Looked up by us, still good for a while, and nobody is typing a new one. */
const isRight = ({ data: { s }, ui }) => !ui.fresh && s.fssaiCheckedAt && s.fssaiEndsOn && daysTo(s.fssaiEndsOn) > SOON
export const licence = {
  title: 'Food licence',
  left(c) {
    const { s } = c.data, left = s.fssaiEndsOn ? daysTo(s.fssaiEndsOn) : undefined, after = s.fssaiEndsOn && day(s.fssaiEndsOn, { near: false })
    if (isRight(c)) return html`${told('money', 'check-circle-fill', 'Your licence is right', `Looked up on ${day(s.fssaiCheckedAt, { near: false })} ${dayKey(s.fssaiCheckedAt).slice(0, 4)}.`)}
      <section class="card"><dl class="sum"><div class="total"><dt>FSSAI number</dt><dd class="number">${inFours(s.fssai)}</dd></div>${line('Runs until', `${after} ${s.fssaiEndsOn.slice(0, 4)}`)}</dl></section>`
    return html`${left < 0 ? told('stop', 'warning-circle-fill', 'Your licence is over', 'Nobody can order until you send the new one. Open orders go on.')
      : left <= SOON ? told('needs', 'warning-circle-fill', `Your licence ends ${howLong(left)}`, `After ${after} nobody can order until you send the new one. Open orders go on.`)
      : s.fssai && !s.fssaiCheckedAt && told('tap', 'clock-fill', 'We look it up', 'A person compares your number with the list of FSSAI.')}
      <section class="card">${field('fssai', 'Your FSSAI number', { value: inFours(s.fssai ?? ''), most: 20, more: html`inputmode="numeric" autocomplete="off"`, hint: '14 numbers, on your paper.' })}
      ${field('fssaiEndsOn', 'It ends on', { value: s.fssaiEndsOn, type: 'date', more: html`min="${today()}" max="${addDays(today(), 3660)}"` })}</section>`
  },
  right: () => html`${told('tap', 'info-fill', 'No number yet?', html`Every food shop needs one, also at home. A small kitchen only registers, on the <a class="text-link" href="https://foscos.fssai.gov.in" target="_blank" rel="noopener noreferrer">FSSAI page</a>.`)}
    ${told('tap', 'eye-fill', '', 'Buyers see the number on your page.')}`,
  button: 'Send it in', saves: (s, c) => !isRight(c),
  under: c => isRight(c) && html`<button type="button" class="quiet" data-do="fresh">I have a new number</button>`,
  body(v) {
    const n = v.fssai.replace(/\s/g, '')
    if (!/^\d{14}$/.test(n)) throw new No('BAD_INPUT', /^\d+$/.test(n) ? `That is ${n.length} ${n.length === 1 ? 'number' : 'numbers'}. It needs 14.` : 'Only numbers, please. It needs 14.', { field: 'fssai' })
    return { fssai: n, fssaiEndsOn: v.fssaiEndsOn }
  },
  do: { fresh: c => { c.ui.fresh = true } },
}

const LIKE = 'It looks like name@okhdfcbank.'
function upiFault(upi) {
  const [name, bank, ...more] = upi.split('@')
  return !upi.includes('@') ? `The @ is missing. ${LIKE}` : !name ? `Something is missing before the @. ${LIKE}` : !bank ? `Something is missing after the @. ${LIKE}`
    : more.length || !/^[\w.-]{2,60}@[a-zA-Z]{2,20}$/.test(upi) ? `This is not a UPI name. ${LIKE}` : undefined
}
export const money = {
  title: 'Where money goes',
  left: ({ data: { s } }) => html`<section class="card">${field('upi', 'Your UPI name', { value: s.money?.upi, most: 80, hint: 'Buyers pay you directly. We never hold your money.', more: plain })}
      ${s.money?.upi && html`<button type="button" class="quiet" data-do="test">Test it with ₹1</button>`}</section>
    ${s.money?.way === 'bank' && s.money.on && html`<section class="card list"><h2>Payments confirm by themselves</h2>${rowOf(sign('money', 'shield-check-fill'), 'The bank tells us when a buyer has paid', 'You do not have to look')}</section>`}`,
  right: ({ data: { s } }) => s.money?.way === 'bank' ? told('needs', 'warning-circle-fill', '', 'When you save a UPI name here, buyers pay to that name, and you look in your bank app yourself.')
    : told('tap', 'info-fill', '', 'With your own UPI name, you look in your bank app and tap "It is there". Orders wait until then.'),
  body(v) {
    const upi = v.upi.trim(), fault = upiFault(upi)
    if (fault) throw new No('BAD_INPUT', fault, { field: 'upi' })
    return { upi }
  },
  do: {
    /** Their own payment app shows whose name stands behind it. Nobody can look that up for them. */
    async test(c) {
      const { s } = c.data, to = `upi://pay?${new URLSearchParams({ pa: s.money.upi, pn: s.name, am: '1.00', cu: 'INR', tn: 'Test' })}`.replaceAll('+', '%20'), q = (await import('../shared/qr.js')).qr(to)
      openSheet({ title: 'Pay yourself ₹1', view: () => html`<div class="stack"><p>Scan this with another phone. The payment app shows the name of your bank account. If it is not yours, the UPI name is wrong.</p>
        <svg class="qr" viewBox="0 0 ${q.size} ${q.size}" role="img" aria-label="Code to scan, for ₹1 to ${s.money.upi}"><path d="${q.path}"/></svg><p class="small soft middle">${s.money.upi}</p>
        <a class="quiet" href="${to}" target="_top">${icon('arrow-square-out')}Open my payment app</a></div>` })
    },
  },
}

// Everything that can be set, in groups. Each row says how it stands now.
import { html } from '../shared/html.js'
import { tell } from '../shared/app.js'
import { forget, get, post, put } from '../shared/net.js'
import { sign, sure } from '../shared/pieces.js'
import { clockHour, count } from '../shared/words.js'
import { rowOf, titled, way } from '../buyer/rows.js'
import { face } from './pet.js'
import { api, hoursWords, keep, shopOf } from './shop.js'

const PETS = { cat: 'the cat', lion: 'the lion', dog: 'the dog' }, NAMES = { instagram: 'Instagram', facebook: 'Facebook', whatsapp: 'WhatsApp' }
const part = (title, rows) => html`<section class="card list">${title && html`<h2>${title}</h2>`}${rows}</section>`
/** "Half now. Free until you start" */
const rules = s => `${s.advancePercent === 100 ? 'All of it' : s.advancePercent === 50 ? 'Half' : `${s.advancePercent}%`} now. ${s.cancelHours ? `Free until ${count(s.cancelHours % 24 ? s.cancelHours : s.cancelHours / 24, s.cancelHours % 24 ? 'hour' : 'day')} before` : 'Free until you start'}`
const links = list => { const on = list?.filter(x => x.account?.on).map(x => NAMES[x.channel]) ?? []; return on.length ? `${on.join(', ').replace(/, (?=[^,]+$)/, ' and ')} connected` : 'Not connected' }

export default {
  title: 'Settings',
  async load(c) {
    const s = await shopOf(c, true), ask = path => get(`${api(c)}/${path}`).catch(() => undefined)
    const [flows, channels, helpers] = await Promise.all([ask('flows'), ask('channels'), s.role === 'owner' ? ask('helpers') : undefined])
    return { s, on: flows?.flows.filter(f => f.on).length ?? 0, channels, people: helpers?.filter(p => p.role !== 'owner').length ?? 0 }
  },
  view({ data: { s, on, channels, people }, params }) {
    const at = `/${params.shop}`, set = `${at}/settings`, owner = s.role === 'owner', told = s.answers.filter(a => a.answer).length
    const row = (kind, icon, title, words, to) => rowOf(sign(kind, icon), title, words, { to })
    const replies = html`${row('tap', 'paper-plane-tilt-fill', 'Automatic replies', on ? `${on} ${on === 1 ? 'is' : 'are'} on` : 'None is on', `${at}/flows`)}
      ${row('buyer', 'instagram-logo', 'Instagram and WhatsApp', links(channels), `${at}/channels`)}`
    return html`<div class="page">${way('Shop', `${at}/shop`, { from: 'Shop' })}${titled('Settings')}<div class="two"><div class="stack">
      ${part('Shop', html`${owner && html`${row('tap', 'storefront-fill', 'Shop and page', '', `${set}/about`)}${row('tap', 'clock-fill', 'Days and hours', hoursWords(s), `${set}/orders`)}
          ${row('tap', 'map-pin-fill', 'How buyers get it', s.address?.address ?? 'No address yet', `${set}/address`)}`}
        ${row('tap', 'link-simple', 'Links', owner ? 'A picture to scan, and your own domain' : 'A picture to scan', `${at}/links`)}
        ${owner && s.food && row(s.missing.includes('fssai') ? 'needs' : 'money', 'shield-check-fill', 'Food licence', !s.fssai ? 'Not there yet' : s.missing.includes('fssai') ? 'It is over. Please renew it' : `FSSAI ${s.fssai}`, `${set}/licence`)}`)}
      ${part('Replies', html`${owner && html`${rowOf(face(s.helper), 'Your helper', `${s.helper.name}, ${PETS[s.helper.pet]}`, { to: `${set}/helper` })}
          ${row('needs', 'star-fill', `What ${s.helper.name} knows`, 'And try it like a buyer', `${set}/knows`)}
          ${row('tap', 'chat-text-fill', 'Saved answers', `${told} of ${count(s.answers.length, 'question')}`, `${set}/answers`)}`}${replies}`)}</div>
      <div class="stack">${owner && html`${part('Money', html`${row('money', 'currency-inr', 'Pay now and cancelling', rules(s), `${set}/pay`)}${row('money', 'bank-fill', 'Where money goes', s.money?.upi ?? 'No UPI name yet', `${set}/money`)}`)}
        ${part('People', row('tap', 'users-fill', 'Helpers', people ? count(people, 'person', 'people') : 'Nobody yet', `${at}/helpers`))}`}
        ${part('', html`${owner && s.status === 'live' && rowOf(sign('needs', 'moon-fill'), 'Take a break', 'Buyers can look, not order', { tap: 'rest' })}
          ${owner && s.status === 'paused' && rowOf(sign('needs', 'sun-fill'), 'End the break', 'Buyers can order again', { tap: 'work' })}
          ${row('tap', 'bell-fill', 'Notices', s.quiet.on ? `Quiet from ${clockHour(s.quiet.from)} to ${clockHour(s.quiet.until)}` : 'Also at night', `${set}/quiet`)}
          ${row('needs', 'question-fill', 'Help', `And what ${s.helper.name} can get wrong`, `${at}/help`)}${row('', 'storefront', 'Your shops', 'Or open a new one', '/?all')}
          ${rowOf(sign('', 'sign-out'), 'Sign out', '', { tap: 'out' })}${rowOf(sign('', 'device-mobile'), 'Sign out on all phones', '', { tap: 'outAll' })}`)}</div></div></div>`
  },
  do: {
    rest: c => sure('Take a break?', 'Your page stays, but nobody can order. Orders that are booked stay as they are.', 'Start the break', () => orders(c, false), { colour: '' }),
    work: c => orders(c, true),
    out: async () => { await post('/api/sign-out'); forget(); location.assign('/sign-in') },
    outAll: () => sure('Sign out everywhere?', 'Every phone needs a new code then. Good when a phone is lost.', 'Sign out everywhere',
      async () => { await post('/api/sign-out-everywhere'); forget(); location.assign('/sign-in') }),
  },
}
async function orders(c, takingOrders) {
  keep(c.params.shop, await put(`${api(c)}/settings`, { takingOrders }))
  tell(takingOrders ? 'Buyers can order again' : 'You are on a break')
  await c.reload()
}

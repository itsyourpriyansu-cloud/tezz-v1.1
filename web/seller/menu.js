// The shop itself: its link, its rules, its people, its money.
import { clockHour } from '../shared/words.js'
import { html, icon } from '../shared/html.js'
import { tell } from '../shared/app.js'
import { post } from '../shared/net.js'
import { copy, sure, top } from '../shared/pieces.js'
import { api, shopOf } from './shop.js'

const link = s => `${location.origin.replace('//seller.', '//').replace('//localhost', '//buyer.localhost')}/${s.handle}`
const line = (to, sign, words, why) => html`<li><a class="line" href="${to}">${icon(sign)}<span class="grow"><b>${words}</b><small>${why}</small></span>${icon('caret-right')}</a></li>`
export default {
  title: 'Shop',
  load: c => shopOf(c, true),
  view({ data: s, params }) {
    const at = `/${params.shop}`, owner = s.role === 'owner'
    return html`<div class="page has-foot wide">${top(s.name, { under: s.kindName })}
      <section class="card"><h2>Your link</h2><p class="small">${link(s).replace(/^https?:\/\//, '')}</p><p class="small soft">Put it into your Instagram profile.</p><div class="wrap">
        <button type="button" class="quiet" data-do="copy">${icon('copy')}Copy</button>
        <button type="button" class="quiet" data-do="share">${icon('share-network')}Share</button>${['live', 'paused'].includes(s.status) && html`<a class="quiet" href="${link(s)}" target="_blank">${icon('arrow-square-out')}See it</a>`}</div></section>
      ${owner && html`<ul class="card list">${s.status === 'draft' && line(`${at}/open`, 'storefront', 'Open my shop', 'See what is missing')}
        ${line(`${at}/settings/orders`, 'clock', 'Hours and rules', 'When you work, and how much fits into a day')}
        ${line(`${at}/settings/about`, 'pencil-simple', 'About the shop', 'Name, photos, words, Instagram')}
        ${line(`${at}/settings/address`, 'map-pin', 'Pick-up address', 'Buyers see it after they have paid')}${s.food && line(`${at}/settings/licence`, 'check-circle', 'Food licence', s.fssai ? `FSSAI ${s.fssai}` : 'Not there yet')}${line(`${at}/settings/answers`, 'chat-text', 'Questions people ask', `${s.answers.filter(a => a.answer).length} of ${s.answers.length} answered`)}</ul>
      <ul class="card list">${line(`${at}/money`, 'currency-inr', 'Money', 'What came in, and what goes back')}
        ${line(`${at}/settings/money`, 'lock-simple', 'Where the money goes', s.money?.upi ?? 'No UPI name yet')}
        ${line(`${at}/helpers`, 'user-circle', 'People who help', 'They see orders, but never the money')}</ul>`}
      <ul class="card list">${line(`${at}/settings/quiet`, 'bell', 'Quiet hours', s.quiet.on ? `From ${clockHour(s.quiet.from)} to ${clockHour(s.quiet.until)}` : 'Off')}
        ${line('/?all', 'storefront', 'My other shops', 'Or open a new one')}</ul>
      <button type="button" class="quiet" data-do="out">${icon('sign-out')}Sign out</button><button type="button" class="plain" data-do="outAll">Sign out on all phones</button></div>`
  },
  do: {
    copy: c => copy(link(c.data), tell),
    share: async c => { if (navigator.share) await navigator.share({ title: c.data.name, url: link(c.data) }).catch(() => {}); else await copy(link(c.data), tell) },
    out: async () => { await post('/api/sign-out'); location.assign('/sign-in') },
    outAll: () => sure('Sign out everywhere?', 'Every phone needs a new code then. Good when a phone is lost.', 'Sign out everywhere',
      async () => { await post('/api/sign-out-everywhere'); location.assign('/sign-in') }),
  },
}

// One shop: open it or not, look up its licence, stop it, take one item off. The seller reads what we write about it.
import { openSheet, tell } from '../shared/app.js'
import { html, icon } from '../shared/html.js'
import { get, post } from '../shared/net.js'
import { field, main, send, sign } from '../shared/pieces.js'
import { count, day, dayKey, hour, rupees, today, within } from '../shared/words.js'
import { line, noPhoto, rowOf, titled, told, way } from '../buyer/rows.js'
import { because, byWhom, KEPT, look, STATE } from './ask.js'
import { logRow } from './log.js'
import { stuckRow } from './parts.js'

const SHOWN = 3, date = d => `${day(d, { near: false })} ${dayKey(d).slice(0, 4)}`, at = d => `${within(day(d))}, ${hour(d)}`, who = l => byWhom(l.who)
/** What a shop has to repair most often. A tap writes the words into the box, and they can be changed there. */
const FIX = {
  'Food licence': 'We cannot find your food licence. Please look at the number again.',
  Photos: 'Some photos are not your own. Please use photos of your own work.',
  Prices: 'Some prices are missing or look wrong. Please look at them again.', 'Something else': '',
}
/** The card that stands on top while something is decided: [title, words, label, button]. */
const ASK = {
  stop: s => [`Stop ${s.name}?`, `Buyers cannot open its page or order. ${s.openOrders ? `${count(s.openOrders, 'open order')} ${s.openOrders === 1 ? 'stays' : 'stay'}, and the seller still finishes them.` : 'No order is open now.'}`, 'Reason. The seller reads this', 'Stop the shop'],
  go_on: s => [`Let ${s.name} sell again?`, 'It stays on a break until the seller opens it.', 'Reason', 'Let it sell again'],
  off: (s, name) => [`Take "${name}" off?`, 'Buyers do not see it any more. Orders that are paid stay. The shop stays open.', 'Reason. The seller reads this', 'Take it off'],
  back: (s, name) => [`Allow "${name}" again?`, 'The seller can then show it again.', 'Reason', 'Allow it'],
}
function asks(s, { ask, name, fix, words }) {
  if (ask === 'no') return html`<section class="card"><h2>What should they fix?</h2><div class="wrap">${Object.keys(FIX).map(k => html`<button type="button" class="chip small" data-do="fix" data-what="${k}" aria-pressed="${String(fix === k)}">${k}</button>`)}</div>
    <label class="field"><span class="unseen">Your words</span><textarea name="reason" maxlength="500" placeholder="Write it for the seller">${words ?? ''}</textarea><small>The seller reads exactly these words.</small><span class="why" role="alert"></span></label></section>`
  const [title, about, label, button] = ASK[ask](s, name)
  return html`<section class="card"><h2>${title}</h2><p>${about}</p>${field('reason', label, { long: true, most: 500, hint: KEPT })}
    <div class="pair"><button type="button" class="quiet" data-do="notNow">Not now</button><button class="quiet ${ask === 'stop' || ask === 'off' ? 'stop' : ''}">${button}</button></div></section>`
}
/** By hand, on the public page of FSSAI: there is a "prove that you are a person" there, and no program may answer it. */
const licence = s => html`<section class="card"><h2>Food licence</h2><div class="row ends"><b class="number">${s.fssai}</b><button type="button" class="plain small" data-do="copyNumber">${icon('copy')}Copy</button></div>
  <p class="small soft">Look it up on the FSSAI page, under "FBO Search". Name, place and the last day must be the same.</p>
  <a class="quiet" href="https://foscos.fssai.gov.in/" target="_blank" rel="noreferrer">Open the FSSAI page</a>
  <label class="row"><input type="checkbox" name="seen"><span>It is right: the number is there, and it belongs to this shop</span></label>
  ${field('endsOn', 'Valid until, as it says there', { type: 'date', value: s.fssaiEndsOn ?? '', more: html`min="${today()}"`, hint: 'The shop typed this day. Please correct it if the page says another one.' })}</section>`
const item = s => i => rowOf(i.photo ? html`<img class="photo small" src="/api/photos/${i.photo}?small" loading="lazy" alt="">` : noPhoto(i.title, 'small'), i.title,
  i.offWhy ? `Taken off: "${i.offWhy}"` : i.fromPaise ? `From ${rupees(i.fromPaise)}` : 'No price', { to: `/shops/${s.id}?item=${i.id}` })
const items = (s, all) => html`<section class="card list"><h2>${count(s.items.length, 'item')} and prices</h2>${s.items.slice(0, all ? undefined : SHOWN).map(item(s))}
  ${!s.items.length && html`<p class="soft">Nothing for sale yet.</p>`}${!all && s.items.length > SHOWN && rowOf(sign('tap', 'list-checks'), `See all ${s.items.length}`, '', { tap: 'all' })}</section>`
const knows = s => html`<section class="card"><h2>What the AI knows</h2><dl class="sum">${line('Shop answers', `${s.answers.have} of ${s.answers.of}`)}${line('Items on the page', s.items.filter(i => i.live).length)}${line('Replies marked as wrong', s.wrong)}</dl></section>`
const insta = s => s.instagram && html`<a class="quiet" href="https://www.instagram.com/${s.instagram.replace(/^@/, '')}" target="_blank" rel="noreferrer">Look at their Instagram</a>`

/** A shop that asked to open. */
const asking = s => html`<section class="card"><div class="row">${s.logo ? html`<img class="photo small" src="/api/photos/${s.logo}?small" alt="">` : noPhoto(s.name, 'small')}<span class="grow"><b>${s.kind}</b><p class="small soft">${s.owner?.name ? `By ${s.owner.name}` : `The owner's number ends in ${s.owner?.phoneEnds}`}</p></span></div>
  ${s.about && html`<p class="asked">${s.about}</p>`}<dl class="sum">${line('Area', [s.area, s.city].filter(Boolean).join(', ') || 'Not written')}${s.food && line('Food licence', s.fssai ? 'To look up' : 'Missing')}${line('Asked', `${day(s.check.at)}, ${hour(s.check.at)}`)}</dl>${insta(s)}</section>`
const facts = (s, over) => html`<section class="card"><dl class="sum">${line('State', STATE[s.status][1], s.status === 'live' ? 'green' : '')}${line('Kind', s.kind)}${line('Owner', s.owner?.name ?? `Number ends in ${s.owner?.phoneEnds}`)}${line('With us since', date(s.since))}${line('Paid orders', s.orders)}
    ${line('Open orders', s.openOrders)}${line('Complaints', s.complaints)}${line('Stars', s.stars.count ? `${s.stars.average}, from ${count(s.stars.count, 'buyer')}` : 'None yet')}${line('Helpers', s.helpers)}
    ${s.fssai && html`${line('Food licence', s.fssai)}${line('Valid until', `${s.fssaiEndsOn ? date(s.fssaiEndsOn) : 'Not known'}${over ? ', over' : ''}`)}${line('Looked up', s.fssaiCheckedAt ? date(s.fssaiCheckedAt) : 'Not yet')}`}</dl>
  ${s.link ? html`<a class="quiet" href="${s.link}" target="_blank" rel="noreferrer">See the page as a buyer</a>` : insta(s)}</section>`
const can = s => html`<section class="card list"><h2>What you can do</h2>${rowOf(sign('tap', 'phone-fill'), 'Call the owner', 'You say why, and then you see the number', { tap: 'phone' })}
  ${s.status === 'suspended' ? rowOf(sign('money', 'storefront-fill'), 'Let it sell again', 'The seller opens it then', { tap: 'goOn' }) : s.status !== 'draft' && rowOf(sign('stop', 'prohibit-fill'), 'Stop this shop', 'Buyers cannot order any more', { tap: 'stop' })}</section>`

function noteOf(s, over) {
  const last = of => s.log.find(l => of.includes(l.action)), l = last(['shop.yes', 'shop.no']), stop = last(['shop.stop'])
  if (over) return told('tap', 'info-fill', 'Nothing left to decide', l && `${who(l)} ${l.action === 'shop.yes' ? 'opened this shop' : 'said "not yet"'} ${at(l.at)}.`)
  if (s.status === 'suspended') return told('stop', 'prohibit-fill', stop ? `Stopped ${at(stop.at)}` : 'Stopped', `${stop ? who(stop) : 'We'} wrote: "${s.stoppedWhy}"`)
  return s.status === 'draft' && s.check?.status === 'no' && told('needs', 'hand-palm-fill', 'We said "not yet"', `${l ? who(l) : 'We'} wrote: "${s.check.reason}"`)
}
export default {
  title: c => c.data.name, async load(c) { const [s, stuck] = await Promise.all([look(`/api/shops/${c.params.id}`), get('/api/stuck')]); return { ...s, stuck: stuck.filter(x => x.shopId === s.id) } },
  view({ data: s, ui, query }) {
    const waiting = s.check?.status === 'waiting' && s.status === 'draft', toLookUp = s.fssai && !s.fssaiCheckedAt && s.status !== 'draft', decides = s.may && !ui.ask && (waiting || toLookUp)
    const one = s.items.find(i => i.id === query.get('item')), from = waiting ? ['Your desk', '/'] : ['All shops', '/shops']
    return html`<form class="page ${s.may && (decides || ui.ask === 'no') ? 'has-foot' : ''}" data-do="${ui.ask ? 'yes' : 'decide'}">${way(from[0], one ? `/shops/${s.id}` : from[1], { from: one ? s.name : from[0] })}${titled(one ? one.title : s.name)}
      <div class="two"><div class="stack">${ui.ask && asks(s, ui)}${one ? oneItem(one, s.may && !ui.ask) : html`${noteOf(s, ui.over)}${waiting ? asking(s) : facts(s, s.fssaiEndsOn && s.fssaiEndsOn < today())}${decides && s.food && s.fssai && licence(s)}
        ${s.stuck.length > 0 && html`<section class="card list"><h2>Stuck here</h2>${s.stuck.map(x => stuckRow(x, { shop: false }))}</section>`}${items(s, ui.all)}
        ${!waiting && html`<section class="card list"><h2>What we did here</h2>${s.log.slice(0, SHOWN).map(l => logRow(l, { shop: false }))}${s.log.length > SHOWN && rowOf(sign('tap', 'notebook-fill'), 'See all of it', '', { to: `/log?shop=${s.id}` })}</section>`}`}</div>
      <div class="stack">${!one && html`${knows(s)}${s.may && !waiting && can(s)}${waiting && html`<section class="card"><dl class="sum">${line('Buyers can pay', s.hasMoney ? 'Yes, to the seller' : 'Not yet')}${line('Address for pick up', s.hasAddress ? 'Written' : 'Not yet')}</dl></section>`}
        ${s.may && ui.ask === 'no' ? html`<div class="foot"><div class="stack">${send('Send it')}<button type="button" class="quiet" data-do="notNow">Go back</button></div></div>`
          : decides && html`<section class="card">${field('reason', 'What did you look at?', { most: 500, hint: waiting ? 'The seller reads it too. It is kept in the log.' : KEPT })}</section>
          <div class="foot"><div class="stack">${send(waiting ? 'Open this shop' : 'The licence is right')}${waiting && html`<button type="button" class="quiet" data-do="notYet">Not yet</button>`}</div></div>`}`}</div></div></form>`
  },
  do: {
    async decide(c) {
      const s = c.data, what = s.status === 'draft' ? 'yes' : 'licence'
      await once(c, () => post(`/api/shops/${s.id}`, { what, reason: because(c.values), ...s.food ? { fssai: s.fssai, seen: c.values.seen, endsOn: c.values.endsOn } : {} }), what === 'yes' ? 'The shop is open. They hear of it now' : 'Written down')
    },
    async yes(c) {
      const { ask, item } = c.ui, reason = because(c.values), at = `/api/shops/${c.data.id}`
      await once(c, () => item ? post(`${at}/items/${item}`, { off: ask === 'off', reason }) : post(at, { what: ask, reason }), 'Done')
    },
    notYet: c => up(c, { ask: 'no', fix: undefined, words: '' }), stop: c => up(c, { ask: 'stop' }), goOn: c => up(c, { ask: 'go_on' }), notNow: c => up(c, {}), all: c => { c.ui.all = true },
    item: c => up(c, { ask: c.set.off ? 'off' : 'back', item: c.set.id, name: c.set.name }),
    fix: c => { c.ui.fix = c.set.what; c.ui.words = FIX[c.set.what]; c.draw(); const box = document.querySelector('[name=reason]'); box.value = c.ui.words; box.focus() },
    phone: c => openSheet({
      title: 'Call the owner', ui: {}, view: x => x.ui.phone ? html`<a class="go" href="tel:${x.ui.phone}"><span>${icon('phone-fill')}<b>${x.ui.phone}</b></span></a>` : html`<form class="stack" data-do="show">${field('reason', 'Why do you need the number?', { most: 300, hint: KEPT })}${send('Show the number')}</form>`,
      do: { async show(x) { x.ui.phone = (await post(`/api/shops/${c.data.id}/phone`, { reason: because(x.values) })).phone } },
    }),
    async copyNumber(c) { try { await navigator.clipboard.writeText(c.data.fssai); tell('Copied') } catch { tell(c.data.fssai) } },
  },
}
const oneItem = (i, may) => html`<section class="card">${i.photo && html`<img class="big-photo" src="/api/photos/${i.photo}" alt="">`}<dl class="sum">${line('Price', i.fromPaise ? `From ${rupees(i.fromPaise)}` : 'None')}${i.allergens?.length > 0 && line('Can cause an allergy', i.allergens.join(', '))}</dl>${i.about && html`<p class="asked">${i.about}</p>`}
  ${i.offWhy && html`<p class="small soft">Taken off ${at(i.offAt)}: "${i.offWhy}"</p>`}${may && html`<button type="button" class="quiet ${i.offWhy ? '' : 'stop'}" data-do="item" data-id="${i.id}" data-off="${i.offWhy ? '' : 'yes'}" data-name="${i.title}">${i.offWhy ? 'Allow it again' : 'Take it off'}</button>`}</section>`
/** The card on top: what it asks. Without one it goes away. */
function up(c, next) {
  for (const k of ['ask', 'item', 'name', 'over']) c.ui[k] = next[k]
  Object.assign(c.ui, next)
  c.draw()
  scrollTo({ top: 0 })
  if (next.ask) document.querySelector('.card [name=reason]')?.focus({ preventScroll: true })
}
/** Somebody else may have decided it a moment ago. Then the page says who. */
async function once(c, work, words) {
  let over = false
  try { await work() } catch (err) { if (err.code !== 'NOTHING_TO_DECIDE') throw err; over = true }
  for (const k of ['ask', 'item', 'name']) c.ui[k] = undefined
  c.ui.over = over
  await c.reload()
  if (!over) tell(words)
}

// The questions and steps of one order that need a few words more than one tap.
import { openSheet, tell } from '../shared/app.js'
import { html } from '../shared/html.js'
import { get, post } from '../shared/net.js'
import { field, monthOf, monthSpan, note, photoPicker, photoTaps, send, sure } from '../shared/pieces.js'
import { clockHour, day, dayKey, hourKey, rupees, today, when } from '../shared/words.js'
import { api, hoursOf, inRupees, toPaise } from './shop.js'

/** Sends one thing and shows the order as it is then. */
export const act = (path, body) => async c => { c.data.o = await post(`${api(c)}/orders/${c.params.id}/${path}`, body) }
const sheet = (c, title, view, work, more = {}) => openSheet({ title, ui: more.ui, view: x => html`<form class="stack" data-do="send">${view(x)}</form>`, do: { ...more.do, send: async x => { await work(x); x.closeSheet(); c.draw() } } })

/** Ready, or a design: both may carry a photo. */
export const photoSheet = path => c => sheet(c, path === 'step' ? 'It is ready' : 'Show a design',
  ({ ui }) => html`<p>${path === 'step' ? 'The buyer hears that it is ready. A photo makes them happy, but you do not need one.' : 'The buyer sees it and says yes, or what to change. Work starts after the yes.'}</p>${photoPicker(ui.photos, 1)}
    ${path === 'design' && field('words', 'A few words', { most: 500, must: false })}${send(path === 'step' ? 'Tell the buyer' : 'Show it', { off: path === 'design' && !ui.photos.length })}`,
  x => act(path, path === 'step' ? { to: 'ready', photo: x.ui.photos[0]?.id } : { photo: x.ui.photos[0].id, words: x.values.words || undefined })(c),
  { ui: { photos: [] }, do: photoTaps(() => `${api(c)}/photos?for=order`) })

export const handSheet = c => c.data.o.handover === 'courier'
  ? sheet(c, 'It is on its way', () => html`${field('tracking', 'Number of the parcel', { most: 60, hint: 'The buyer sees it and can follow the parcel' })}
    ${send('Sent')}`, x => act('hand-over', { tracking: x.values.tracking })(c))
  : sheet(c, 'Hand it over', () => html`<p>The buyer, or their driver, tells you four digits. So it never goes to the wrong person.</p>
    ${field('code', 'The four digits', { most: 4, more: html`inputmode="numeric" autocomplete="off"` })}${send('Hand it over', { colour: 'green' })}`,
    async x => { await act('hand-over', { code: x.values.code })(c); tell('Handed over') })

export const cashSheet = c => { const left = c.data.o.leftPaise; sheet(c, 'Cash', () => html`${field('paise', `How much did you get? ${rupees(left)} is left`, { value: inRupees(left), more: html`inputmode="decimal"` })}${send('I have it')}`, x => act('cash', { paise: toPaise(x.values.paise), leftPaise: left })(c)) }

/** Another day. Nothing changes without the buyer's yes. */
export async function dateSheet(c) {
  const { o, shop, owner } = c.data, room = async shown => { const s = monthSpan(shown); return new Map((await get(`${api(c)}/plan?from=${s.from}&days=${s.days}`)).days.map(d => [d.day, d])) }
  const start = dayKey(o.due) < today() ? today() : dayKey(o.due), ui = { month: start, day: undefined, hour: hourKey(o.due), days: await room(start) }
  sheet(c, 'Another day', x => html`<p>Now it is ${when(o)}. ${o.buyer.name} gets your question. Without a yes, it stays like that.</p>
    ${monthOf(x.ui.month, { chosen: x.ui.day, info: d => { const r = x.ui.days.get(d); return { off: d < today() || r?.closed, full: r && r.used >= r.holds, words: r?.used ? `${r.used}/${r.holds}` : '', label: r ? `${r.used} of ${r.holds} used` : '' } } })}
    ${o.handover !== 'courier' && html`<label class="field"><span>What time?</span><select name="hour">
      ${hoursOf(shop).map(h => html`<option value="${h}" ${h === x.ui.hour ? html`selected` : ''}>${clockHour(h)}</option>`)}</select></label>`}
    ${field('reason', 'Why?', { most: 300, hint: 'The buyer reads this', must: false })}
    ${owner && html`<label class="tick"><input type="checkbox" name="canCancel"><span>They may also cancel and get all their money back</span></label>
      <label class="tick"><input type="checkbox" name="agreed"><span>We have agreed on it already, by phone</span></label>`}${send('Ask the buyer', { off: !x.ui.day })}`,
  async x => {
    const hour = o.handover === 'courier' ? undefined : x.values.hour, forOwner = owner ? { canCancel: x.values.canCancel, agreed: x.values.agreed } : {}
    await act('date', { day: x.ui.day, hour, reason: x.values.reason || undefined, ...forOwner })(c)
    tell(x.values.agreed ? 'The new date is saved' : `${o.buyer.name} gets your question`)
  }, { ui, do: { day: x => { x.ui.day = x.set.day; x.ui.hour = x.values.hour }, month: async x => { x.ui.days = await room(x.set.to < today() ? today() : x.set.to); x.ui.month = x.set.to } } })
}
export const priceSheet = c => sheet(c, 'A new price', () => html`<p>Now it is ${rupees(c.data.o.money.totalPaise)}. It only changes if the buyer says yes.</p>
  ${field('totalPaise', 'New price for everything, in rupees', { more: html`inputmode="numeric"` })}${field('reason', 'Why?', { most: 300, hint: 'The buyer reads this' })}${send('Ask the buyer')}`,
  x => act('price', { totalPaise: toPaise(x.values.totalPaise), reason: x.values.reason })(c))
export const replySheet = c => sheet(c, 'Answer the review', () => html`${field('reply', 'Everybody can read this', { long: true, most: 500 })}
  ${send('Send')}`, async x => { await post(`${api(c)}/orders/${c.params.id}/review`, { reply: x.values.reply }); await c.reload() })
export const backSheet = c => sheet(c, 'Money back', () => html`<p>Once per payment, and within a week.</p>${c.data.o.money.payments.filter(p => p.status === 'paid').length > 1 && html`<label class="field"><span>From which payment?</span><select name="id">${c.data.o.money.payments.filter(p => p.status === 'paid').map(p => html`<option value="${p.id}">${rupees(p.paise)}, ${day(p.at)}</option>`)}</select></label>`}
  ${field('paise', 'How much, in rupees', { more: html`inputmode="decimal"` })}${note('needs', 'You send it yourself from your UPI app. We put it on your list.')}${send('Give back')}`,
async x => { const p = x.values.id ?? c.data.o.money.payments.find(y => y.status === 'paid').id; await post(`${api(c)}/payments/${p}/back`, { paise: toPaise(x.values.paise) }); await c.reload() })

export function moreSheet(c) {
  const o = c.data.o, late = o.state === 'ready' && Date.now() > new Date(o.until).getTime() + 86_400_000 && o.handover !== 'courier'
  const end = () => sure('Cancel this order?', 'All the money goes back to the buyer, and they hear why. This cannot be undone.', 'Cancel the order',
    v => act('cancel', { reason: v.reason })(c), { ask: 'Why? The buyer reads this.' })
  if (!late) return end()
  openSheet({ title: 'End this order', view: () => html`<button type="button" class="quiet" data-do="nobody">Nobody collected it</button>
    <p class="small soft">You keep what was paid first, as your rule says.</p><button type="button" class="quiet stop" data-do="cancelIt">Cancel, all the money back</button>`,
    do: { nobody: () => sure('Nobody collected it?', 'The order ends. You keep what was paid first.', 'End the order', act('not-collected', {}).bind(null, c)), cancelIt: end } })
}

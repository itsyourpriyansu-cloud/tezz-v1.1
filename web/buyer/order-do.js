// What opens over the page of an order: changing something, cancelling, and the code for messages.
import { html } from '../shared/html.js'
import { openSheet, tell } from '../shared/app.js'
import { get, post } from '../shared/net.js'
import { choose, field, send } from '../shared/pieces.js'
import { clockHour, day, dayKey, onDay, rupees, today } from '../shared/words.js'
import { api, row } from './order-parts.js'
import { told } from './parts.js'

/** Sends one thing and shows the order as it is then. In a sheet it needs the `c` of that tap: the page may have asked again meanwhile. */
export const act = (where, body) => async c => { c.data.order = await post(`${api(c)}/${where}`, typeof body === 'function' ? body(c) : body) }

export const designNo = c => openSheet({
  title: 'What should be different?', view: () => html`<form class="stack" data-do="send">${field('text', 'In your words', { long: true, most: 500 })}${send('Send')}</form>`,
  do: { send: async x => { await act('design', { design: Number(c.set.id), yes: false, text: x.values.text })(x); x.closeSheet() } },
})
export async function askUpdates(c) {
  c.ui.ask = (await post(`${api(c)}/updates/code`)).ask
  openSheet({
    title: 'The code from WhatsApp',
    view: () => html`<form class="stack" data-do="allow"><p>We sent six digits to your number that ends in ${c.data.order.phoneEnds}.</p>${field('code', 'Code', { most: 6, more: html`inputmode="numeric" autocomplete="one-time-code" autofocus` })}${send('Yes, write to me')}</form>`,
    do: { allow: async x => { await act('updates', { ask: c.ui.ask, code: x.values.code })(x); x.closeSheet(); tell('You get a message when something changes') } },
  })
}
/** `question`: they answer a question about the day with "cancel it". */
export function cancelSheet(c, question) {
  const o = c.data.order, paid = o.money.paidPaise
  openSheet({
    title: 'Cancel this order?',
    view: () => html`<form class="stack sheet-form" data-do="yes"><p>${question ? '' : `${o.shop.name} has not started. `}${paid > 0 ? `You get all ${rupees(paid)} back, to the same account.` : 'Nothing was paid yet.'}</p>${paid > 0 && told('tap', 'clock-fill', '', 'Your bank may take a few days to show it.')}
      ${!question && choose('reason', 'Why? Only if you like', ['Plan changed', 'Too late', 'Found another'].map(w => [w, w]))}${send(paid > 0 ? `Cancel and return ${rupees(paid)}` : 'Cancel the order', { colour: 'red' })}<button type="button" class="quiet" data-do="close">Keep my order</button></form>`,
    do: { async yes(x) { await (question ? act('date', { question, answer: 'cancel' }) : act('cancel', { reason: x.values.reason || undefined }))(x); x.closeSheet(); await c.reload() } },
  })
}

export function changeSheet(c) {
  const o = c.data.order, carry = o.items.map((i, n) => [n, i.title, i.hasWords]).filter(([, , has]) => has).map(([n, title]) => [n, title]), courier = o.handover === 'courier'
  const days = async (from, many) => get(`/api/shop/${o.shop.handle}/days?from=${from}&days=${many}`)
  const first = html`<p class="soft under-title">Free until ${o.shop.name} starts</p><div class="list far-apart">${carry.length > 0 && row('buyer', 'text-aa', 'The words on it', 'Changes at once. The shop is told', 'toWords')}
    ${!courier && html`${row('tap', 'clock-fill', 'Another hour, same day', 'The shop says yes or no', 'toHour')}${row('tap', 'calendar-blank-fill', 'Another day', 'Only days with room. The shop says yes or no', 'toDay')}`}${row('tap', 'plus', 'Something else', 'More, bigger or different. The shop says yes or no', 'toOther')}</div>`
  const asks = html`<p class="small soft">${o.shop.name} has to say yes first. Until then nothing changes.</p>`, none = words => html`${told('needs', 'calendar-x-fill', '', words)}<button type="button" class="quiet" data-do="chat">Write to ${o.shop.name}</button>`
  const FORMS = {
    words: () => html`${carry.length > 1 && choose('item', 'On which one?', carry, carry[0][0])}${field('text', 'The new words', { most: 120, hint: 'Exactly as they should be written. They count at once.' })}${send('Change the words')}`,
    hour: ui => ui.hours.length ? html`${choose('hour', `New time ${onDay(o.due)}`, ui.hours.map(h => [h, clockHour(h)]), undefined)}${asks}${send('Ask the shop')}` : none(`No other time is free ${onDay(o.due)}.`),
    day: ui => ui.days.length ? html`${choose('day', 'Which day?', ui.days.map(d => [d.day, day(d.day, { near: false })]), ui.day, { redraw: 'pickDay' })}${ui.day && choose('hour', 'What time?', ui.days.find(d => d.day === ui.day).hours.map(h => [h, clockHour(h)]), undefined)}${asks}${send('Ask the shop', { off: !ui.day })}` : none('No other day is free in the next weeks.'),
    other: () => html`${field('text', 'What should be different?', { long: true, most: 500 })}${asks}${send('Ask the shop')}`,
  }
  openSheet({
    title: 'Change something', ui: {}, view: ({ ui }) => ui.what ? html`<form class="stack sheet-form" data-do="send">${FORMS[ui.what](ui)}</form>` : first,
    do: {
      toWords: x => { x.ui.what = 'words' }, toOther: x => { x.ui.what = 'other' },
      async toHour(x) { x.ui.hours = (await days(dayKey(o.due), 1))[0]?.hours ?? []; x.ui.what = 'hour' },
      async toDay(x) { x.ui.days = (await days(today(), 42)).filter(d => d.free && d.hours.length && d.day !== dayKey(o.due)).slice(0, 12); x.ui.what = 'day' },
      pickDay: x => { x.ui.day = x.el.value },
      async chat(x) { const { link } = await post(`${api(c)}/chat`); x.closeSheet(); await c.go(link) },
      async send(x) {
        const { what } = x.ui, { text, hour, item } = x.values
        await act('change', what === 'hour' || what === 'day' ? { field: 'hour', day: x.ui.day ?? dayKey(o.due), hour }
          : { field: what, text, ...what === 'words' && item ? { item: Number(item) } : {} })(x)
        x.closeSheet()
        tell(what === 'words' ? 'The new words are with the shop' : 'We have asked the shop')
      },
    },
  })
}

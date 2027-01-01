// "Something is wrong", within a day after it was handed over. Somebody who feels ill always comes first.
import { html, icon } from '../shared/html.js'
import { get, post } from '../shared/net.js'
import { choose, photoTaps, send } from '../shared/pieces.js'
import { api } from './order-parts.js'
import { foot, line, titled, told, way } from './parts.js'

const WHAT = ['Wrong words', 'Broken', 'Not what I ordered', 'Late', 'Something else'], ILL = 'Somebody is ill'
export const photoBoxes = (list, most) => html`<div class="wrap boxes">${list.map((p, i) => html`<button type="button" class="box-photo" data-key="${p.id}" data-do="dropPhoto" data-id="${p.id}" aria-label="Take photo ${i + 1} out"><img src="${p.url}" alt="Photo ${i + 1}">${icon('x')}</button>`)}
  ${list.length < most && html`<label class="box-photo add" aria-label="Add a photo">${icon('camera')}<input class="unseen" type="file" accept="image/*" data-change="addPhoto" aria-label="Add a photo"></label>`}</div>`

export default {
  title: 'What is wrong?', asks: true,
  ui: () => ({ photos: [], what: undefined }),
  load: async c => ({ order: await get(api(c)) }),
  view({ data: { order: o }, ui, params }) {
    const head = html`${way(o.shop.name, `/o/${params.link}`)}`, told_ = o.story.findLast(x => ['problem', 'ill'].includes(x.kind))
    const first = ui.what === ILL || told_?.kind === 'ill' ? html`<div class="note stop strip">${icon('warning-circle-fill')}<p><b>Is somebody ill?</b><small>Trouble breathing, swelling, vomiting. Keep the rest of the food</small></p><a class="quiet small" href="tel:112">Call 112</a></div>` : ''
    if (told_ && !ui.more) {
      const [what, ...rest] = told_.data.words.split(': '), known = [...WHAT, ILL].includes(what)
      return html`<div class="page narrow has-foot">${head}${titled(`${o.shop.name} has it`)}${first}<section class="card">${known && html`<dl class="sum small">${line('What', what)}</dl>`}<p>${known ? rest.join(': ') : told_.data.words}</p>${told_.photo && html`<img class="photo sent-photo" src="/api/o/${params.link}/photos/${told_.photo}" alt="Your photo">`}</section>
        ${told('tap', 'clock-fill', '', `${o.shop.name} sees this first. The answer comes here, in the chat.`)}<div class="foot"><div class="stack close-by"><button type="button" class="quiet" data-do="chat">Open the chat</button></div></div>${o.can.report && html`<button type="button" class="plain middle" data-do="more">Tell them something more</button>`}</div>`
    }
    if (!o.can.report) return html`<div class="page narrow">${head}${titled('The time for this is over')}${told('tap', 'clock-fill', '', 'You can report a fault here for 24 hours after you got it. Now please write to the shop.')}<button type="button" class="quiet" data-do="chat">Write to ${o.shop.name}</button></div>`
    return html`<form class="page narrow has-foot" data-do="send">${head}${titled('What is wrong?')}${first}
      <section class="card reds">${choose('what', html`<span class="unseen">What is it?</span>`, [...WHAT, ILL].map(w => [w, w]), ui.what, { redraw: 'what' })}<label class="field"><span class="unseen">What happened?</span><textarea name="text" maxlength="960" placeholder="What happened?"></textarea><span class="why" role="alert"></span></label>${photoBoxes(ui.photos, 1)}</section>
      ${told('tap', 'clock-fill', '', `${o.shop.name} sees this first, before other messages. The answer comes here.`)}${foot(send(`Send to ${o.shop.name}`))}</form>`
  },
  do: {
    ...photoTaps(c => `/api/shop/${c.data.order.shop.handle}/photos`), what: c => { c.ui.what = c.el.value }, more: c => { c.ui.more = true },
    chat: async c => c.go((await post(`${api(c)}/chat`)).link),
    async send(c) {
      const { text } = c.values, { what, photos } = c.ui
      c.data.order = await post(`${api(c)}/report`, { ill: what === ILL, text: text?.trim() && what ? `${what}: ${text.trim()}` : what ? `${what}: no more words` : text, photo: photos[0]?.id })
      c.ui.more = false
    },
  },
}

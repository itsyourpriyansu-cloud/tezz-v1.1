// A talk with one buyer: their order on top, the reply that is ready, and the box to write. ?edit=1 changes the ready words before they go.
import { html, icon } from '../shared/html.js'
import { draw, openSheet, tell } from '../shared/app.js'
import { get, keyFor, post } from '../shared/net.js'
import { bones, copy, field, note, send, sign, top } from '../shared/pieces.js'
import { draftOf, fill, messagesOf, NOT_GONE, talkTaps, toEnd, withOlder, writer } from '../shared/talk.js'
import { count, day, hour, within } from '../shared/words.js'
import { madeIcon } from './calendar.js'
import { CHANNEL } from './channels.js'
import { STATE } from './orders.js'
import { saveShop } from './question.js'
import { askReply, replyCard, replyTaps, strip } from './reply.js'
import { api, shopOf } from './shop.js'

const at = c => `${api(c)}/chats/${c.params.id}`, back = (c, more = '') => `/${c.params.shop}/inbox${more}`
const shut = i => i && (!i.closes || new Date(i.closes) < new Date()), editing = c => c.query.get('edit') && c.ui.reply?.do === 'ready', lastOf = c => c.data.messages.findLast(m => m.who === 'buyer')
/** Why one did not go, in a few words. */
const SAYS = { TALK_CLOSED: n => `${n} allows an answer for 24 hours only`, NOT_CONNECTED: n => `${n} is not connected any more`, THEY_SAID_STOP: () => 'They want no more messages' }
const outside = (c, words) => html`<a class="quiet small" href="${CHANNEL[c.data.there.channel].open(c.data.there.phone)}" target="_blank" rel="noopener">${words}</a>`

/** What is special right now, between the messages and the box. */
function news(c) {
  const { buyer, there: i, messages, quietUntil, proven, hears } = c.data, last = messages.at(-1), name = i && CHANNEL[i.channel].name, hear = lastOf(c)
  const failed = last?.who === 'shop' && NOT_GONE.includes(last.sent?.state)
  return html`${failed && html`${buyer.phone && last.sent.why !== 'TALK_CLOSED' && html`<p class="small soft">${name} does not say why. You can also call ${buyer.name}.</p><a class="quiet" href="tel:${buyer.phone}">Call ${buyer.name}</a>`}${!shut(i) && html`<button type="button" class="quiet" data-do="again">Try again</button>`}`}
    ${last?.who === 'shop' && i?.channel === 'whatsapp' && last.sent?.state === 'sent' && !last.sent.arrived && html`<p class="small soft">One tick: it left here, but is not on the phone of ${buyer.name} yet. The phone may be off.</p>`}
    ${i && last?.who === 'buyer' && /^Sent something that we cannot show/.test(hear?.body ?? '') && strip('tap', 'image-fill', `${buyer.name} sent something we cannot show`, 'A place, a contact or a photo', outside(c, `Open ${CHANNEL[i.channel].app}`))}
    ${quietUntil && strip('tap', 'hand-palm-fill', 'Automatic replies are quiet here', `Until ${within(day(quietUntil))}, ${hour(quietUntil)}, because you answered`, html`<button type="button" class="quiet small" data-do="robot">Turn on</button>`)}
    ${c.ui.held && strip('buyer', 'sparkle', 'Held back', `${buyer.name} wrote again, so the old reply was not sent. ${c.data.shop.helper.name} writes a new one.`)}
    ${i && !i.closes && note('needs', `You can write when ${buyer.name} has answered. ${name} allows it only then.`, 'clock-fill')}
    ${i?.closes && shut(i) && strip('needs', 'clock-fill', 'More than 24 hours ago', `${name} lets nothing out from here now. Copy your words and send them there`)}
    ${!hears && !i && note('needs', html`${!proven && 'We do not know yet if this number is really theirs. Please say nothing about an order here. '}${buyer.name} gets no message about your answer. They see it when they open this page again.`)}`
}
/** When nothing may go out from here: the words, to be taken along into the other app. */
const byHand = c => { const { app } = CHANNEL[c.data.there.channel], r = c.ui.reply; return html`<form class="stack card" data-do="take"><label class="field"><span>Your words</span>
  <textarea name="text" id="text" maxlength="2000" data-input="draft">${draftOf() || (r?.do === 'ready' ? r.words : '')}</textarea></label><div class="both even"><button class="quiet">${icon('copy')}Copy</button>${outside(c, `Open ${app}`)}</div></form>` }

const orders = c => c.data.orders.length > 0 && html`<ul class="card list">${c.data.orders.map(o => html`<li><a class="line" href="/${c.params.shop}/orders/${o.id}">${sign('needs', madeIcon(c.data.shop))}<span class="grow"><b class="clip">${o.item}</b>
  <small>${['confirmed', 'in_progress'].includes(o.state) && o.make ? `To make ${within(day(o.make))} · promised ${within(day(o.due))}` : `${STATE[o.state]} · ${within(day(o.due))}`}</small></span>${icon('caret-right')}</a></li>`)}</ul>`
const about = c => { const { buyer, there: i, others } = c.data, to = `/${c.params.shop}/buyers/${buyer.id}`; return html`<section class="card list"><a class="line" href="${to}">${sign('tap', 'user-circle-fill')}<span class="grow"><b>${buyer.name}</b><small>${c.data.orders.length ? `${count(c.data.orders.length, 'order')} in this chat` : 'No order yet'}</small></span>${icon('caret-right')}</a>
  ${(i || buyer.phone) && html`<div class="line">${i ? sign(CHANNEL[i.channel].colour, `${CHANNEL[i.channel].icon}-fill`) : sign('money', 'phone-fill')}<span class="grow"><b>${i ? CHANNEL[i.channel].name : 'Your page'}</b><small>${buyer.phone ? `Number ends in ${buyer.phone.slice(-4)}` : 'No number'}</small></span></div>`}
  ${others.map(o => html`<a class="line" href="/${c.params.shop}/inbox/${o.id}">${sign('tap', 'chat-text-fill')}<span class="grow"><b>Also on ${o.channel ? CHANNEL[o.channel].name : 'your page'}</b><small>The same buyer</small></span>${icon('caret-right')}</a>`)}</section>` }

/** S23: the ready words, in your own way. */
function edit(c) {
  const { buyer, shop } = c.data, r = c.ui.reply, last = lastOf(c), put = c.ui.words ?? r.words
  return html`<div class="page chat has-foot two-buttons">${top(buyer.name, { back: back(c, `/${c.params.id}`), from: 'Chat' })}${last && html`<div class="talk"><div class="said">${last.body ?? 'A photo'}<time>${hour(last.at)}</time></div></div>`}
    <form class="stack" data-do="sendEdited" id="edit"><section class="card stack tight"><label class="field">
      <span>Your reply</span><textarea name="text" rows="3" maxlength="2000" required data-input="typing" autofocus>${put}</textarea></label>
      <p class="small soft">${buyer.name} sees exactly these words.</p></section>
    ${shop.role === 'owner' && last?.body && html`<section class="card list"><button type="button" class="line" data-do="keepAnswer">${sign('buyer', 'bookmark-simple-fill')}<span class="grow"><b>Save as a ready answer</b><small>Next time ${shop.helper.name} uses your words</small></span>${icon('caret-right')}</button></section>`}
    <div class="foot"><div class="stack tight">${send('Send')}<button type="button" class="quiet" data-do="putBack" ${put === r.words ? html`disabled` : ''}>Put ${shop.helper.name}'s words back</button></div></div></form></div>`
}

export default {
  title: c => c.data?.buyer.name ?? 'Chat',
  async load(c) {
    const [data, shop] = await Promise.all([get(at(c)), shopOf(c)]), seq = data.messages.findLast(m => m.who === 'buyer')?.seq
    // they wrote again, so the old words no longer fit
    if (c.ui.reply?.do === 'ready' && c.ui.seq !== undefined && seq !== c.ui.seq) { c.ui.held = true; c.ui.reply = undefined; c.ui.words = undefined }
    c.ui.seq = seq
    for (const m of data.messages) if (NOT_GONE.includes(m.sent?.state)) { const n = CHANNEL[data.there?.channel]?.name ?? 'The app'; m.sent.says = (SAYS[m.sent.why] ?? (x => `${x} did not take it`))(n) }
    void askReply(c, at(c))
    return { ...data, shop }
  },
  live: () => { toEnd() },
  wait: () => html`<div class="page">${bones(24, 60, 48, 48)}</div>`,
  view(c) {
    if (editing(c)) return edit(c)
    if (c.query.get('edit') && !('reply' in c.ui)) return html`<div class="page">${top(c.data.buyer.name, { back: back(c, `/${c.params.id}`), from: 'Chat' })}${bones(48, 180)}</div>`
    const { buyer, there: i } = c.data, r = c.ui.reply, danger = r?.do === 'danger'
    return html`<div class="page chat has-foot">${top(buyer.name, { back: back(c), from: 'Inbox' })}<div class="two"><div class="stack">${danger && strip('stop', 'warning-circle-fill', `${buyer.name} may be in danger`, 'Read it now, and phone if you can')}
      ${!danger && orders(c)}${i?.from && html`<p class="small soft">Began with a comment${i.from.post && ` under "${i.from.post.split('\n')[0].slice(0, 60)}"`}: "${i.from.comment}"</p>`}
      ${messagesOf(withOlder(c.data, c.ui), 'shop', id => `${api(c)}/photos/${id}`)}
      ${news(c)}${!(shut(i) && r?.do === 'ready') && replyCard(c)}${shut(i) ? byHand(c) : writer(c.ui, 'Write it yourself', !i)}</div><div class="stack large-only">${about(c)}</div></div></div>`
  },
  do: {
    ...talkTaps(at, c => `${api(c)}/photos?for=chat`), ...replyTaps(at), take: c => copy(c.form.elements.text.value, tell), again: c => fill(c.data.messages.at(-1).body),
    robot: async c => { await post(`${at(c)}/robot`); await c.reload(); tell('Automatic replies may speak here again') },
    typing: c => { c.ui.words = c.el.value; draw() }, putBack: c => { c.ui.words = undefined; document.querySelector('#edit').elements.text.value = c.ui.reply.words },
    async sendEdited(c) {
      const text = c.values.text.trim(), same = text === c.ui.reply.words
      await post(at(c), { text, ready: same || undefined, key: keyFor(c.ui, text, 'edit') })
      Object.assign(c.ui, { said: undefined, reply: undefined, words: undefined })
      await c.go(back(c, `/${c.params.id}`), { replace: true }); tell('Sent')
    },
    keepAnswer: page => openSheet({
      title: 'A ready answer', view: () => html`<form class="stack" data-do="save">${field('question', 'The question', { value: (lastOf(page).body ?? '').slice(0, 200), most: 200 })}${field('answer', 'Your answer', { value: page.ui.words ?? page.ui.reply.words, long: true, most: 1000, hint: 'No name and no order in it, because everybody who asks gets the same words.' })}${send('Save')}</form>`,
      do: { async save(x) { await saveShop(page, page.data.shop, { answers: [{ question: x.values.question, answer: x.values.answer, ways: [] }] }, 'Saved'); x.closeSheet() } },
    }),
  },
}

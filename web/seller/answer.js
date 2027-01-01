// Check and send: the reply that is ready for everybody who waits. Read, tick, one tap. Ten seconds to stop, and only then they go out.
import { draw, say, tell } from '../shared/app.js'
import { html, icon, pic } from '../shared/html.js'
import { get, newKey, post } from '../shared/net.js'
import { copy, letter, main, pill } from '../shared/pieces.js'
import { ago, count, hour } from '../shared/words.js'
import { nothing, titled, told, way } from '../buyer/rows.js'
import { awaySheet, putAllAway } from './answer-away.js'
import { CHANNEL } from './channels.js'
import { language, YOURS } from './reply.js'
import { api, shopOf } from './shop.js'

const WAIT = 10, AT_ONCE = 2
/** What is about to go out. It stands here and not on the page, so it also goes when somebody looks at another page meanwhile. */
let going
const warn = e => e.preventDefault()

/** Asked one after the other, so a slow model never holds up the list. A reply is kept until the buyer writes again. */
export async function prepare(c, list) {
  const turn = c.ui.turn = (c.ui.turn ?? 0) + 1, open = list.filter(t => c.ui.found[t.id]?.at !== t.at)
  await Promise.all(Array.from({ length: AT_ONCE }, async () => {
    for (let t; (t = open.shift()) && turn === c.ui.turn;) {
      let reply = { do: 'off' }
      try { reply = await get(`${api(c)}/chats/${t.id}/reply`) } catch { /* without it there is still the talk */ }
      if (turn !== c.ui.turn) return
      c.ui.found[t.id] = { at: t.at, reply }
      c.ui.ticked.delete(t.id)                               // these are new words, and nobody has read them
      draw()
    }
  }))
}
export const replyOf = (c, t) => c.ui.found[t.id]?.at === t.at ? c.ui.found[t.id].reply : undefined
const link = (c, t) => `/${c.params.shop}/inbox/${t.id}`
export const FROM = { answer: ['question-fill', 'Your saved answer'], order: ['receipt-fill', 'What stands in the order'], page: ['tag-fill', 'Your items and prices'] }
const where = t => `${t.channel ? `${CHANNEL[t.channel].name} · ` : ''}${ago(t.at)}`
export const bubble = (words, under) => html`<div class="said mine whole"><p>${words}</p>${under && html`<time>${under}</time>`}</div>`

/** One person: who, what they asked, and the words that are ready. */
export const person = (t, asked, inside, { tick, away } = {}) => html`<li class="card ready" data-key="${t.id}"><div class="row">${tick}${letter(t.buyer)}<div class="grow"><b>${t.buyer}</b><p class="small soft">${where(t)}</p></div>
  ${away && html`<button type="button" class="round clear" data-do="away" data-id="${t.id}" aria-label="Not this one, ${t.buyer}">${icon('x')}</button>`}</div>${asked && html`<p class="asked">${asked}</p>`}${inside}</li>`

const AMOUNT = /₹[\d,]+/g
/** The reply was written once more after the tap. When only a price is another one, we can say which. */
function again(old, now) {
  const a = [...new Set(old.match(AMOUNT))], b = [...new Set(now.match(AMOUNT))]
  return a.length === 1 && b.length === 1 && a[0] !== b[0] ? told('needs', 'tag-fill', `Now ${b[0]}, not ${a[0]}`, 'Please read it once more')
    : told('needs', 'warning-circle-fill', 'Something changed meanwhile', 'This is the new reply. Please read it')
}
function ready(c, t, r) {
  const from = FROM[r.from], old = c.ui.before[t.id]
  return person(t, r.asked, html`${old && again(old, r.words)}
    ${r.spoken && told('needs', 'question-fill', `They seem to write in ${language(r.spoken)}`, 'This reply is in English. Read it twice')}${bubble(r.words)}
    <div class="row ends from">${from ? html`<span class="made-of">${icon(from[0])}${from[1]}</span>` : html`<span></span>`}<a class="does" href="${link(c, t)}" aria-label="Change the words for ${t.buyer}">Change</a></div>`,
  { away: true, tick: html`<label class="tick"><input type="checkbox" data-change="tick" data-redraw data-id="${t.id}" aria-label="Send this to ${t.buyer}" ${c.ui.ticked.has(t.id) ? html`checked` : ''}></label>` })
}
/** They wrote once more while the reply stood here. */
const held = (c, t) => person(t, t.last ?? '', html`${told('tap', 'chat-text-fill', `${t.buyer} wrote again just now`, `The old reply is held back. ${c.data.helper} writes a new one`)}${bubble(c.ui.found[t.id].reply.words)}`)
const yours = (c, t, r) => html`<div class="line" data-key="${t.id}">${letter(t.buyer)}<a class="grow plain-line" href="${link(c, t)}"><b>${t.buyer}</b><small class="clip">${t.last ?? (t.hasPhoto ? 'A photo' : '')}</small>
  <small>${r.do === 'nothing' ? 'Nothing seems to be open here.' : r.why === 'no_fact' ? 'We do not know this yet.' : r.why ? YOURS[r.why](r.name) : ''}</small></a>
  <button type="button" class="round clear" data-do="away" data-id="${t.id}" aria-label="Not this one, ${t.buyer}">${icon('x')}</button></div>`

/** The ten seconds are over. Each is worked out once more on the server, and stays here when something changed meanwhile. */
async function sendAll(c) {
  const { list } = going, went = [], lost = []
  for (const x of list) {
    try { await post(`${api(c)}/chats/${x.id}`, { text: x.words, ready: true, key: x.key }); went.push({ ...x, sentAt: new Date() }); c.ui.ticked.delete(x.id) } catch (err) {
      c.ui.ticked.delete(x.id)
      if (err.code === 'REPLY_CHANGED') { c.ui.before[x.id] = x.words; delete c.ui.found[x.id] } else lost.push({ ...x, why: err.words ?? 'This one did not go out. Please try again.' })
    }
  }
  over()
  if (lost.length) c.ui.result = { went, lost }
  const changed = list.length - went.length - lost.length, here = location.pathname.endsWith('/answer')
  if (lost.length && here) say(`${went.length} of ${list.length} sent`)
  else tell(went.length === list.length ? `${count(went.length, 'reply', 'replies')} sent` : `${went.length} of ${list.length} sent.${changed ? ' Something changed in the others, so please read them once more.' : ''}`)
  await c.reload()
}
function over() { clearInterval(going?.timer); going = undefined; removeEventListener('beforeunload', warn) }

/** Three looks of the page while and after they go. */
const sending = at => html`<div class="page has-foot">${way('Inbox', `${at}/inbox`, { from: 'Inbox' })}${titled(`Sending ${going.list.length}`)}<div class="two"><div class="stack">
    <section class="card" role="status"><div class="row ends"><b>${going.left ? `They go in ${count(going.left, 'second')}` : 'They go out now'}</b><span class="small soft">${count(going.list.length, 'reply', 'replies')}</span></div>
      <progress class="meter road" max="${WAIT}" value="${WAIT - going.left}" aria-label="Time until they go"></progress></section>
    <ul class="stack">${going.list.map(x => person(x.t, x.asked, bubble(x.words, html`<b class="soon">${going.left ? `Goes in ${count(going.left, 'second')}` : 'Goes now'}</b>${icon('clock')}`)))}</ul></div>
  <div class="stack">${told('tap', 'info-fill', '', 'After that, nobody can take them back.')}${going.left > 0 && html`<div class="foot"><button type="button" class="quiet" data-do="stop">Stop ${going.list.length > 1 ? `all ${going.list.length}` : 'it'}</button></div>`}</div></div></div>`
const result = (at, { went, lost }) => html`<div class="page has-foot">${way('Inbox', `${at}/inbox`, { from: 'Inbox' })}${titled(`${went.length} of ${went.length + lost.length} are sent`)}<div class="two"><ul class="stack">
    ${lost.map(x => person(x.t, x.asked, html`${told('stop', 'warning-circle-fill', 'Not sent', x.why)}${bubble(x.words)}<button type="button" class="quiet" data-do="copy" data-words="${x.words}">Copy the words</button>`))}
    ${went.map(x => person(x.t, x.asked, bubble(x.words, html`${hour(x.sentAt)} ${icon('check')}`)))}</ul>
  <div class="foot"><a class="go" href="${at}/inbox"><span><b>Back to the inbox</b></span></a></div></div></div>`

export default {
  title: 'Check and send',
  ui: () => ({ found: {}, before: {}, ticked: new Set(), later: new Set() }),
  async load(c) {
    const [list, shop] = await Promise.all([get(`${api(c)}/chats?show=waiting`), shopOf(c)])
    void prepare(c, list)
    return { list, helper: shop.helper.name, off: !shop.readyReplies, stopped: shop.repliesStopped }
  },
  live() { addEventListener('online', draw); addEventListener('offline', draw); return () => { removeEventListener('online', draw); removeEventListener('offline', draw) } },
  view(c) {
    const { ui, data } = c, at = `/${c.params.shop}`
    if (going) return sending(at)
    if (ui.result) return result(at, ui.result)
    const list = data.list.filter(t => !ui.later.has(t.id)), of = t => replyOf(c, t), stays = t => !of(t) && ui.found[t.id]?.reply.do === 'ready'
    const danger = list.filter(t => t.danger || of(t)?.do === 'danger'), rest = list.filter(t => !danger.includes(t))
    const go = rest.filter(t => of(t)?.do === 'ready'), mine = rest.filter(t => of(t) && of(t).do !== 'ready'), again = rest.filter(stays), open = rest.length - go.length - mine.length - again.length
    const n = go.filter(t => ui.ticked.has(t.id)).length, other = go.filter(t => ui.before[t.id]).length, can = go.filter(t => !of(t).spoken), quiet = !go.length && !again.length
    return html`<div class="page has-foot">${way('Inbox', `${at}/inbox`, { from: 'Inbox' })}${titled('Check and send')}<div class="two"><div class="stack">
        ${data.stopped ? told('needs', 'hand-palm-fill', 'Written replies are off for now', 'We look at a fault. You can write by yourself') : data.off && told('needs', 'hand-palm-fill', `${data.helper} does not write replies`, 'You switched it off under "Saved answers".')}
        ${danger.length > 0 && html`<ul class="card list">${danger.map(t => html`<li data-key="${t.id}"><a class="line" href="${link(c, t)}">${letter(t.buyer)}<span class="grow"><b>${t.buyer}</b><small>Please read this first</small></span>${pill('stop', 'Urgent')}</a></li>`)}</ul>`}
        ${ui.stopped && go.length > 0 ? told('money', 'check-circle-fill', 'Stopped. Nothing went out', `${ui.stopped > 1 ? `All ${ui.stopped} are` : 'It is'} back here`)
          : other > 0 ? told('needs', 'tag-fill', 'Something changed', `${data.helper} wrote ${count(other, 'reply', 'replies')} again. Please read ${other > 1 ? 'them' : 'it'}`)
          : go.length > 0 && html`<p class="soft">Read each one, and tick what is right. Nothing goes without your tap.</p>`}
        ${can.length > 1 && can.some(t => !ui.ticked.has(t.id)) && html`<button type="button" class="does start" data-do="all">Tick all ${can.length}</button>`}
        ${!quiet && html`<ul class="stack">${go.map(t => ready(c, t, of(t)))}${again.map(t => held(c, t))}</ul>`}
        ${open > 0 && html`<p class="small soft" role="status">${data.helper} looks at ${count(open, 'more chat')}</p>`}
        ${quiet && !open && (data.stopped && mine.length > 0 ? nothing(pic('chat'), `${count(mine.length, 'person waits', 'people wait')}.`, { soft: 'Their messages are all there.' })
          : !danger.length && !mine.length && nothing(pic('chat'), 'No reply is waiting.', { soft: `When somebody writes, ${data.helper} puts a reply here for you to read.` }))}
        ${mine.length > 0 && html`<section class="card list"><h2>${data.stopped || data.off ? 'They wait for you' : 'Only you can answer'}</h2>${mine.map(t => yours(c, t, of(t)))}</section>`}
        ${data.list.length >= 30 && html`<p class="small soft">These are the 30 that came last. Others follow when you have answered.</p>`}</div>
      <div class="stack">${go.length > 0 && told('money', 'shield-check-fill', '', 'When you tap, we look once more: same price, same day, no new message. If something changed, that reply waits.')}
        <div class="foot"><div class="stack">${go.length ? html`${main(n ? `Send ${count(n, 'reply', 'replies')}` : 'Tick what may go out', { do: 'send', off: !n || !navigator.onLine })}
            <button type="button" class="quiet" data-do="allAway">${go.length > 1 ? 'Put them all away' : 'Put it away'}</button>`
          : data.stopped && mine.length ? html`<a class="quiet" href="${at}/inbox">Open the inbox</a>` : html`<a class="quiet" href="${at}/sent">See what went out</a>`}</div></div></div></div></div>`
  },
  do: {
    tick(c) { const on = c.ui.ticked; c.ui.stopped = undefined; on.has(c.set.id) ? on.delete(c.set.id) : on.add(c.set.id) },
    // A reply in another language than theirs is ticked by hand, one at a time.
    all(c) { for (const t of c.data.list) { const r = replyOf(c, t); if (r?.do === 'ready' && !r.spoken && !t.danger) c.ui.ticked.add(t.id) } },
    send(c) {
      const list = c.data.list.filter(t => c.ui.ticked.has(t.id) && !c.ui.later.has(t.id) && replyOf(c, t)?.do === 'ready')
        .map(t => ({ id: t.id, t, asked: replyOf(c, t).asked, words: replyOf(c, t).words, key: newKey() }))
      if (going || !list.length) return
      Object.assign(c.ui, { before: {}, stopped: undefined, result: undefined })
      const timer = setInterval(() => { if (--going.left <= 0) { clearInterval(timer); void sendAll(c) } draw() }, 1000)
      going = { list, left: WAIT, timer }
      addEventListener('beforeunload', warn)                 // closing the tab now would send nothing
    },
    stop(c) { if (going?.left > 0) { c.ui.stopped = going.list.length; over(); say('Stopped. Nothing went out.') } },
    copy: c => copy(c.set.words, tell),
    away(c) { const t = c.data.list.find(x => x.id === c.set.id), r = replyOf(c, t); awaySheet(c, t, r?.do === 'ready' ? r.words : undefined, link(c, t)) },
    allAway: c => putAllAway(c, c.data.list.filter(t => !c.ui.later.has(t.id) && !t.danger && replyOf(c, t)?.do === 'ready')),
  },
}

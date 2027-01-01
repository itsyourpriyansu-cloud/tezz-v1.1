// The inbox: who waits, what only the seller can answer, and replies that are ready to read. One tap sends one. All old chats stand under ?show=all.
import { draw, tell } from '../shared/app.js'
import { html, icon, pic } from '../shared/html.js'
import { get, newKey, post } from '../shared/net.js'
import { bones, copy, letter, pill, sign, top } from '../shared/pieces.js'
import { ago, count } from '../shared/words.js'
import { awaySheet } from './answer-away.js'
import { bubble, FROM, person, prepare, replyOf } from './answer.js'
import { CHANNEL, sign as appSign } from './channels.js'
import { YOURS } from './reply.js'
import { api, shopOf } from './shop.js'

const old = c => c.query.get('show') === 'all', ask = (c, before) => get(`${api(c)}/chats?${before ? `before=${encodeURIComponent(before)}` : ''}`)
const at = (c, t, more = '') => `/${c.params.shop}/inbox/${t.id}${more}`
/** What was tapped and goes in ten seconds. It stands here and not on the page, so it also goes when somebody looks at another page meanwhile. */
const going = new Map(), warn = e => e.preventDefault()

function soon(c, t, r) {
  const x = { t, asked: r.asked, words: r.words, key: newKey(), path: `${api(c)}/chats/${t.id}`, shop: c.params.shop }
  const end = () => { clearTimeout(x.timer); going.delete(t.id); if (!going.size) removeEventListener('beforeunload', warn) }
  x.timer = setTimeout(async () => {
    try { await post(x.path, { text: x.words, ready: true, key: x.key }); end() } catch (err) {
      end()
      if (err.code === 'REPLY_CHANGED') { delete c.ui.found[t.id]; tell(`Something changed for ${t.buyer}. Please read it once more`) } else c.ui.lost = [...c.ui.lost, { ...x, why: err.words ?? 'This one did not go out. Please try again.' }]
    }
    if (location.pathname === `/${x.shop}/inbox`) await c.reload()
  }, 10_000)
  going.set(t.id, x)
  addEventListener('beforeunload', warn)                     // closing the page now would send nothing
  tell(`Sending the reply to ${t.buyer}`, () => { end(); draw() })
}

/** Every chat there ever was, newest first. */
const allOfThem = (c, list) => html`<div class="page">${top('Old chats', { back: `/${c.params.shop}/inbox`, from: 'Inbox' })}${list.length ? html`<ul class="card list">${list.map(t => html`<li data-key="${t.id}"><a class="line" href="${at(c, t)}">${letter(t.buyer)}
    <span class="grow"><b>${t.buyer}</b>${t.channel && html` ${appSign(t.channel)}`}<small class="clip">${t.lastWho === 'shop' && html`<span class="ticks ${t.seen ? 'seen' : ''}" role="img" aria-label="${t.seen ? 'Seen' : 'Sent'}">${icon('check')}${t.seen && icon('check')}</span> `}${t.last ?? (t.hasPhoto ? 'A photo' : '')}</small></span>
    <span class="stack close"><small>${ago(t.at)}</small>${t.danger ? pill('stop', 'Urgent') : t.unread ? pill('tap', 'New') : t.waitingSince ? pill('needs', 'Answer') : ''}</span></a></li>`)}</ul>${list.length >= 30 && html`<button type="button" class="quiet" data-do="more">Older chats</button>`}`
  : html`<section class="card empty">${pic('chat')}<h2>No messages yet</h2><p class="soft">Buyers write to you from your shop page or from their order.</p></section>`}</div>`

const ready = (c, t, r) => person(t, r.asked, html`${bubble(r.words)}${FROM[r.from] && html`<p class="made-of">${icon(FROM[r.from][0])}${FROM[r.from][1]}</p>`}
  <div class="both even"><button type="button" class="quiet soft-blue" data-do="send" data-id="${t.id}">${icon('paper-plane-tilt-fill')}Send</button><a class="quiet" href="${at(c, t, '?edit=1')}">${icon('pencil-simple-fill')}Edit</a></div>`, { away: true })
const lost = (c, x) => person(x.t, x.asked, html`${bubble(x.words)}<div class="both even"><button type="button" class="quiet soft-blue" data-do="copy" data-words="${x.words}">${icon('copy')}Copy</button><a class="quiet" href="${at(c, x.t)}">Open the chat</a></div>`)
const writing = (c, t) => html`<li class="card ready" data-key="${t.id}"><div class="row ends"><b>${t.buyer}</b><small class="soft">${ago(t.at)}</small></div><p class="asked clip">${t.last ?? 'A photo'}</p>
  <p class="small soft row spark">${icon('sparkle')}${c.data.helper} is writing</p><div class="bones"><i></i><i></i></div></li>`
const why = (c, t, r) => r?.why === 'photo' || (!t.last && t.hasPhoto) ? 'Sent a photo' : `"${t.last}"`

export default {
  title: 'Inbox',
  ui: () => ({ found: {}, before: {}, ticked: new Set(), later: new Set(), lost: [] }),
  async load(c) {
    if (old(c)) return { all: await ask(c) }
    const [list, shop] = await Promise.all([get(`${api(c)}/chats?show=waiting`), shopOf(c)])
    void prepare(c, list)
    return { list, helper: shop.helper.name }
  },
  wait: () => html`<div class="page">${bones(24, 48, 120, 180)}</div>`,
  view(c) {
    if (c.data.all) return allOfThem(c, c.data.all)
    const { ui, data } = c, here = `/${c.params.shop}`, list = data.list.filter(t => !going.has(t.id) && !ui.later.has(t.id) && !ui.lost.some(x => x.t.id === t.id)), of = t => replyOf(c, t)
    const danger = list.filter(t => t.danger || of(t)?.do === 'danger'), rest = list.filter(t => !danger.includes(t)), go = rest.filter(t => of(t)?.do === 'ready'),
      open = rest.filter(t => !of(t)), mine = rest.filter(t => of(t) && of(t).do !== 'ready'), n = list.length
    const more = (to, kind, mark, words, under) => html`<li><a class="line" href="${here}${to}">${sign(kind, mark)}<span class="grow"><b>${words}</b><small>${under}</small></span>${icon('caret-right')}</a></li>`
    return html`<div class="page has-foot">${top('Inbox')}<div class="two"><div class="stack">
      ${ui.lost.length > 0 && html`<div class="note stop">${icon('warning-circle-fill')}<p class="grow"><b>${count(ui.lost.length, 'reply', 'replies')} did not go</b><br>${ui.lost[0].why}</p></div>`}
      <nav class="switcher" aria-label="What is shown"><a href="${here}/inbox" aria-current="true">${icon('check')}Waiting${n > 0 && `, ${n}`}</a><a href="${here}/sent">Went out</a></nav>
      ${danger.map(t => html`<div class="note stop strip" role="alert" data-key="${t.id}">${icon('warning-circle-fill')}<p class="grow"><b>${t.buyer} may be in danger</b><small>Read it now, before all the others</small></p><a class="quiet small" href="${at(c, t)}">Read</a></div>`)}
      ${ui.lost.length > 0 && html`<ul class="stack">${ui.lost.map(x => lost(c, x))}</ul>`}
      ${mine.length > 0 && html`<section class="card"><h2>Only you can answer</h2><ul class="list">${mine.map(t => html`<li data-key="${t.id}"><a class="line" href="${at(c, t)}">${letter(t.buyer)}<span class="grow"><b>${t.buyer}</b><small class="clip">${why(c, t, of(t))}</small>
        ${of(t).why && !['photo', 'only_you'].includes(of(t).why) && html`<small>${of(t).why === 'no_fact' ? 'We do not know this yet' : YOURS[of(t).why](of(t).name)}</small>`}</span><small class="soft">${ago(t.at)}</small></a></li>`)}</ul></section>`}
      ${go.length > 0 && html`<div><h2>Ready to read</h2><p class="small soft">${data.helper} wrote them. They go only when you tap.</p></div>`}
      ${(go.length > 0 || open.length > 0) && html`<ul class="stack">${go.map(t => ready(c, t, of(t)))}${open.slice(0, 3).map(t => writing(c, t))}</ul>`}
      ${go.length > 1 && html`<a class="go" href="${here}/answer"><span><b>Check all ${go.length}</b></span></a>`}
      ${!n && !ui.lost.length && !going.size && html`<section class="card empty">${pic('chat')}<p>Everybody has an answer.</p><p class="small soft">New messages from Instagram, Facebook and WhatsApp land here.</p><a class="quiet" href="${here}/inbox?show=all">See old chats</a></section>`}</div>
      <div class="stack"><ul class="card list">${(n > 0 || going.size > 0) && more('/inbox?show=all', 'tap', 'user-circle-fill', 'Old chats', 'Everybody who ever wrote')}${more('/comments', 'buyer', 'chat-text-fill', 'Comments', 'Under your posts')}${more('/by-itself', 'money', 'check-circle-fill', 'Goes by itself', 'Your approved words')}</ul></div></div></div>`
  },
  do: {
    more: async c => { c.data.all.push(...await ask(c, c.data.all.at(-1).at)) },
    send(c) { const t = c.data.list.find(x => x.id === c.set.id), r = replyOf(c, t); if (r?.do === 'ready' && !going.has(t.id)) soon(c, t, r) },
    away(c) { const t = c.data.list.find(x => x.id === c.set.id); awaySheet(c, t, replyOf(c, t)?.words, at(c, t)) }, copy: c => copy(c.set.words, tell),
  },
}

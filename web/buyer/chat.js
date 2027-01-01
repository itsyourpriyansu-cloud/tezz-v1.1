// The buyer's talk with a shop. A message stands in the talk at once, and the page tries until it has gone.
import { html, icon } from '../shared/html.js'
import { draw, listen, reload } from '../shared/app.js'
import { get, newKey, post, sendPhoto } from '../shared/net.js'
import { atEnd, fill, messagesOf, talkTaps, toEnd, withOlder, writer } from '../shared/talk.js'
import { clockHour, hour, today } from '../shared/words.js'
import { hoursOn, place } from './goods.js'
import { isLive, rowOfOrder, saysOf } from './kept.js'
import { yours } from './order-parts.js'
import { way } from './parts.js'
import { linksHere, shopOf } from './store.js'

const at = c => `/api/c/${c.params.link}`, KEEP = c => `out:${c.params.link}`
/** Words that did not go yet stay on this phone, also when the page is closed. A photo does not. */
const keep = c => { try { const words = c.ui.out.filter(m => !m.url); if (words.length) localStorage.setItem(KEEP(c), JSON.stringify(words));
  else localStorage.removeItem(KEEP(c)) } catch { /* a private window */ } }
const kept = c => { try { return JSON.parse(localStorage.getItem(KEEP(c))) ?? [] } catch { return [] } }
/** One after the other, so they arrive as they were typed. Each has its own number, so it never arrives twice. */
async function sendOut(c) {
  if (c.ui.busy) return
  c.ui.busy = true
  for (let m; (m = c.ui.out.find(x => x.state === 'waiting'));) {
    try {
      if (m.file && !m.photo) m.photo = await sendPhoto(`${at(c)}/photos`, m.file)
      await post(at(c), { text: m.text, photo: m.photo, key: m.key })
      c.ui.out = c.ui.out.filter(x => x !== m)
      await reload()
    } catch (err) {
      if (err.code === 'OFFLINE' && !navigator.onLine) break     // it goes when the line is back
      Object.assign(m, { state: 'failed', why: err.code === 'OFFLINE' ? undefined : err.words ?? err.message })
    }
    keep(c); draw()
  }
  c.ui.busy = false
}
function put(c, m) { c.ui.out = [...c.ui.out, { key: newKey(), at: new Date().toISOString(), state: 'waiting', ...m }]; keep(c); draw(); toEnd(); return sendOut(c) }

const pending = m => m.state === 'failed' ? html`<div class="failed" data-key="${m.key}"><button type="button" class="row" data-do="retry" data-key="${m.key}">${icon('warning-circle-fill')}<span class="said mine">${m.url && html`<img class="photo" src="${m.url}" alt="Your photo">`}${m.text}<time>${hour(m.at)}</time></span></button>
    <b class="tiny">Not sent. ${m.why ?? 'Tap to try again'}</b>${m.url && html`<label class="quiet">Choose another photo<input class="unseen" type="file" accept="image/*" data-change="otherPhoto" data-key="${m.key}"></label>`}</div>`
  : html`<div class="said mine ${m.url ? 'goes-up' : ''}" data-key="${m.key}">${m.url && html`<span class="up"><img class="photo" src="${m.url}" alt="Your photo">${icon('circle-notch')}</span>`}${m.text}<time>${hour(m.at)}<span class="ticks" role="img" aria-label="Waiting">${icon('clock')}</span></time></div>`
const TICKS = [['clock', '', 'Waiting', 'No internet. It goes when you are online again'], ['check', '', 'Sent', 'It left your phone'], 
  ['checks', 'seen', 'Seen', 'They opened the chat'], ['warning-circle-fill', 'red', 'Not sent', 'Tap it to try again']]
const ticks = html`<section class="card"><h2>What the ticks say</h2><ul class="stack">${TICKS.map(([sign, how, name, words]) => html`<li class="row tick-row ${how}"><span class="sign">${icon(sign)}</span><p><b>${name}</b><small>${words}</small></p></li>`)}</ul></section>`

/** The order of this shop that comes next, as far as this phone knows it. */
const orderOf = handle => linksHere().filter(x => !x.price && isLive(x) && x.shop.handle === handle).sort((a, b) => String(a.due).localeCompare(String(b.due)))[0]
function view(c) {
  const { shop, full, order, row } = c.data, [opens, closes] = full ? hoursOn(full, today()) : [],
    words = row && saysOf(order ? rowOfOrder(row.link, order) : row)[2],
    asks = order && [...order.money.leftPaise > 0 ? ['How much is left?'] : [], ...order.handover === 'courier' ? ['When does it go out?'] : ['Where do I collect?']]
  return html`<div class="page has-foot chat"><div class="two"><div>${way(shop.name, row?.link ?? `/${shop.handle}`)}
      ${row && html`<a class="card order-top" href="${row.link}">${place(order?.items[0]?.photo, row.title, { more: 'small' })}<span class="grow"><b>${row.title}</b><small>${words}</small></span>${icon('caret-right')}</a>`}
      ${messagesOf(withOlder(c.data, c.ui), 'buyer', id => `${at(c)}/photos/${id}`)}${c.ui.out.length > 0 && html`<div class="talk">${c.ui.out.map(pending)}</div>`}
      <p class="small soft center">${opens && `Open ${clockHour(opens)} to ${clockHour(closes)}. `}A person answers.</p>
      ${asks && html`<div class="wrap">${asks.map(a => html`<button type="button" class="chip ask" data-do="words" data-say="${a}">${a}</button>`)}</div>`}
      ${c.ui.ticks ? ticks : html`<button type="button" class="plain small" data-do="ticks">What the ticks say</button>`}${writer({}, 'Write a message')}</div>
    ${order && html`<aside class="from-600">${yours({ data: { order } }, full)}</aside>`}</div></div>`
}

export default {
  title: c => c.data?.shop.name,
  ui: () => ({ out: undefined }),
  async load(c) {
    c.ui.out ??= kept(c)
    const talk = await get(at(c)), row = orderOf(talk.shop.handle), [full, order] = await Promise.all([shopOf(talk.shop.handle).catch(() => undefined), row && get(`/api${row.link}`).catch(() => undefined)])
    return { ...talk, full, row, order }
  },
  live(c, again) {
    const online = () => sendOut(c), stop = listen(`kind=chat&link=${c.params.link}`, async () => { const end = atEnd(); await again(); if (end) toEnd() })
    toEnd(); addEventListener('online', online); sendOut(c)
    return () => { removeEventListener('online', online); stop() }
  },
  view,
  do: {
    ...talkTaps(at, c => `${at(c)}/photos`),
    say(c) { const text = c.form.elements.text.value.trim(); if (!text) return; fill(''); return put(c, { text }) },
    addPhoto(c) { const file = c.el.files[0]; c.el.value = ''; if (file) return put(c, { file, url: URL.createObjectURL(file) }) },
    otherPhoto(c) { const file = c.el.files[0]; if (!file) return; c.ui.out = c.ui.out.filter(m => m.key !== c.set.key); return put(c, { file, url: URL.createObjectURL(file) }) },
    retry(c) { Object.assign(c.ui.out.find(m => m.key === c.set.key), { state: 'waiting', why: undefined }); c.draw(); return sendOut(c) },
    words: c => fill(c.set.say), ticks: c => { c.ui.ticks = true },
  },
}

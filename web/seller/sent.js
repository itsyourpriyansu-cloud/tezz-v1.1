// What went out to buyers, newest first: who sent it, who wrote the words, and what did not arrive.
import { tell } from '../shared/app.js'
import { html, pic } from '../shared/html.js'
import { get } from '../shared/net.js'
import { copy, letter, pill, sign } from '../shared/pieces.js'
import { ago, day, dayKey, hour, month, today } from '../shared/words.js'
import { line, nothing, rowOf, titled, told, way } from '../buyer/rows.js'
import { CHANNEL } from './channels.js'
import { api, shopOf } from './shop.js'

const SHOW = [['all', 'All'], ['mine', 'I sent'], ['alone', 'By itself'], ['failed', 'Not sent']]
const ask = (c, before) => get(`${api(c)}/went-out?show=${SHOW.some(([k]) => k === c.query.get('show')) ? c.query.get('show') : 'all'}${before ? `&before=${encodeURIComponent(before)}` : ''}`)
const short = (words, most = 60) => words?.length > most ? `${words.slice(0, most)}…` : words ?? 'A photo'
/** Why it did not arrive, in one sentence. */
const why = x => ({ TALK_CLOSED: `${CHANNEL[x.channel].name} allows an answer for 24 hours only`, TOO_OLD: 'More than 7 days ago. Only an answer under the post is allowed', NO_ANSWER: `No answer came back. It may have arrived, so look in ${CHANNEL[x.channel].app} first`,
  NOT_CONNECTED: `${CHANNEL[x.channel].name} is not connected any more`, THEY_SAID_STOP: 'They want no more messages' })[x.why] ?? `${CHANNEL[x.channel].name} did not take it. Maybe they take no messages from shops`
const how = m => m.auto === 'app' ? 'Sent by the app or another program' : m.auto ? 'By itself, your approved words' : !m.mine && !m.by && m.channel ? `Written in ${CHANNEL[m.channel].app}${m.seen ? ' · seen' : ''}` : `${m.mine ? 'You' : m.by ?? 'Somebody in your shop'} ${m.prepared ? 'tapped Send' : 'wrote it'}${m.seen ? ' · seen' : ''}`
const row = (shop, m) => rowOf(m.auto ? sign('tap', 'chat-text-fill') : sign('tap', 'paper-plane-tilt-fill'), `${m.buyer}: "${short(m.body, 40)}"`, how(m), { to: `/${shop}/sent/${m.id}`, end: html`<span class="small soft">${hour(m.at)}</span>` })
const failed = (shop, x) => html`<section class="card" data-key="x${x.id}"><div class="row">${letter(x.buyer)}<div class="grow"><b>${x.buyer}</b><p class="small soft">${CHANNEL[x.channel].name} · ${ago(x.at)}</p></div></div>
  ${x.asked && html`<p class="asked">${x.asked}</p>`}${told('stop', 'warning-circle-fill', 'Not sent', why(x))}${x.body && html`<p class="said mine whole">${x.body}</p><button type="button" class="quiet" data-do="copy" data-words="${x.body}">Copy the words</button>`}
  ${x.comment ? html`<a class="quiet" href="/${shop}/comments">Answer under the comment</a>` : x.chat && html`<a class="quiet" href="/${shop}/inbox/${x.chat}">Open the chat</a>`}</section>`

export default {
  title: 'What went out',
  async load(c) { const [d, shop] = await Promise.all([ask(c), shopOf(c)]); return { ...d, helper: shop.helper.name } },
  view(c) {
    const { list, failed: lost, month: n, helper } = c.data, { shop } = c.params, here = `/${shop}/sent`, now = c.query.get('show') ?? 'all', days = Object.entries(Object.groupBy(list, m => dayKey(m.at)))
    return html`<div class="page">${way('Inbox', `/${shop}/inbox`, { from: 'Inbox' })}${titled('What went out')}<div class="two"><div class="stack">
        <nav class="wrap" aria-label="What is shown">${SHOW.map(([k, words]) => html`<a class="chip" href="${here}${k === 'all' ? '' : `?show=${k}`}" ${k === now ? html`aria-current="true"` : ''}>${words}${k === 'failed' && lost.length > 0 && `, ${lost.length}`}</a>`)}</nav>
        ${now === 'failed' ? lost.length ? lost.map(x => failed(shop, x)) : nothing(pic('chat'), 'Everything arrived.', { soft: 'The last 30 days' })
          : html`${now === 'all' && lost.length > 0 && html`<section class="card list">${lost.slice(0, 3).map(x => rowOf(sign('stop', 'warning-circle-fill'), `${x.buyer}${x.body ? `: "${short(x.body, 40)}"` : ''}`, `Not sent. ${why(x)}`, { to: `${here}?show=failed`, end: pill('needs', 'Look') }))}</section>`}
            ${days.map(([d, all]) => html`<section class="card list" data-key="${d}"><h2>${day(d)}</h2>${all.map(m => row(shop, m))}</section>`)}
            ${!list.length && nothing(pic('chat'), { mine: 'You sent nothing yet.', alone: 'Nothing went out by itself yet.' }[now] ?? 'Nothing went out yet.')}
            ${list.length >= 30 && list.length % 30 === 0 && !c.ui.end && html`<button type="button" class="quiet" data-do="more">Older ones</button>`}`}</div>
      <div class="stack"><section class="card"><h2>In ${month(today()).split(' ')[0]}</h2><dl class="sum">${line(`As ${helper} wrote them`, n.ready)}${line('In your own words', n.own)}${line('By itself', n.alone)}${line('Did not go', n.lost)}</dl></section>
        <section class="card list">${rowOf(sign('tap', 'clock-fill'), 'Goes by itself', 'What waits now, and how to stop it', { to: `/${shop}/by-itself` })}</section></div></div></div>`
  },
  do: {
    async more(c) { const { list } = await ask(c, c.data.list.at(-1).at); c.data.list.push(...list); c.ui.end = !list.length },
    copy: c => copy(c.set.words, tell),
  },
}

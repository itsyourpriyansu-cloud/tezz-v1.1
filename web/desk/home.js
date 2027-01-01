// What needs us now: what is stuck, the shops that want to open, and the two things we do from here.
import { html, icon } from '../shared/html.js'
import { get, post } from '../shared/net.js'
import { bones, folder, letter, main, pill, sign } from '../shared/pieces.js'
import { addDays, count, day, dayKey, hour, month, today, within } from '../shared/words.js'
import { line, rowOf, told } from '../buyer/rows.js'
import { byWhom, change, look, SWITCH } from './ask.js'
import { head, isDanger, stuckRow, worstFirst } from './parts.js'

const SHOWN = 2, GOES = { automatic_replies: 'They do not go out in any shop', ready_replies: 'Sellers answer by hand' }
/** What nobody waits for at the other end: [words, where it is, sign]. */
const LATER = {
  licences_over: [n => `${count(n, 'licence')} ended, the shop is open`, '/shops', 'file-text'], licences_open: [n => `${count(n, 'food licence')} to look up`, '/shops?show=licence', 'file-text'],
  problems: [n => `${count(n, 'fault')} in our programs`, '/system', 'wrench'],
}
const asked = d => `asked ${dayKey(d) === today() ? 'today' : dayKey(d) === addDays(today(), -1) ? 'yesterday' : day(d)}`
/** "Thu 7 January" */
const date = () => day(today(), { near: false }).replace(/\S+$/, month(today()).split(' ')[0])
const wants = s => rowOf(letter(s.name), s.name, [s.kind, s.city, asked(s.asked_at)].filter(Boolean).join(' · '), { to: `/shops/${s.id}` })
const find = html`<form class="card" data-do="find"><label class="field"><span>Find an order</span>
  <span class="find"><input
    class="box" name="ref" maxlength="12" placeholder="Order number"
    autocapitalize="characters" autocomplete="off" spellcheck="false">${icon('magnifying-glass')}</span><span class="why" role="alert"></span></label>
  <button class="quiet">Find it</button></form>`

function replies({ off, may }, marked) {
  const s = off.find(x => x.name === 'ready_replies')
  return s ? html`<section class="card"><h2>Replies are stopped</h2>${s.why && html`<p class="small soft">${byWhom(s.by)} wrote: "${s.why}"</p>`}${may && main('Start them again', { do: 'start' })}</section>`
    : html`<section class="card"><div class="row ends"><h2>Written replies</h2>${pill('money', 'On')}</div><p class="small soft">Stopping it takes prepared replies away in every shop. Sellers then answer by hand.</p>
      <div class="pair">${may && html`<button type="button" class="quiet stop" data-do="stop">Stop for all</button>`}<a class="quiet" href="/replies">Marked: ${marked}</a></div></section>`
}
export default {
  title: 'Your desk', wait: () => html`<div class="page">${head('Your desk', '')}${bones(180, 300)}</div>`,
  async load() {
    const [d, rows, { counts }] = await Promise.all([look('/api/home'), get('/api/stuck'), get('/api/numbers')])
    return { ...d, stuck: worstFirst(rows), counts }
  },
  live: (_, again) => { const turn = setInterval(() => { if (!document.hidden) again() }, 60_000); return () => clearInterval(turn) },
  view({ data: d }) {
    const found = Object.fromEntries(d.now.map(x => [x.what, x.n]))
    const later = Object.entries(LATER).filter(([what]) => found[what]), n = d.stuck.length, more = later.reduce((sum, [what]) => sum + found[what], 0), all = n + d.shops.length + more
    const says = [n > 0 && `${n} ${n === 1 ? 'is' : 'are'} stuck`, d.shops.length > 0 && `${count(d.shops.length, 'shop wants', 'shops want')} to open`, more > 0 && `${more} to look at`].filter(Boolean).join(', ')
    const stopped = d.off.find(x => x.name === 'ready_replies'), quiet = d.off.find(x => x.name === 'automatic_replies'), shown = Math.max(SHOWN, d.stuck.filter(isDanger).length)
    return html`${stopped && html`<p class="offline">${icon('hand-palm')}${`No replies are written in any shop, since ${dayKey(stopped.at) === today() ? '' : `${within(day(stopped.at))}, `}${hour(stopped.at)}.`}</p>`}<div class="page">${head('Your desk', '')}
      ${!d.workerRuns && html`<a class="plain-note" href="/system">${told('stop', 'warning-circle-fill', 'The worker does not answer', 'Reminders, refunds and messages to phones wait. Look at the system.')}</a>`}
      ${quiet && html`<a class="plain-note" href="/system">${told('needs', 'hand-palm-fill', `${SWITCH[quiet.name]} are stopped`, `${GOES[quiet.name]}. You can start them on the system page.`)}</a>`}
      <div class="two"><div class="stack">
        ${all ? folder({ kind: 'needs', picture: 'bell', tab: date() }, html`<h2>${count(all, 'thing waits', 'things wait')} for you</h2><p class="small">${says}.</p>`)
          : folder({ kind: 'info', picture: 'sun', tab: date() }, html`<h2>All clear</h2><p class="small">Nothing is stuck. No shop waits.</p>`)}
        ${n > 0 && html`<section class="card list"><h2>Stuck</h2>${d.stuck.slice(0, shown).map(x => stuckRow(x))}${n > shown && rowOf(sign('tap', 'list-bullets'), `See all ${n}`, '', { to: '/stuck' })}</section>`}
        ${d.shops.length > 0 && html`<section class="card list"><h2>Want to open</h2>${d.shops.map(wants)}</section>`}
        ${later.length > 0 && html`<section class="card list"><h2>To look at</h2>${later.map(([what, [words, to, icon_]]) => rowOf(sign('needs', icon_), words(found[what]), '', { to }))}</section>`}</div>
      <div class="stack">${find}${replies(d, found.wrong_replies ?? 0)}
        <section class="card" aria-label="All shops"><dl class="sum">${[['live', 'Open'], ['paused', 'On a break'], ['suspended', 'Stopped'], ['draft', 'Not open yet']].map(([k, words]) => line(words, d.counts[`shop_${k}`]?.[0] ?? 0))}</dl></section>
        <section class="card list only-phone">${rowOf(sign('', 'user-circle'), 'You', 'Who may use this desk, and sign out', { to: '/more' })}</section></div></div></div>`
  },
  do: {
    find: c => c.go(`/order?ref=${encodeURIComponent(c.values.ref)}`),
    stop: c => change(c, 'Stop written replies?', 'Prepared replies go away in every shop at once. Sellers see that we stopped it, and answer by hand.',
      'Stop for all', reason => post('/api/switch', { name: 'ready_replies', on: false, reason }), { colour: 'red' }),
    start: c => change(c, 'Start them again?', 'Shops that have it on get it back at once.', 'Start them again', reason => post('/api/switch', { name: 'ready_replies', on: true, reason })),
  },
}

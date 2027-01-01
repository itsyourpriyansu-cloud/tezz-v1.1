// Is everything running? Asked from the server at this moment. What the alarms watch every minute stands on the page behind the link.
import { html, icon } from '../shared/html.js'
import { post } from '../shared/net.js'
import { folder, pill } from '../shared/pieces.js'
import { ago, count, hour } from '../shared/words.js'
import { line, told } from '../buyer/rows.js'
import { change, look, SWITCH, SWITCH_SAYS } from './ask.js'
import { head } from './parts.js'

const COPY = { night: 'Backup of everything', files: 'Backup of the photos', practise: 'Backup, tried out' }, HOURS = { night: 26, files: 26, practise: 35 * 24 }
const size = bytes => bytes >= 1e9 ? `${(bytes / 1e9).toFixed(bytes >= 1e10 ? 0 : 1)} GB` : `${Math.round(bytes / 1e6)} MB`
const LEVEL = { good: ['money', 'Good', 'check-circle-fill'], look: ['needs', 'Look', 'warning-circle-fill'], stop: ['stop', 'Fix now', 'warning-circle-fill'] }, ORDER = ['stop', 'look', 'good']
/** What to do when a part has stopped: [title, words]. */
const HELP = {
  Worker: ['The worker does not answer', 'Messages wait, nothing is lost. Start the worker again on the server.'],
  Disk: ['The disk is nearly full', 'Photos can soon not be saved. Make room on the server.'],
}
/** Every part: [name, how it is, what it says]. What is broken stands on top. */
function partsOf(d) {
  const worker = d.beats.find(b => b.part === 'worker'), unsent = (d.now.talks_not_sent ?? 0) + (d.now.news_waiting ?? 0), free = d.disk && d.disk.freeBytes / d.disk.wholeBytes
  const model = (name, runs) => [name, runs ? 'good' : 'look', runs ? 'Answers' : 'Does not answer. Fewer replies are written']
  const copies = Object.keys(COPY).map(kind => {
    const c = d.copies.find(x => x.kind === kind), old = !c || Date.now() / 1000 - c.at > HOURS[kind] * 3600
    return [COPY[kind], old ? 'look' : 'good', c ? `${ago(c.at * 1000)}, took ${count(c.seconds, 'second')}` : 'This server has written none down yet']
  })
  return [['Pages', 'good', 'You are looking at them'], ['Database', 'good', `${count(d.now.database_lines, 'line')} in use, ${size(d.now.database_bytes)}`], ['Worker', worker?.runs ? 'good' : 'stop', worker ? `Last seen: ${ago(worker.at)}` : 'Never heard from'],
    model('AI for meaning', d.models.meaning), model('AI for languages', d.models.language), ['Messages to Meta', unsent ? 'look' : 'good', unsent ? `${unsent} waiting` : 'All sent'],
    ['Work in the queue', d.now.jobs_waiting ? 'look' : 'good', d.now.jobs_waiting ? `${count(d.now.jobs_waiting, 'job')} waiting too long` : 'Nothing waits too long'],
    ...d.disk ? [['Disk', free < .1 ? 'stop' : free < .2 ? 'look' : 'good', `${size(d.disk.wholeBytes - d.disk.freeBytes)} of ${size(d.disk.wholeBytes)} used`]] : [], ...copies].sort((a, b) => ORDER.indexOf(a[1]) - ORDER.indexOf(b[1]))
}
const part = ([name, how, words]) => html`<div class="line part is-${LEVEL[how][0]}">${icon(LEVEL[how][2])}<span class="grow"><b>${name}</b><small>${words}</small></span>${pill(LEVEL[how][0], LEVEL[how][1])}</div>`
const switchCard = (s, may) => html`<section class="card" data-key="${s.name}"><div class="row ends"><h2>${SWITCH[s.name] ?? s.name}</h2>${s.on ? pill('money', 'On') : pill('stop', 'Stopped')}</div>
  <p class="small soft">${SWITCH_SAYS[s.name]}${s.by && ` ${s.on ? 'Started' : 'Stopped'} by ${s.by}, ${ago(s.at)}.`}</p>
  ${may && html`<button type="button" class="quiet ${s.on ? 'stop' : ''}" data-do="turn" data-name="${s.name}" data-on="${s.on ? '' : 'yes'}">${s.on ? 'Stop in every shop' : 'Start again'}</button>`}</section>`
const fault = (p, may) => html`<div class="stack close" data-key="${p.source}-${p.event}"><b>${p.event.replaceAll('_', ' ')}</b><p class="small soft">${p.source}, ${p.times} ×, last ${ago(p.last)}</p>${Object.keys(p.detail ?? {}).length > 0 && html`<p class="small asked">${typeof p.detail === 'string' ? p.detail : JSON.stringify(p.detail)}</p>`}
  ${may && html`<button type="button" class="quiet" data-do="seen" data-event="${p.event}" data-until="${p.until}">I have seen it</button>`}</div>`
export default {
  title: 'System', load: async () => ({ ...await look('/api/system'), at: Date.now() }),
  live: (_, again) => { const turn = setInterval(() => { if (!document.hidden) again() }, 60_000); return () => clearInterval(turn) },
  view({ data: d }) {
    const parts = partsOf(d), broken = parts.filter(p => p[1] === 'stop'), some = parts.filter(p => p[1] === 'look').length + d.problems.length
    return html`<div class="page">${head('System', 'system')}<div class="two"><div class="stack">
      ${!broken.length && !some ? folder({ kind: 'info', picture: 'done', tab: `Looked at ${hour(d.at)}` }, html`<h2>Everything works</h2><p class="small">${count(d.now.orders_today, 'order')} in the last 24 hours.</p>`)
        : broken.map(([name]) => told('stop', 'warning-circle-fill', ...HELP[name]))}${!broken.length && some > 0 && told('needs', 'info-fill', `${count(some, 'thing')} to look at`, 'Nothing has stopped. Buyers and sellers can do everything.')}
      <section class="card list parts"><h2>Parts of the app</h2>${parts.map(part)}</section></div>
    <div class="stack">${d.switches.toSorted((a, b) => b.name.localeCompare(a.name)).map(s => switchCard(s, d.may))}${told('tap', 'info-fill', '', 'We always listen for danger. It has no switch.')}
      ${d.problems.length > 0 && html`<section class="card"><h2>Faults in our programs</h2>${d.problems.map(p => fault(p, d.may))}</section>`}
      <section class="card"><h2>How much</h2><dl class="sum">${line('Orders, last 24 hours', d.now.orders_today)}
        ${line('Open shops', d.now.shops_live)}${line('Messages to phones this month', d.now.alerts_this_month)}</dl>
        <a class="quiet" href="/numbers/" target="_blank">What the alarms see</a></section></div></div></div>`
  },
  do: {
    turn(c) {
      const on = Boolean(c.set.on), name = SWITCH[c.set.name].toLowerCase()
      return change(c, `${on ? 'Start' : 'Stop'} ${name}?`, on ? 'Shops that have it on get it back at once.' : 'It stops at once in every shop, and sellers see that we stopped it.', on ? 'Start again' : 'Stop in every shop', reason => post('/api/switch', { name: c.set.name, on, reason }), { colour: on ? '' : 'red' })
    },
    seen: c => change(c, 'Seen this fault?', 'It comes back here when it happens again.', 'Mark as seen',
      reason => post('/api/problems/seen', { event: c.set.event, until: Number(c.set.until), reason }), { ask: 'What was it?' }),
  },
}

// The numbers page: one file without scripts, made new every minute. What is not known says "No numbers yet". Nothing is ever invented.
const DAY = 86_400
const INDIA = (at, how) => new Intl.DateTimeFormat('en-IN', { timeZone: 'Asia/Kolkata', ...how }).format(at * 1000)
const when = at => INDIA(at, { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' }), clock = at => INDIA(at, { hour: 'numeric', minute: '2-digit' })
const html = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c])
const middle = list => list.length ? list.toSorted((a, b) => a - b)[Math.floor((list.length - 1) / 2)] : null
export const long = s => s == null ? null : s < 90 ? `${Math.round(s)} sec` : s < 5400 ? `${Math.round(s / 60)} min` : s < 2 * DAY ? `${Math.round(s / 360) / 10} hours` : `${Math.round(s / DAY)} days`

/** Is our way of working healthy? The last 30 days, and the goals of plan 46, section 12.4. */
export function health(releases, alarms, now) {
  const went = releases.filter(r => r.endedAt > now - 30 * DAY && r.result !== 'stopped'), good = went.filter(r => r.result === 'well'), planned = good.filter(r => r.kind === 'planned')
  const broken = [...went.filter(r => r.result === 'back').map(r => r.brokenSeconds), ...alarms.filter(a => a.ended > now - 30 * DAY && ['open', 'worker', 'faults'].includes(a.id)).map(a => a.ended - a.began)]
  const wait = middle(planned.map(r => r.endedAt - r.committedAt)), recover = middle(broken), repairs = went.filter(r => r.kind === 'repair').length
  // A release was bad when it was taken back, or when the next one was a repair.
  const bad = went.filter((r, i) => r.result === 'back' || (r.kind === 'planned' && went[i + 1]?.kind === 'repair')).length, some = went.length > 0
  return [
    { name: 'How often we release', value: some ? `${good.length} in 30 days` : null, goal: '4 or more', ok: some ? good.length >= 4 : null },
    { name: 'From finished to released', value: long(wait), goal: 'under 2 days', ok: wait == null ? null : wait < 2 * DAY },
    { name: 'Releases that caused trouble', value: some ? `${bad} of ${went.length}` : null, goal: 'under 15 of 100', ok: some ? bad / went.length < .15 : null },
    { name: 'Time until it is well again', value: recover == null ? (some ? 'No trouble' : null) : long(recover), goal: 'under 1 hour', ok: recover == null ? (some ? true : null) : recover < 3600 },
    { name: 'Repairs in a hurry', value: some ? String(repairs) : null, goal: 'under 2 a month', ok: some ? repairs < 2 : null },
  ]
}

/** One line over 24 hours, in steps of 15 minutes. A gap in the numbers stays a gap. */
function chart(title, minutes, now, pick, { unit, limit, join = 'max' }) {
  const W = 640, H = 150, L = 44, B = 22, T = 10, R = 8, STEP = 900, from = Math.floor(now / STEP) * STEP - 95 * STEP, parts = Array.from({ length: 96 }, () => [])
  for (const m of minutes) { const i = Math.floor((m.at - from) / STEP), v = pick(m); if (i >= 0 && i < 96 && v != null) parts[i].push(v) }
  const points = parts.map(p => p.length ? (join === 'sum' ? p.reduce((a, b) => a + b) : Math.max(...p)) : null), known = points.filter(p => p != null)
  if (!known.length) return `<figure><figcaption>${title}</figcaption><p class="none">No numbers yet</p></figure>`
  const rough = Math.max(...known, limit ?? 0, 1), ten = 10 ** Math.floor(Math.log10(rough)), top = [1, 2, 2.5, 5, 10].map(n => n * ten).find(n => n >= rough)
  const x = i => L + i * (W - L - R) / 95, y = v => T + (1 - v / top) * (H - T - B), text = v => `${Math.round(v * 10) / 10}${unit}`, wide = (W - L - R) / 95
  let path = '', pen = false
  points.forEach((v, i) => { if (v == null) { pen = false; return } path += `${pen ? 'L' : 'M'}${x(i).toFixed(1)} ${y(v).toFixed(1)}`; pen = true })
  const last = points.findLastIndex(p => p != null), high = points.indexOf(Math.max(...known))
  return `<figure><figcaption>${title} <b>${text(points[last])}</b> <span>now, highest ${text(points[high])} at ${clock(from + high * STEP)}</span></figcaption>
<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${html(title)}, last 24 hours. Now ${text(points[last])}, highest ${text(points[high])}">
${[0, top / 2, top].map(v => `<line class="grid" x1="${L}" x2="${W - R}" y1="${y(v)}" y2="${y(v)}"/><text x="${L - 6}" y="${y(v) + 4}" text-anchor="end">${Math.round(v * 10) / 10}</text>`).join('')}
${[0, 24, 48, 72].map(i => `<text x="${x(i)}" y="${H - 5}">${clock(from + i * STEP)}</text>`).join('')}<text x="${W - R}" y="${H - 5}" text-anchor="end">now</text>
${limit != null ? `<line class="limit" x1="${L}" x2="${W - R}" y1="${y(limit)}" y2="${y(limit)}"/><text x="${W - R}" y="${y(limit) - 4}" text-anchor="end">alarm at ${text(limit)}</text>` : ''}
<path class="line" d="${path}"/><circle class="dot" cx="${x(last)}" cy="${y(points[last])}" r="4"/>
${points.map((v, i) => v == null ? '' : `<g class="look"><rect x="${x(i) - wide / 2}" y="0" width="${wide}" height="${H - B}"/><circle cx="${x(i)}" cy="${y(v)}" r="4"/><title>${clock(from + i * STEP)}: ${text(v)}</title></g>`).join('')}
</svg></figure>`
}

const SIGN = { true: '<i class="ok">✓ Good</i>', false: '<i class="bad">! Look</i>', null: '' }
const table = (heads, rows) => rows.length ? `<div class="wide"><table><thead><tr>${heads.map(h => `<th>${h}</th>`).join('')}</tr></thead><tbody>${rows.map(r => `<tr>${r.map(c => `<td>${c}</td>`).join('')}</tr>`).join('')}</tbody></table></div>` : '<p class="none">No numbers yet</p>'
const tile = (name, value, ok = null, more = '') => `<div class="tile"><span>${name}</span>${value == null ? '<p class="none">No numbers yet</p>' : `<strong>${value}</strong>`}<small>${SIGN[ok]} ${more}</small></div>`

export function page({ now, minutes, open, alarms, releases, copies, pipeline, names = {} }) {
  const r = minutes.at(-1) ?? {}, day = minutes.filter(m => m.at > now - DAY), running = Object.entries(open), asked = day.filter(m => m.up != null)
  const night = copies.findLast(c => c.kind === 'night'), practise = copies.findLast(c => c.kind === 'practise'), live = releases.findLast(x => x.result !== 'stopped')
  const share = asked.length ? 100 * asked.filter(m => m.up).length / asked.length : null, visits = day.reduce((s, m) => s + (m.visits ?? 0), 0), pipe = x => x?.runs ? `${Math.round(100 * x.green / x.runs)}% green` : null
  const hours = Array.from({ length: 24 }, (_, i) => { const from = Math.floor(now / 3600) * 3600 - (23 - i) * 3600, h = day.filter(m => m.at >= from && m.at < from + 3600), most = k => { const v = h.map(m => m[k]).filter(v => v != null); return v.length ? Math.max(...v) : '–' }; return [clock(from), h.reduce((s, m) => s + (m.visits ?? 0), 0), most('p95'), most('cpu'), most('memory'), most('replyWait')] })
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta http-equiv="refresh" content="60"><meta name="robots" content="noindex"><meta http-equiv="content-security-policy" content="default-src 'none'; style-src 'unsafe-inline'"><title>${running.length ? `(${running.length}) ` : ''}Numbers</title><style>
:root{color-scheme:light;--page:#f6f5f2;--card:#fff;--ink:#191919;--soft:#666;--grid:#e7e5e0;--blue:#257de0;--ok:#0b6b2a;--bad:#b3261e}
@media(prefers-color-scheme:dark){:root{color-scheme:dark;--page:#121212;--card:#191919;--ink:#efefef;--soft:#9c9c9c;--grid:#2c2c2c;--blue:#338ced;--ok:#5fce80;--bad:#ff9d94}}
*{box-sizing:border-box}body{margin:0;background:var(--page);color:var(--ink);font:16px/1.45 Geist,system-ui,sans-serif}main{max-width:1120px;margin:auto;padding:24px 16px 64px;display:grid;gap:40px}
h1{font-size:28px;margin:0}h2{font-size:19px;margin:0 0 12px}p{margin:4px 0}section{min-width:0}.soft,figcaption span,.none{color:var(--soft)}
.card,.tile,figure,.wide{background:var(--card);border-radius:20px;padding:16px;margin:0}.grid2{display:grid;gap:12px;grid-template-columns:repeat(auto-fit,minmax(min(100%,420px),1fr))}.tiles{display:grid;gap:12px;grid-template-columns:repeat(auto-fit,minmax(160px,1fr))}
.tile{display:grid;gap:4px;align-content:start}.tile span,.tile small{color:var(--soft);font-size:14px}.tile strong{font-size:22px;font-weight:600}i{font-style:normal;font-weight:600}.ok{color:var(--ok)}.bad{color:var(--bad)}.alarm{border:2px solid var(--bad)}
figcaption{font-size:15px;margin-bottom:8px}svg{display:block;width:100%;height:auto;overflow:visible}svg text{font-size:12px;fill:var(--soft)}.grid{stroke:var(--grid)}.limit{stroke:var(--soft);stroke-width:1.5;stroke-dasharray:6 4}.line{fill:none;stroke:var(--blue);stroke-width:2;stroke-linejoin:round;stroke-linecap:round}.dot,.look circle{fill:var(--blue);stroke:var(--card);stroke-width:2}.look rect{fill:transparent}.look circle{opacity:0}.look:hover circle{opacity:1}
.wide{overflow-x:auto}table{border-collapse:collapse;width:100%;font-size:15px;font-variant-numeric:tabular-nums}th{text-align:left;color:var(--soft);font-weight:500}th,td{padding:8px 12px 8px 0;border-bottom:1px solid var(--grid);white-space:nowrap}tr:last-child td{border:0}details{margin-top:12px}summary{cursor:pointer;padding:12px 0}
</style></head><body><main>
<header><h1>${running.length ? `<span class="bad">! ${running.length} ${running.length === 1 ? 'thing needs' : 'things need'} you</span>` : minutes.length ? '<span class="ok">✓</span> All is well' : 'No numbers yet'}</h1><p class="soft">${when(now)}, new every minute${live ? `. Version ${html(live.result === 'back' ? 'before ' + live.version : live.version)}` : ''}</p></header>
${running.length ? `<section>${running.map(([id, at]) => `<div class="card alarm"><b>${html(names[id] ?? id)}</b><p class="soft">Since ${when(at)}. What to do: guide 4, "${html(id)}"</p></div>`).join('')}</section>` : ''}
<section><h2>Now</h2><div class="tiles">
${tile('Site', r.up == null ? null : r.up ? 'Open' : 'Closed', r.up ?? null, share == null ? '' : `${share.toFixed(share === 100 ? 0 : 2)}% in 24 hours`)}
${tile('Worker', r.worker == null ? null : r.worker ? 'Works' : 'Stopped', r.worker ?? null)}
${tile('Visits in 24 hours', minutes.length ? visits.toLocaleString('en-IN') : null)}
${tile('Orders today', r.orders)}
${tile('Money to look at', r.money, r.money == null ? null : r.money === 0)}
${tile('Disk free', r.diskFree == null ? null : `${r.diskFree} GB`, r.diskFree == null ? null : r.diskFree >= 3)}
${tile('Last night copy', night ? when(night.at) : null, night ? now - night.at < 26 * 3600 : null)}
${tile('A copy was opened', practise ? when(practise.at) : null, practise ? now - practise.at < 40 * DAY : null, practise ? `in ${long(practise.seconds)}` : '')}
</div></section>
<section><h2>Last 24 hours</h2><div class="grid2">
${chart('Visits in 15 minutes', day, now, m => m.visits, { unit: '', join: 'sum' })}
${chart('Slowest answers (5 of 100 are slower)', day, now, m => m.p95, { unit: ' ms', limit: 1000 })}
${chart('Processor', day, now, m => m.cpu, { unit: '%', limit: 80 })}
${chart('Memory', day, now, m => m.memory, { unit: '%', limit: 90 })}
${chart('Oldest waiting reply', day, now, m => m.replyWait == null ? null : m.replyWait / 60, { unit: ' min', limit: 5 })}
${chart('Oldest waiting message or alert', day, now, m => m.messageWait == null ? null : m.messageWait / 60, { unit: ' min', limit: 2 })}
</div>${minutes.length ? `<details><summary>The same as a table</summary>${table(['Hour', 'Visits', 'Slow, ms', 'Processor, %', 'Memory, %', 'Reply waits, sec'], hours)}</details>` : ''}</section>
<section><h2>Pipeline, last 30 days</h2><div class="tiles">
${tile('Tests', pipe(pipeline?.tests), pipeline?.tests?.last?.ok ?? null, pipeline?.tests?.runs ? `of ${pipeline.tests.runs} runs` : '')}
${tile('Tests take', pipeline?.tests?.minutes == null ? null : `${pipeline.tests.minutes} min`)}
${tile('Release runs', pipe(pipeline?.releases), pipeline?.releases?.last?.ok ?? null, pipeline?.releases?.runs ? `of ${pipeline.releases.runs} runs` : '')}
${tile('A release takes', pipeline?.releases?.minutes == null ? null : `${pipeline.releases.minutes} min`)}
</div></section>
<section><h2>Is our way of working healthy?</h2>${table(['', 'Now', 'Goal', ''], health(releases, alarms, now).map(x => [x.name, x.value ?? '<span class="none">No numbers yet</span>', x.goal, SIGN[x.ok]]))}</section>
<section><h2>Releases</h2>${table(['Version', 'When', 'Result', 'What happened'], releases.slice(-12).reverse().map(x => [html(x.version) + (x.kind === 'repair' ? ' (repair)' : ''), when(x.endedAt), { well: '<i class="ok">✓ Well</i>', back: '<i class="bad">! Taken back</i>', stopped: '<i>Stopped before</i>' }[x.result] ?? html(x.result), html(x.why)]))}</section>
<section><h2>Alarms that ended</h2>${table(['What', 'Began', 'Took'], alarms.slice(-12).reverse().map(a => [html(a.say), when(a.began), long(a.ended - a.began)]))}</section>
</main></body></html>`
}

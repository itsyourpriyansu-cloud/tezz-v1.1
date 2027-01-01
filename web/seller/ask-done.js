// What the helper did, day by day: who asked, what changed, when, and Undo for 24 hours.
import { html, icon, pic } from '../shared/html.js'
import { tell } from '../shared/app.js'
import { get, post } from '../shared/net.js'
import { bones, note, sign } from '../shared/pieces.js'
import { day, dayKey, hour } from '../shared/words.js'
import { titled, way } from '../buyer/rows.js'
import { api, shopOf } from './shop.js'

const at = c => `${api(c)}/helper`, MOST = 50
const MARK = [[/price|offer/, 'needs', 'tag-fill'], [/close|open|day|hours|holds/, '', 'calendar-blank-fill'], [/task|list|remind/, 'tap', 'check-circle-fill'],
  [/item|stock|sold|hide|add/, 'buyer', 'package-fill']]
const mark = j => j.state === 'undone' ? sign('money', 'arrow-u-up-left') : j.state === 'failed' ? sign('stop', 'warning-circle-fill') : j.message ? sign('tap',
  'paper-plane-tilt-fill') : sign(...(MARK.find(([w]) => w.test(j.tool)) ?? ['', 'tap', 'check-circle-fill']).slice(1))
const row = j => html`<li class="line" data-key="${j.id}">${mark(j)}<span class="grow"><b>${j.message ? j.summary : html`${j.summary}: ${j.from && `${j.from} to `}${j.to}`}</b>${j.message && html`<small class="asked">${j.to}</small>`}
  <small>${j.mine ? 'You' : j.by} · ${hour(j.at)}${j.state === 'undone' ? ' · taken back' : ''}</small>${j.state === 'failed' && html`<small>Nothing was changed here. ${j.why}</small>`}</span>${j.canUndo && html`<button type="button" class="plain small" data-do="undo" data-id="${j.id}">Undo</button>`}</li>`

export default {
  title: 'What was done',
  async load(c) { const [s, list] = await Promise.all([shopOf(c), get(`${at(c)}/done`)]); c.ui.more = list.length === MOST; return { s, list } },
  wait: () => html`<div class="page">${bones(24, 180)}</div>`,
  view: ({ data: { s, list }, ui, params }) => html`<div class="page">${way(s.helper.name, `/${params.shop}/ask`, { from: s.helper.name })}${titled(`What ${s.helper.name} did`)}
    ${!list.length && html`<section class="card empty">${pic('sparkle')}<p>${s.helper.name} did nothing yet.</p><p class="small soft">Every change stands here, with a name and a time.</p><a class="quiet" href="/${params.shop}/ask?speak=1">Speak to ${s.helper.name}</a></section>`}
    ${Object.values(Object.groupBy(list, j => dayKey(j.at))).map(of => html`<section class="card"><h2>${day(of[0].at)}</h2><ul class="list">${of.map(row)}</ul></section>`)}
    ${ui.more && html`<button type="button" class="quiet" data-do="older">Show older ones</button>`}${list.length > 0 && note('tap', 'You can undo a change for one day. A message that went out stays out.', 'clock-fill')}</div>`,
  do: {
    async undo(c) {
      const now = await post(`${at(c)}/jobs/${c.set.id}/undo`), i = c.data.list.findIndex(j => j.id === c.set.id)
      c.data.list[i] = { ...c.data.list[i], ...now }
      tell('Taken back')
    },
    async older(c) { const more = await get(`${at(c)}/done?before=${encodeURIComponent(c.data.list.at(-1).at)}`); c.data.list.push(...more); c.ui.more = more.length === MOST },
  },
}

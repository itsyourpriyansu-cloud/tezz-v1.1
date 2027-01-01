// Replies we prepared that a seller called wrong. They are read by us here and never teach any AI.
import { html, pic } from '../shared/html.js'
import { get, post } from '../shared/net.js'
import { ago } from '../shared/words.js'
import { line, nothing, titled, told, way } from '../buyer/rows.js'
import { change, look } from './ask.js'

const WHY = { facts: 'A fact is wrong', topic: 'It misunderstood', tone: 'The tone is wrong' }
const one = (r, may) => html`<section class="card" data-key="${r.id}"><div class="wrap ends"><b>${WHY[r.why]}</b><p class="small soft"><a href="/shops/${r.shopId}">${r.shop}</a> · ${ago(r.at)}</p></div>
  <div><p class="small soft">The buyer asked</p><p class="asked">${r.question ? `"${r.question}"` : 'The message is gone.'}</p></div><div><p class="small soft">The AI wrote</p><p class="asked">"${r.words}"</p></div>
  ${r.seenAt ? html`<p class="small soft">Done: ${r.done}</p>` : may && html`<button type="button" class="quiet" data-do="seen" data-id="${r.id}">I dealt with it</button>`}</section>`
export default {
  title: 'Marked as wrong', async load() { const [d, { counts }] = await Promise.all([look('/api/replies'), get('/api/numbers')]); return { ...d, counts } },
  view: ({ data: { rows, may, counts } }) => html`<div class="page">${way('Your desk', '/', { from: 'Your desk' })}${titled('Marked as wrong')}<div class="two"><div class="stack">
    ${rows.length ? rows.map(r => one(r, may)) : nothing(pic('sparkle'), 'Nothing marked.', { soft: 'When a seller marks a reply as wrong, it appears here.' })}</div>
    <div class="stack">${told('money', 'shield-check-fill', '', 'Numbers, addresses and links are hidden. We read these replies here, and no AI learns from them.')}
      <section class="card"><h2>Last 7 days</h2><dl class="sum">${line('Written and sent', (counts.prepared_sent?.[0] ?? 0) + (counts.auto_sent?.[0] ?? 0))}${line('Marked as wrong', counts.replies_wrong?.[0] ?? 0)}</dl></section></div></div></div>`,
  do: { seen: c => change(c, 'What did you do about it?', 'So the next person knows.', 'Write it down', reason => post(`/api/replies/${c.set.id}`, { reason }), { ask: 'For example: the price rule is repaired' }) },
}

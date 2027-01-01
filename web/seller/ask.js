// The talk with the shop's helper. It answers at once. A change or a message waits here for a tap.
import { html, icon } from '../shared/html.js'
import { tell } from '../shared/app.js'
import { get, No, post } from '../shared/net.js'
import { able } from '../shared/mic.js'
import { bones, note } from '../shared/pieces.js'
import { toEnd } from '../shared/talk.js'
import { way } from '../buyer/rows.js'
import { pet } from './pet.js'
import { api, carried, carry, shopOf } from './shop.js'
import { openVoice } from './voice.js'

const FIRST = ['What is today?', 'Who waits for a reply?', 'Close on Sunday', 'Remind me to buy ribbon tomorrow at 11'], at = c => `${api(c)}/helper`
const SAYS = { done: 'Done', undone: 'Taken back', cancelled: 'Stopped, nothing was changed', over: 'This is too old. Please ask again.' }
/** What a job changes, or the exact words that go out. The page with what was done shows it too. */
export const whatOf = j => html`<b>${j.summary}</b>${j.message ? html`<span class="asked">${j.to}</span>` : html`<span>${j.from && html`<span class="soft"><span class="unseen">Before: </span>${j.from}</span> ${icon('arrow-right')} `}<b class="becomes"><span class="unseen">New: </span>${j.to}</b></span>`}`
const waits = t => t.jobs.filter(j => j.state === 'waiting')
const ticked = (c, j) => c.ui.ticks[j.id] ?? !j.look

function job(j, c, several) {
  const words = html`<span class="grow stack close">${whatOf(j)}${j.warning && note('needs', j.warning)}${j.note && html`<small class="soft">${j.note}</small>`}
    ${j.state === 'failed' ? note('stop', html`Nothing was changed here. ${j.why}`) : j.state !== 'waiting' && html`<small>${j.state === 'done' && icon('check')} ${j.state === 'done' && j.message ? 'Sent' : SAYS[j.state]}</small>`}</span>`
  return html`<li class="stack close" data-key="${j.id}">${several && j.state === 'waiting' ? html`<label class="tick"><input type="checkbox" name="job.${j.id}" data-id="${j.id}" data-change="tick" ${ticked(c, j) ? html`checked` : ''}>${words}</label>` : words}
    ${j.canUndo && html`<button type="button" class="quiet" data-do="undo" data-id="${j.id}">${icon('arrow-u-up-left')}Undo</button>`}</li>`
}
/** One filled button on the page: the newest thing that waits. */
function jobs(t, c, newest) {
  const open = waits(t), several = t.jobs.length > 1, on = open.filter(j => !several || ticked(c, j)), sends = on.some(j => j.message)
  return html`<form class="card stack job" data-do="yes" data-id="${t.id}">${several && html`<h2>I heard ${t.jobs.length} jobs</h2>`}<ul class="stack">${t.jobs.map(j => job(j, c, several))}</ul>
    ${open.length > 0 && html`<button class="${newest ? 'go' : 'quiet'}" ${on.length ? '' : html`disabled`}><span><b>${several ? `Do what is ticked (${on.length})` : sends ? 'Send' : 'Yes, do it'}</b></span></button>
      ${several && sends && html`<p class="small soft">A message goes out with this tap.</p>`}<button type="button" class="quiet" data-do="no" data-id="${t.id}">${several ? 'None of them' : 'No'}</button>`}</form>`
}
const part = (p, t, n, c) => html`${p.text && html`<div class="said"><p>${p.text}</p>${p.lists?.map(l => html`<b>${l.title}</b><ul>${l.lines.map(x => html`<li>${x}</li>`)}</ul>`)}</div>`}
  ${p.choices?.length > 0 && html`<div class="wrap">${p.choices.map((o, i) => html`<button type="button" class="chip" data-do="pick" data-id="${t.id}" data-part="${n}" data-n="${i}">${o.label}</button>`)}</div>`}
  ${p.link && (p.flow ? html`<button type="button" class="quiet" data-do="flow" data-id="${t.id}" data-part="${n}">${p.link.words}${icon('caret-right')}</button>` : html`<a class="quiet" href="/${c.params.shop}${p.link.to}">${p.link.words}${icon('caret-right')}</a>`)}`

/** How the helper looks now, and the word beside it. */
function mood(c) {
  const t = c.data.talks.at(-1), states = t?.jobs.map(j => j.state) ?? []
  if (c.ui.asking) return ['thinking', 'Is thinking']
  if (!t) return ['hello', 'Your helper']
  if (states.includes('failed')) return ['sorry', 'That did not work']
  if (states.includes('waiting')) return [t.jobs.some(j => j.message) ? 'writing' : 'waiting', 'Waits for your tap']
  if (states.includes('done')) return ['money', 'Done']
  return t.answer.parts.some(p => /^I (am not sure|do not do)/.test(p.text ?? '')) ? ['unsure', 'Is not sure'] : ['found', 'Your helper']
}
/** Under the last thing that was spoken: what was heard may be wrong. */
const heardWrong = (c, t) => c.ui.spoken === t.id && t === c.data.talks.at(-1) && html`<p class="row heard"><button type="button" class="plain small" data-do="fix">Fix the words</button><button type="button" class="plain small" data-do="speak">Say it again</button></p>`
const voice = c => openVoice({ helper: c.data.s.helper, shop: c.params.shop, heard: async text => { await say(c, text, { spoken: true }); c.ui.spoken = c.data.talks.at(-1)?.id;
  c.draw() }, type: () => document.querySelector('#text')?.focus() })

/** Puts the newest state of some jobs into every answer that shows them. */
const fresh = (c, list) => { for (const t of c.data.talks) t.jobs = t.jobs.map(j => list.find(x => x.id === j.id) ?? j) }
/** Words that did not go out, typed or spoken, stand in the box again. */
function giveBack(c, words) { const box = document.querySelector('#text'); c.ui.back = words; if (box && !box.value) box.value = words }
async function say(c, text, more = {}) {
  const words = text.trim()
  if (!words) return
  if (c.ui.asking) { giveBack(c, words); throw new No('ASKING', 'One moment. Your last question is still being answered.') }
  c.ui.asking = words
  c.draw()
  toEnd()
  try {
    const t = await post(at(c), { text: words, ...more })
    fresh(c, t.jobs)
    c.data.talks.push(t)
  } catch (err) { giveBack(c, words); throw err } finally { delete c.ui.asking }
  c.draw()
  toEnd()
}
const find = (c, id) => c.data.talks.find(t => String(t.id) === String(id))
/** When something changed meanwhile, the page shows how it is now, and the reason is said. */
async function decide(c, path, body) {
  try { fresh(c, [await post(`${at(c)}/${path}`, body)].flat()) } catch (err) { await c.reload().catch(() => {}); throw err }
}

export default {
  title: c => c.data ? `Ask ${c.data.s.helper.name}` : 'Ask',
  async load(c) {
    const [s, talks] = await Promise.all([shopOf(c), get(at(c))])
    c.ui.ticks ??= {}
    c.ui.back ??= carried('ask')
    return { s, talks }
  },
  live: c => { toEnd(); if (c.query.get('speak')) { history.replaceState(history.state, '', location.pathname); c.query.delete('speak'); voice(c) } },
  wait: () => html`<div class="page">${bones(24, 120, 48)}</div>`,
  view(c) {
    const { s, talks } = c.data, home = `/${c.params.shop}`, newest = talks.findLast(t => waits(t).length), { asking } = c.ui, [looks, word] = mood(c)
    return html`<div class="page has-foot chat ask">${way('Today', home, { from: 'Today', right: html`<a class="round" href="${home}/ask/done" aria-label="What ${s.helper.name} did">${icon('clock')}</a>` })}
      <div class="row helps">${pet(s.helper, looks)}<div class="grow"><h2 class="h1">${s.helper.name}</h2><p class="small soft" role="status">${word}</p></div></div>
      ${!talks.length && !asking && html`<section class="card"><h2>What shall we do?</h2><p>Say or write it in your own words, also in Hindi, Telugu, Tamil or another Indian language. Nothing changes before you tap.</p></section>`}
      <div class="talk" role="log">${talks.map(t => html`<div class="stack close" data-key="talk-${t.id}"><p class="said mine">${t.asked}</p>${heardWrong(c, t)}${t.answer.text && html`<p class="said">${t.answer.text}</p>`}
        ${t.answer.parts.map((p, n) => part(p, t, n, c))}${t.jobs.length > 0 && jobs(t, c, t === newest)}</div>`)}
        ${asking && html`<div class="stack close" data-key="asking"><p class="said mine">${asking}</p><p class="said"><i class="spin"></i><span class="unseen">One moment</span></p></div>`}</div>
      ${!asking && html`<div class="wrap">${!talks.length && FIRST.map(x => html`<button type="button" class="chip" data-do="example">${x}</button>`)}<a class="chip" href="${home}/ask/say">What you can say</a></div>`}
      <div class="foot"><form data-do="say"><div class="writer glass"><textarea name="text" id="text" rows="1" maxlength="500" aria-label="Ask or tell ${s.helper.name}"
          placeholder="Ask or tell ${s.helper.name}">${c.ui.back ?? ''}</textarea>
        ${able() && html`<button type="button" class="round mic" data-do="speak" aria-label="Speak">${icon('microphone-fill')}</button>`}<button class="round send" aria-label="Ask">${icon('paper-plane-tilt-fill')}</button></div></form></div></div>`
  },
  do: {
    async say(c) {
      const box = c.form.elements.text, text = box.value
      box.value = c.ui.back = ''
      await say(c, text)
    },
    example: c => say(c, c.el.textContent),
    pick(c) { const p = find(c, c.set.id).answer.parts[c.set.part], o = p.choices[c.set.n]; return say(c, o.say ?? p.say, o.pick ? { pick: o.pick } : {}) },
    flow: c => { carry('flow', find(c, c.set.id).answer.parts[c.set.part].flow); return c.go(`/${c.params.shop}/flows/new`) },
    tick: c => { c.ui.ticks[c.set.id] = c.el.checked },
    async yes(c) {
      const t = find(c, c.set.id), ids = waits(t).filter(j => t.jobs.length === 1 || ticked(c, j)).map(j => j.id)
      await decide(c, 'yes', { ids })
      if (ids.some(id => t.jobs.find(j => j.id === id)?.state === 'failed')) tell('Not everything could be done. The reason stands beside it.')
    },
    no: c => decide(c, 'no', { ids: waits(find(c, c.set.id)).map(j => j.id) }),
    undo: c => decide(c, `jobs/${c.set.id}/undo`),
    // what was heard stands as the seller's own line, and a spoken yes does nothing on the server
    speak: voice, fix: c => { const box = document.querySelector('#text'); box.value = c.data.talks.at(-1).asked; box.focus() },
  },
}

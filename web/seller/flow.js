// One automatic reply as a map: what somebody writes, what goes out by itself, and what stays with the seller.
// Every change is kept as a draft at once. Buyers only ever get the words that the owner has read and turned on.
import { go, tell } from '../shared/app.js'
import { html, icon } from '../shared/html.js'
import { micButton, micTaps } from '../shared/mic.js'
import { del, get, post, put } from '../shared/net.js'
import { main, sure } from '../shared/pieces.js'
import { way } from '../buyer/rows.js'
import { map, named, notes } from './flow-map.js'
import { openAdd, openStep, openTry, postRow } from './flow-steps.js'
import { face, pet } from './pet.js'
import { api, carried, carry, shopOf } from './shop.js'

const at = c => `${api(c)}/flows/${c.params.id}`, home = c => `/${c.params.shop}/flows`, read = c => go(`${home(c)}/${c.params.id}/read`)
const REMIND = 'Remind them after 4 hours', SIZES = ['50', '65', '80', '100', '125', '150']
/** What one can say here. They stand in the field first, where they can be changed. */
const ideas = f => ['If they ask about delivery, say yes', !f.ways.some(w => w.when === 'quiet') && REMIND].filter(Boolean)

// ── what the helper answers to a sentence ──
const says = (title, ...inside) => html`<section class="card says" role="status"><div class="row"><h3 class="grow">${title}</h3><button type="button" class="round clear" data-do="heard" aria-label="Close">${icon('x')}</button></div>${inside}</section>`
function answer({ data: d }) {
  const t = d.told
  if (!t) return ''
  if (t.ask === 'post') return says('Which post?', html`<div class="stack close">${d.posts.slice(0, 3).map(postRow)}</div><div class="wrap"><button type="button" class="quiet small" data-do="next">My next post</button>${d.posts.length > 3 && html`<button type="button" class="quiet small" data-do="choose">Another post</button>`}</div>`)
  if (t.ask === 'item' && d.items.length) return says('Which item do I send?', html`<div class="wrap">${d.items.slice(0, 5).map(i => html`<button type="button" class="chip" data-do="item" data-id="${i.id}">${i.title}</button>`)}${d.items.length > 5 && html`<button type="button" class="quiet small" data-do="choose">Another one</button>`}</div>`)
  if (t.no) return says(t.line ? 'That is not allowed' : 'I changed nothing', html`<p class="small">${t.no}</p>`, t.line && d.flow && html`<p class="small soft">I can write "${t.line}" after the link.</p><div class="wrap"><button type="button" class="quiet small" data-do="line">Add that line</button></div>`)
  if (t.ask) return ''
  if (t.unsure) return says('I did not understand, so I changed nothing', html`<p class="small soft">You can say:</p>${d.flow ? html`<div class="wrap">${ideas(d.flow).map(x => html`<button type="button" class="quiet small" data-do="idea" data-say="${x}">${x}</button>`)}</div>` : html`<p class="small">${first(d)[0]}</p>`}`)
  return says(d.on ? 'I changed it. The old words still go out.' : t.made ? 'I drew it. It is not on yet.' : 'I changed it. It is not on yet.', html`<ul class="did">${t.did.map(x => html`<li>${icon('check-circle-fill')}${x}</li>`)}</ul>
    <div class="wrap"><button type="button" class="quiet small" data-do="undo">${icon('arrow-u-up-left')}Undo</button><button type="button" class="quiet small" data-do="tryIt">${icon('play')}Try it</button></div>`)
}
const bar = d => html`<form class="tell" data-do="say"><div class="writer glass">${face(d.helper)}<textarea name="said" id="said" rows="1" maxlength="300" aria-label="Tell ${d.helper.name} what to do" placeholder="Tell ${d.helper.name} what to do"></textarea>
  ${micButton()}<button class="round send" aria-label="Do it">${icon('paper-plane-tilt-fill')}</button></div></form>`

// ── a new one ──
const first = d => { const item = d.items[0]?.title; return [`When someone comments price on my new reel, send them the ${item ? `${item} ` : ''}link`, item ? `Jo bhi link likhe, uske DM me ${item} ka link bhejo` : 'When someone comments link on all posts, send them the link'] }
const begin = c => html`<div class="page flow begin">${way('Automatic replies', home(c), { from: 'Automatic replies' })}<div class="named"><h1>New automatic reply</h1></div><div class="two"><div class="stack">
    <div class="empty">${pet(c.data.helper, 'hello')}<h2>What should happen under your posts?</h2>
      <p class="small soft">Say it in one sentence. ${c.data.helper.name} draws it, you read it, then you turn it on.</p></div>
    <section class="stack close"><h3>Tap one, or say your own</h3>${first(c.data).map(x => html`<button type="button" class="sentence" data-do="example" data-say="${x}">${x}</button>`)}</section>
    ${c.data.posts.length > 0 && html`<section class="stack close"><h3>Or start with a post</h3>${c.data.posts.slice(0, 8).map(postRow)}</section>`}</div>
  <div class="foot">${answer(c)}${bar(c.data)}</div></div></div>`

/** The one thing to do next. A helper of the shop prepares, and the owner turns on. */
function next(d) {
  if (d.on && !d.changed) return html`<button type="button" class="quiet stop" data-do="off">Stop it</button>`
  if (d.why === 'item' && d.faults.some(f => f.step === 'start' && f.stop)) return main('Choose another', { do: 'choose' })
  return d.owner ? main(d.on ? 'Read and change' : 'Read and turn on', { do: 'read', off: !d.flow.posts }) : main('Ask the owner', { do: 'askOwner', off: d.faults.some(f => f.stop) })
}

export default {
  title: c => c.data?.name ?? 'New automatic reply',
  async load(c) {
    const isNew = c.params.id === 'new', [shop, choices, flow] = await Promise.all([shopOf(c), get(`${api(c)}/flows/choices`), isNew ? {} : get(at(c))])
    return { ...choices, ...flow, past: [], owner: shop.role === 'owner', helper: shop.helper, ready: shop.readyReplies, told: isNew ? undefined : JSON.parse(carried('told') || 'null') }
  },
  live() {
    const box = document.querySelector('#said'), step = new URLSearchParams(location.search).get('step')
    if (location.pathname.endsWith('/new')) { const words = carried('flow'); if (words) box.value = words }   // what was said to the shop's helper
    else if (step) [...document.querySelectorAll('.step')].find(x => x.dataset.step === step)?.click()
    document.addEventListener('click', through, true)
    return () => document.removeEventListener('click', through, true)
  },
  view(c) {
    const d = c.data
    if (!d.flow) return begin(c)
    return html`<div class="page flow">${way('Automatic replies', home(c), { from: 'Automatic replies' })}${named(d)}<div class="two"><div class="stack">${notes(d)}
      <div class="switcher looks not-wide" role="group" aria-label="How it is shown">${[['', 'Steps'], ['names', 'Map']].map(([v, w]) => { const on = (c.ui.names ?? '') === v; return html`<button type="button" data-do="show" data-to="${v}" aria-pressed="${String(on)}">${on && icon('check')}${w}</button>` })}</div>
      <div class="canvas">${map(d, c.ui.names, c.ui.size ?? '100')}</div>
      <div class="sizes" role="group" aria-label="How big it is">
        <button type="button" class="round" data-do="size" data-by="-1" aria-label="Smaller">${icon('minus')}</button>
        <button type="button" data-do="size" data-by="0" aria-label="Show all of it">All</button>
          <button type="button" class="round" data-do="size" data-by="1" aria-label="Larger">${icon('plus')}</button></div>
      <p class="ends wrap">${d.on && d.changed && html`<button type="button" class="plain red-words" data-do="off">Stop it</button>`}<button type="button" class="plain red-words" data-do="away">Take this reply away</button></p></div>
    <div class="stack"><section class="card only-tablet"><h3>Tap a step to open it here</h3><p class="small soft">Blue goes out by itself. Yellow waits for your tap. Grey is always on.</p></section>
      <div class="foot">${answer(c)}${bar(d)}<div class="does-it"><button type="button" class="round raised only-wide" data-do="undo" aria-label="Undo" ${d.past.length ? '' : html`disabled`}>${icon('arrow-u-up-left')}</button><button type="button" class="quiet" data-do="tryIt">Try it</button>${next(d)}</div></div></div></div></div>`
  },
  do: {
    show: c => { c.ui.names = c.set.to }, add: c => openAdd(c), read: c => read(c), tryIt: c => openTry(c), heard: c => { delete c.data.told },
    step: c => opened(c, c.set.step), choose: c => opened(c, 'start'),
    size(c) {
      const el = document.querySelector('.map'), now = Number(el.dataset.size), by = Number(c.set.by), room = el.parentElement.clientWidth - 48
      c.ui.size = by ? SIZES[Math.min(SIZES.length - 1, Math.max(0, SIZES.indexOf(String(now)) + by))] : SIZES.findLast(s => s <= 100 && el.scrollWidth / now * s <= room) ?? SIZES[0]
    },
    off: c => sure('Stop it?', 'From now on nothing goes out by itself under this post. Comments come to you.', 'Stop it', async () => { await post(`${at(c)}/off`); await c.reload() }),
    away: c => sure('Take it away?',
      'The reply is off at once and leaves your list. Messages that were sent stay in your inbox.', 'Take it away', async () => { await del(at(c)); go(home(c), { replace: true }) }),
    async askOwner(c) { await post(`${at(c)}/ask`); tell('The owner sees it now') },
    example: c => hear(c, c.set.say), idea: c => into(c.set.say),
    post: c => c.data.flow ? picked(c, { posts: 'chosen', post: c.set.id, place: c.set.place }) : make(c, { flow: { posts: 'chosen', post: c.set.id, place: c.set.place }, did: [`On "${c.data.posts.find(p => p.id === c.set.id).title}"`] }),
    next: c => picked(c, { posts: 'next', post: null }), item: c => picked(c, { item: c.set.id }),
    line: c => change(c, f => { f.message += `\n${c.data.told.line}.` }, 'The line is in your message'),
    undo: c => undo(c),
    say: c => hear(c, c.form.elements.said.value),
    // What was heard stands in the field first. Nothing happens before a tap.
    ...micTaps((c, text) => into(text)),
  },
}
function into(words) { const box = document.querySelector('#said'); box.value = words; box.focus() }
function opened(c, id) {
  c.data.open = id
  c.draw()
  openStep(c, id)
  document.querySelector('.step.here')?.scrollIntoView({ block: 'nearest', inline: 'nearest' })
}
/** Beside an open step the map stays in sight. A tap on another step there opens that one. */
function through(e) {
  if (!e.target.matches?.('dialog.side')) return
  const box = e.target.getBoundingClientRect(), on = r => e.clientX >= r.left && e.clientX <= r.right && e.clientY >= r.top && e.clientY <= r.bottom
  const other = !on(box) && [...document.querySelectorAll('.page .step')].find(x => on(x.getBoundingClientRect()))
  if (other) { e.stopPropagation(); other.click() }
}
async function hear(c, words) {
  const said = words.trim(), d = c.data, box = document.querySelector('#said')
  if (!said) return
  const h = await post(`${api(c)}/flows/listen`, { said, flow: d.flow, id: d.id }), heard = { did: h.did, ask: h.ask?.what, no: h.no, line: h.line, unsure: h.unsure }
  if (h.no || h.unsure) d.told = heard                       // the words stay in the field, so they can be changed
  else box.value = ''
  if (h.flow && !d.flow) return make(c, { ...heard, flow: h.flow })
  if (h.flow) { await change(c, () => h.flow); d.told = heard }
  if (h.on) { delete d.told; read(c) }
  if (h.off) { await post(`${at(c)}/off`); tell('It is off'); await c.reload() }
}
/** The first sentence, or a post: the reply is there from now on. */
async function make(c, { flow: part, ...heard }) {
  const { id, flow } = await post(`${api(c)}/flows`, {})
  await put(`${api(c)}/flows/${id}`, { no: 1, flow: { ...flow, ...part } })
  carry('told', JSON.stringify({ ...heard, made: true, ask: heard.ask ?? (part.item ? undefined : 'item') }))
  go(`${home(c)}/${id}`, { replace: true })
}
async function picked(c, part) {
  await change(c, f => Object.assign(f, part))
  c.data.told = c.data.flow.item ? undefined : { ask: 'item' }
}
async function keepIt(c, flow) { const d = c.data; Object.assign(d, await put(at(c), { no: d.no, flow })); delete d.told }
/** Every change goes to the server at once. It keeps it, and says what is wrong with it. `edit` changes a copy, or gives back a new one. */
export async function change(c, edit, words) {
  const before = c.data.flow, copy = structuredClone(before)
  await keepIt(c, edit(copy) ?? copy)
  c.data.past.push(before)
  if (words) tell(words, () => { c.data.past.pop(); return keepIt(c, before) })
}
/** One step back. A reply that was only just made goes away again. */
async function undo(c) {
  const before = c.data.past.pop()
  if (before) return keepIt(c, before)
  if (!c.data.told?.made) return undefined
  await del(at(c))
  go(`${home(c)}/new`, { replace: true })
}

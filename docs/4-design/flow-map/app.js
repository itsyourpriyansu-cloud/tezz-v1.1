// The screens of the flow map. All rules are in flow.js. This page sends nothing: Instagram, the shop and the buyers are pretend.
import { addAnswer, addPublic, addQuiet, all, BLANKS, canAdd, CARD, check, find, layout, LIMITS, listen, newFlow, remove, tryAnswer, tryComment } from './flow.js'
const $ = (q, el = document) => el.querySelector(q)
const ITEMS = [{ id: 'chocolate-cake', title: 'Chocolate cake', price: '₹1,200', pic: 'cake' }, { id: 'festive-hamper', title: 'Festive hamper', price: '₹1,600', pic: 'gift' }, { id: 'truffle-box', title: 'Truffle box of 12', price: '₹650', pic: 'gift' }]
const POSTS = [{ id: 'p1', title: 'Chocolate cake for Riya', item: 'chocolate-cake', pic: 'cake', when: 'Reel, yesterday' }, { id: 'p2', title: 'Festive hampers are open', item: 'festive-hamper', pic: 'gift', when: 'Post, 3 January' }, { id: 'p3', title: 'How we make truffles', item: 'truffle-box', pic: 'gift', when: 'Reel, 28 December' }]
const SHOP = { items: ITEMS, posts: POSTS, today: '2027-01-07', handle: 'ashabakes' }
// One other flow is already on, so the page can show what happens when two want the same post.
const OTHERS = [{ name: 'Hampers', start: { where: ['instagram', 'facebook'], posts: 'chosen', post: 'p2' } }]
const SAY = ['When someone comments price on my new reel, send them the chocolate cake link', 'Jo bhi link likhe, uske DM me truffle box ka link bhejo, truffles reel par', 'If they ask about eggless, say Yes, free of charge', 'Remind them after 4 hours if they did not order', 'Only send the link if they follow me first']

let flow = null, live = null, past = [], open = null, lit = [], fresh = [], view = 'steps', scale = 1, auto = true, test = null, said = null
const app = $('.app'), small = () => app.classList.contains('small')

/** Text only ever goes in as text, never as HTML: it comes from people. */
function h(tag, props = {}, ...kids) {
  const el = document.createElement(tag)
  for (const [k, v] of Object.entries(props)) if (v === undefined || v === false) continue; else if (k.startsWith('on')) el[k] = v; else if (k === 'class') el.className = v; else if (k === 'value') el.value = v; else el.setAttribute(k, v === true ? '' : v)
  el.append(...kids.flat().filter(k => k !== null && k !== undefined && k !== false)); return el
}
const icon = name => { const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg'), u = document.createElementNS('http://www.w3.org/2000/svg', 'use'); s.setAttribute('aria-hidden', 'true'); u.setAttribute('href', `#${name}`); s.append(u); return s }
const img = (name, size = 40) => h('img', { src: `files/${name}.webp`, alt: '', width: size, height: size, draggable: 'false' })
const go = (words, onclick, more = '') => h('button', { class: `go ${more}`, onclick }, h('span', {}, words)), quiet = (words, onclick, more = '') => h('button', { class: `quiet ${more}`, onclick }, words)
const item = () => ITEMS.find(i => i.id === flow?.item), post = () => POSTS.find(p => p.id === flow?.start.post)
const day = d => new Date(`${d}T00:00:00Z`).toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'UTC' })
const filled = text => text.replace(/\{(\w+)\}/g, (_, b) => ({ name: 'Riya', item: item()?.title ?? '(item)', price: item()?.price ?? '(price)', link: item() ? `thezeroapp.store/${SHOP.handle}/${item().id}` : '(link)' })[b] ?? `{${b}}`)
const problems = () => check(flow, OTHERS, SHOP.today)
const changed = () => live && JSON.stringify(live) !== JSON.stringify(flow)
const title = () => !flow ? 'New automatic reply' : flow.start.posts === 'all' ? 'All my posts' : flow.start.posts === 'next' ? 'My next post' : post()?.title ?? 'New automatic reply'

// ───────── words on a card ─────────
const MATCH = s => s.match === 'every' ? 'Every comment' : s.match === 'words' ? s.words.map(w => `"${w}"`).join(', ') || 'Choose the words' : 'Asks for price or link'
const FACE = { start: 'start', guard: 'guard', message: 'send', public: 'chat', sort: 'sort', saved: 'send', nudge: 'clock' }
function words(key, kind, step, way) {
  if (kind === 'start') return ['Somebody comments', `${MATCH(step)}${step.until ? `, until ${day(step.until)}` : ''}`, step.posts ? title() : null]
  if (kind === 'guard') return ['Safety first', 'Illness, allergy, complaint: straight to you', 'Always on', 'fixed']
  if (kind === 'public') return ['Line under the post', step.lines[0] ?? '', 'By itself']
  if (kind === 'message') return ['Private message', filled(step.text), 'By itself']
  if (kind === 'sort') return ['The buyer answers', 'Mimi reads what they want', null]
  if (kind === 'saved') return [way?.about ? `Asks about ${way.about}` : 'Asks about ...', filled(step.text) || 'Write your answer', 'By itself']
  if (kind === 'nudge') return [`Quiet for ${way?.hours ?? 4} ${way?.hours === 1 ? 'hour' : 'hours'}`, filled(step.text), 'By itself']
  return [way ? 'Anything else' : 'The buyer answers', 'Mimi writes an answer about this item', 'You tap Send', 'you']
}
function card({ id, kind, step, way }, list) {
  const [name, line, badge, look = ''] = words(id, kind, step, way), bad = list.find(p => p.step === id && p.stop)
  const pic = kind === 'mimi' ? img('cat-idle') : kind === 'start' && post() ? img(post().pic) : kind === 'start' ? icon(flow.start.where[0] ?? 'instagram') : icon({ guard: 'lock', message: 'send', public: 'chat', sort: 'split', saved: 'send', nudge: 'clock' }[kind])
  return h('button', { class: `step ${kind}${way ? ' way' : ''}${lit.includes(id) ? ' lit' : ''}${fresh.includes(id) ? ' fresh' : ''}`, 'data-id': id, 'aria-pressed': String(open === id), onclick: () => choose(id) },
    h('span', { class: 'pic' }, pic), h('b', {}, name), h('span', { class: 'line' }, line), bad ? h('span', { class: 'badge bad' }, bad.say.length > 30 ? 'Look at this' : bad.say) : badge && h('span', { class: `badge ${look}` }, badge))
}
const adder = () => canAdd(flow).length ? h('button', { class: 'add', onclick: () => choose('add'), 'data-id': 'add' }, icon('plus'), 'Add a step') : null

// ───────── the large map and the phone list: two looks at the same flow ─────────
function draw() {
  const map = $('#map'), was = document.activeElement?.dataset?.id, top = map.scrollTop
  app.classList.toggle('none', !flow); $('#name').textContent = title()
  const state = !live ? ['Not on yet', ''] : changed() ? ['On. Your change waits', 'wait'] : ['On', 'on']
  $('#state').replaceChildren(h('span', { class: `chip ${state[1]}` }, state[0])); $('#undo').hidden = !past.length; $('#try').hidden = $('#turn').hidden = !flow; $('#views').hidden = !flow || !small()
  $('#turn').disabled = Boolean(live && !changed()); $('#turn span').textContent = live ? changed() ? 'Read and change' : 'It is on' : small() ? 'Turn on' : 'Read and turn on'
  for (const b of $('#views').children) b.setAttribute('aria-pressed', String(b.dataset.view === view))
  if (!flow) { map.className = 'empty'; map.replaceChildren(img('cat-idle', 128), h('h2', {}, 'What should happen under your posts?'), h('p', {}, 'Say it in one sentence. Mimi draws it, you read it, and then you turn it on.'), h('div', { class: 'wrap' }, SAY.slice(0, 2).map(s => h('button', { class: 'opt', onclick: () => send(s) }, s))), h('b', {}, 'Or start with a post'), h('div', { class: 'wrap' }, POSTS.map(p => postButton(p, () => { keep(); flow = newFlow(); setPost(p); tellMimi({ text: 'I made the usual one. Tap a step to change it.' }); show('start') })))); $('.zoom').hidden = true; return }
  const list = problems(), asList = small() && view === 'steps'; $('.zoom').hidden = small(); if (small()) scale = 1
  if (asList) {
    map.className = 'list'; const way = s => lit.includes(s)
    const pipe = on => h('div', { class: `pipe ${on ? 'lit' : ''}` })
    map.replaceChildren(card({ id: 'start', kind: 'start', step: flow.start }, list), pipe(way('guard')), card({ id: 'guard', kind: 'guard' }, list), ...flow.steps.flatMap(s => [pipe(way(s.id)), card({ id: s.id, kind: s.kind, step: s }, list), s.ways && pipe(false), s.ways && h('div', { class: 'ways' }, s.ways.map(w => card({ id: w.id, kind: w.steps[0].kind, step: w.steps[0], way: w }, list)))].filter(Boolean)), adder() ?? '')
    map.scrollTop = top
  } else {
    map.className = 'map'; const ph = small(), pad = ph ? 16 : 26, m = layout(flow, ph ? Math.min(map.clientWidth - pad * 2, 720) : 0), at = Object.fromEntries(m.nodes.map(n => [n.id, n])), last = m.nodes.at(-1), wide = ph ? map.clientWidth : m.w + pad * 2, tall = m.h + 84, side = ph ? (wide - m.w) / 2 : pad, head = Math.max(pad, (map.clientHeight / scale - tall - 130) / 2), high = head + tall + 120
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); svg.setAttribute('class', 'wires'); svg.setAttribute('aria-hidden', 'true')
    for (const [from, to] of m.lines) {
      const a = at[from], b = at[to], p = document.createElementNS(svg.namespaceURI, 'path'), c = document.createElementNS(svg.namespaceURI, 'circle')
      const [x1, y1, x2, y2] = ph ? [a.x + a.w / 2, a.y + a.h, b.x + b.w / 2, b.y] : [a.x + a.w, a.y + a.h / 2, b.x, b.y + b.h / 2], [X1, Y1, X2, Y2] = [x1 + side, y1 + head, x2 + side, y2 + head], bend = ph ? (Y2 - Y1) * .6 : (X2 - X1) * .6
      p.setAttribute('d', ph ? `M${X1} ${Y1}C${X1} ${Y1 + bend} ${X2} ${Y2 - bend} ${X2} ${Y2}` : `M${X1} ${Y1}C${X1 + bend} ${Y1} ${X2 - bend} ${Y2} ${X2} ${Y2}`); if (lit.includes(from) && lit.includes(to)) p.setAttribute('class', 'lit'); c.setAttribute('cx', X2); c.setAttribute('cy', Y2); c.setAttribute('r', 4); svg.append(p, c)
    }
    const plus = adder(); if (plus) Object.assign(plus.style, ph ? { left: `${side}px`, top: `${m.h + head + 16}px`, width: `${m.w}px` } : { left: `${last.x + side}px`, top: `${m.h + head + 22}px`, width: `${CARD.w}px` })
    const world = h('div', { class: 'world' }, svg, m.nodes.map(n => { const el = card(n, list); Object.assign(el.style, { left: `${n.x + side}px`, top: `${n.y + head}px`, width: `${n.w}px`, height: `${n.h}px` }); return el }), plus)
    Object.assign(world.style, { width: `${wide}px`, height: `${high}px`, transform: `scale(${scale})` })
    const keepX = map.scrollLeft, room = h('div', { class: 'room' }, world); Object.assign(room.style, { width: `${wide * scale}px`, height: `${high * scale}px`, overflow: 'hidden' })
    map.replaceChildren(room); map.scrollTo(keepX, top); world.dataset.wide = wide
  }
  fresh = []; if (was) $(`[data-id="${was}"]`, map)?.focus({ preventScroll: true })
}
const fit = () => { auto = true; if (small()) return; const w = $('.world')?.dataset.wide; if (w) { scale = Math.max(.35, Math.min(1, $('#map').clientWidth / w)); draw(); $('#map').scrollTo(0, 0) } }

// ───────── changes ─────────
const keep = () => { past.push(JSON.stringify(flow)); past = past.slice(-30) }
const change = fn => { keep(); fn(); draw(); panel() }
function undo() { if (!past.length) return; flow = JSON.parse(past.pop()); open = null; lit = []; test = null; said = null; talk(); draw(); panel(); toast('Back to how it was') }
function setPost(p) { flow.start.posts = 'chosen'; flow.start.post = p.id; flow.item = p.item }
function choose(id) { if (id !== 'try') { lit = []; test = null } show(id) }
function show(id) { open = id; draw(); panel(); if (small() && id) { $('#panel').inert = false; $('#panel h2')?.focus() } }
function shut() { const was = open; open = null; lit = small() ? lit : []; draw(); panel(); $(`[data-id="${was}"]`)?.focus() }

// ───────── one step, opened ─────────
/** replaceChildren writes "null" on the screen, so nothing that is missing may reach it. */
const fillWith = (el, ...kids) => el.replaceChildren(...kids.filter(Boolean))
const opt = (words, on, onclick, pic) => h('button', { class: 'opt', 'aria-pressed': String(Boolean(on)), onclick }, pic ?? '', words)
const postButton = (p, onclick, on) => h('button', { class: 'opt post', 'aria-pressed': String(Boolean(on)), onclick }, h('span', { class: 'shot' }, img(p.pic, 34)), h('span', {}, h('b', {}, p.title), h('br'), h('small', {}, p.when)))
const hint = (words, look = '', pic = 'warning') => h('div', { class: `hint ${look}` }, icon(pic), h('span', {}, words))
function wrongs(id) { const box = h('div', { class: 'wrongs', role: 'status' }); box.refresh = () => { const l = problems().filter(p => p.step === id); box.replaceChildren(...l.map(p => hint(p.say, p.stop ? 'bad' : 'warn'))); box.hidden = !l.length }; box.style.display = 'grid'; box.style.gap = '8px'; box.refresh(); return box }
function editor(id, label, value, set, blanks = true) {
  const box = wrongs(id), preview = h('div', { class: 'say out' }, filled(value) || '...'), area = h('textarea', { class: 'box', id: 'words', value, maxlength: LIMITS.text + 200 })
  let first = true
  area.oninput = () => { if (first) { keep(); first = false } set(area.value); preview.textContent = filled(area.value) || '...'; box.refresh(); draw() }
  const put = b => { area.setRangeText(`{${b}}`, area.selectionStart, area.selectionEnd, 'end'); area.oninput(); area.focus() }
  return [h('section', {}, h('label', { for: 'words' }, h('h3', {}, label)), area, blanks && h('div', { class: 'wrap' }, BLANKS.map(b => h('button', { class: 'opt', onclick: () => put(b), 'aria-label': `Put in the ${b}` }, icon('plus'), b)))), box, h('section', {}, h('h3', {}, 'Riya reads'), preview)]
}
const itemPicker = () => h('section', {}, h('h3', {}, 'Which item'), h('div', { class: 'wrap' }, ITEMS.map(i => opt(`${i.title}, ${i.price}`, flow.item === i.id, () => change(() => { flow.item = i.id }), img(i.pic, 30)))), h('small', {}, 'The price is filled in when the message goes out, so it is never an old one.'))
function panel() {
  const p = $('#panel'), veil = $('.veil'), on = Boolean(open) && Boolean(flow); p.classList.toggle('shut', !on); veil.classList.toggle('on', on && small()); p.inert = !on; if (app.classList.contains('open') !== on) { app.classList.toggle('open', on); if (auto && flow) fit() } for (const el of ['#map', '.top', '.talk']) $(el).inert = small() && on
  if (!flow) return p.replaceChildren()
  const way = flow.steps.flatMap(s => s.ways ?? []).find(w => w.id === open), step = open === 'start' ? flow.start : way?.steps[0] ?? find(flow, open), kind = ['start', 'guard', 'add', 'try'].includes(open) ? open : step?.kind
  const head = (name, line) => h('div', { class: 'row' }, h('div', {}, h('h2', { tabindex: '-1' }, name), line && h('small', {}, line)), open && h('button', { class: 'round', onclick: shut, 'aria-label': 'Close' }, icon('x')))
  const away = (words, id) => quiet([icon('bin'), words], () => { keep(); remove(flow, id); open = null; draw(); panel(); toast('Taken away', undo) }, 'stop')
  const s = flow.start
  if (kind === 'start') return fillWith(p, head('Somebody comments'), wrongs('start'),
    h('section', {}, h('h3', {}, 'Under which post'), ...POSTS.map(x => postButton(x, () => change(() => setPost(x)), s.post === x.id)), h('div', { class: 'wrap' }, opt('My next post', s.posts === 'next', () => change(() => { s.posts = 'next'; s.post = null })), opt('All posts', s.posts === 'all', () => change(() => { s.posts = 'all'; s.post = null }))), (s.posts === 'all' || s.posts === 'next') && h('small', {}, s.posts === 'all' ? 'A post with its own flow keeps its own.' : 'It waits. The first post you put up after turning this on takes it.')),
    h('section', {}, h('h3', {}, 'Which comments'), h('div', { class: 'wrap' }, opt('Asks for price or link', s.match === 'meaning', () => change(() => { s.match = 'meaning' })), opt('Only these words', s.match === 'words', () => change(() => { s.match = 'words' })), opt('Every comment', s.match === 'every', () => change(() => { s.match = 'every' }))),
      s.match === 'words' && h('input', { class: 'box', 'aria-label': 'The words, with a comma between them', placeholder: 'cake, menu, kitna', value: s.words.join(', '), onchange: e => change(() => { s.words = [...new Set(e.target.value.toLowerCase().split(',').map(w => w.trim()).filter(Boolean))] }) }),
      h('small', {}, s.match === 'meaning' ? 'Mark-3 understands "kitne ka hai" and "link please" too. When it is not sure, the comment comes to you.' : s.match === 'every' ? 'Also "so pretty" gets a message. Good for a give-away list, too much for a normal post.' : 'Whole words, in any language. Large or small letters do not matter.')),
    itemPicker(), h('section', {}, h('h3', {}, 'Where'), h('div', { class: 'wrap' }, [['instagram', 'Instagram'], ['facebook', 'Facebook']].map(([k, n]) => opt(n, s.where.includes(k), () => change(() => { s.where = s.where.includes(k) ? s.where.filter(x => x !== k) : [...s.where, k] }), icon(k))))),
    h('section', {}, h('h3', {}, 'Until'), h('div', { class: 'wrap' }, opt('No end', !s.until, () => change(() => { s.until = null })), ...['2027-01-10', '2027-01-14', '2027-01-31'].map(d => opt(day(d), s.until === d, () => change(() => { s.until = d }))))), live && quiet('Turn this off', off, 'stop'))
  if (kind === 'guard') return fillWith(p, head('Safety first', 'This step is always there'), h('p', {}, 'Before anything goes out, every comment and every answer is read for danger. These come straight to you, and nothing is sent by itself:'), h('div', { class: 'wrap' }, ['Somebody is ill', 'Allergy, nuts, "is it safe"', 'Complaint', 'Money back, cancel', 'Wants a person'].map(x => h('span', { class: 'chip wait' }, x))), hint('After you answer in a talk yourself, this flow is quiet there for 24 hours.', '', 'user'))
  if (kind === 'message') return fillWith(p, head('Private message', 'Goes out by itself, once for each person'), ...editor(open, 'Your words', step.text, v => { step.text = v }), itemPicker(), hint('Only one message may go out before the buyer answers. That is a rule of Instagram and Facebook. So the link is already in this one.', '', 'lock'))
  if (kind === 'public') return fillWith(p, head('Line under the post', 'Everybody can read it. Goes out after the private message has arrived'), wrongs(open), h('section', {}, h('h3', {}, 'Used in turn'), ...step.lines.map((l, i) => h('input', { class: 'box', 'aria-label': `Line ${i + 1}`, value: l, onchange: e => change(() => { const v = e.target.value.trim(); v ? step.lines[i] = v : step.lines.splice(i, 1) }) })), step.lines.length < LIMITS.lines && quiet([icon('plus'), 'One more line'], () => change(() => step.lines.push('You have a message from us.')), 'blue')), h('small', {}, 'Different lines look less like a machine, and no price stands in public.'), away('Take this step away', open))
  if (kind === 'sort') return fillWith(p, head('The buyer answers', 'Now 24 hours are open'), h('p', {}, 'Mark-3 reads the answer and takes one of these ways. It already knows which post and which item the talk is about.'), h('div', { class: 'wrap' }, step.ways.map(w => opt(words(w.id, w.steps[0].kind, w.steps[0], w)[0], false, () => choose(w.id)))), hint('When Mark-3 is not sure, it always takes "Anything else".', '', 'ok'))
  if (kind === 'saved') return fillWith(p, head('One question, your answer', 'Goes out by itself'), h('section', {}, h('label', { for: 'about' }, h('h3', {}, 'They ask about')), h('input', { class: 'box', id: 'about', value: way.about, placeholder: 'eggless', oninput: e => { way.about = e.target.value; draw(); $('.wrongs')?.refresh() } })), ...editor(open, 'Your answer', step.text, v => { step.text = v }), away('Take this way away', open))
  if (kind === 'nudge') return fillWith(p, head('One reminder', 'Only if they wrote to you and did not order'), h('section', {}, h('h3', {}, 'After'), h('div', { class: 'wrap' }, [1, 4, 8, 20].map(n => opt(`${n} ${n === 1 ? 'hour' : 'hours'}`, way.hours === n, () => change(() => { way.hours = n }))))), ...editor(open, 'Your words', step.text, v => { step.text = v }), hint('Never between 9 PM and 8 AM. Never a second time.', '', 'clock'), away('Take the reminder away', open))
  if (kind === 'mimi') return fillWith(p, head('Mimi writes, you send'), h('p', {}, 'Mark-3 reads the answer, takes price, sizes and free days from your shop, and writes a reply about this item. It waits in your inbox.'), hint('This step never sends by itself. Words that a computer wrote always need your tap.', 'warn', 'lock'), h('p', {}, 'Does one question come again and again? Give it your own fixed answer.'), canAdd(flow).includes('answer') ? quiet([icon('plus'), 'A fixed answer'], () => { keep(); show(addAnswer(flow)) }, 'blue') : null)
  if (kind === 'add') return fillWith(p, head('Add a step', 'Only what may stand here'), ...canAdd(flow).map(k => ({
    public: () => quiet([icon('chat'), 'Line under the post'], () => { keep(); show(addPublic(flow)) }, 'blue'), answer: () => quiet([icon('send'), 'My answer to one question'], () => { keep(); show(addAnswer(flow)) }, 'blue'), quiet: () => quiet([icon('clock'), 'One reminder'], () => { keep(); show(addQuiet(flow)) }, 'blue') })[k]()), hint('The cards place themselves. There are no lines to pull, so nothing can hang loose.', '', 'ok'))
  if (kind === 'try') return tryPanel(p, head)
  p.replaceChildren()
}

// ───────── try it ─────────
function tryPanel(p, head) {
  test ??= { talk: [] }; const where = post() ?? { title: 'Your next post', pic: item()?.pic ?? 'cake' }, first = !test.talk.length || test.closed
  const field = h('input', { class: 'box', id: 'trial', 'aria-label': first ? 'A comment under the post' : 'What Riya answers', placeholder: first ? 'kitne ka hai?' : 'eggless milega?', autocomplete: 'off' })
  const run = text => { if (!text.trim()) return
    if (first) { const r = tryComment(flow, text, SHOP); test = { comment: text, talk: r.says ? [['out', r.says]] : [], line: r.line, why: r.why, closed: !r.says }; lit = r.path }
    else { const r = tryAnswer(flow, text, SHOP); test.talk.push(['in', text], ...(r.says ? [['out', r.says]] : [['mid', r.why]])); test.why = null; lit = ['start', 'guard', ...flow.steps.filter(s => ['message', 'public'].includes(s.kind)).map(s => s.id), ...r.path] }
    draw(); panel(); $('#trial')?.focus({ preventScroll: true }); $('#trial')?.scrollIntoView({ block: 'nearest' }) }
  const chips = first ? ['kitne ka hai?', 'So beautiful!', 'price? the last one made my son sick'] : ['eggless milega?', 'Can I come at 5?', 'Does it have nuts?']
  fillWith(p, head('Try it', 'Nothing is sent'), h('div', { class: 'row' }, h('span', { class: 'shot', style: 'flex:none;width:64px;height:64px' }, img(where.pic, 50)), h('div', { style: 'flex:1' }, h('b', {}, where.title), h('br'), h('small', {}, test.comment ? `Riya: ${test.comment}` : 'No comment yet'), test.line && h('small', { style: 'display:block' }, `You: @riya ${test.line}`))),
    ...test.talk.map(([side, text]) => h('div', { class: `say ${side}` }, text)), test.why && h('div', { class: 'say mid', role: 'status' }, test.why),
    h('form', { onsubmit: e => { e.preventDefault(); run(field.value) }, style: 'display:grid;gap:8px' }, h('label', { for: 'trial' }, h('b', {}, first ? 'Write a comment' : 'Riya answers')), field, h('div', { class: 'wrap' }, chips.map(c => h('button', { type: 'button', class: 'opt', onclick: () => run(c) }, c))), go(first ? 'Comment' : 'Answer', undefined, 'wide')), test.comment && quiet('Start again', () => { test = null; lit = []; draw(); panel() }))
}

// ───────── Mimi: one sentence ─────────
function tellMimi(a) { said = a; talk() }
function talk() {
  $('.answer')?.remove(); if (!said) return
  const a = said; $('.talk').prepend(h('div', { class: 'answer', role: 'status' }, h('div', { class: 'row' }, h('b', {}, a.text), h('button', { class: 'round', 'aria-label': 'Close', onclick: () => { said = null; talk(); $('#say').focus() } }, icon('x'))), a.did?.length ? h('ul', {}, a.did.map(d => h('li', {}, icon('ok'), h('span', {}, d)))) : null, a.choices ? h('div', { class: 'wrap' }, a.choices) : null, a.undo ? h('div', { class: 'wrap' }, quiet([icon('undo'), 'Undo'], undo), quiet([icon('play'), 'Try it'], () => { said = null; talk(); choose('try') }, 'blue')) : null))
}
function send(text) {
  const r = listen(text, flow, SHOP), old = flow && new Set(all(flow.steps).map(s => s.id))
  if (r.no) return tellMimi({ text: r.no })
  if (r.off) return live ? off() : tellMimi({ text: 'It is not on yet, so nothing goes out.' })
  if (r.on) return tellMimi({ text: 'Please read the words first. Only your tap turns it on.', choices: [go('Read and turn on', turnOn)] })
  if (r.unsure) return tellMimi({ text: flow ? 'I did not understand, so I changed nothing. You can say:' : 'I did not understand that as an automatic reply. You can say:', choices: (flow ? SAY.slice(2, 4) : SAY.slice(0, 2)).map(s => h('button', { class: 'opt', onclick: () => send(s) }, s)) })
  const made = !flow; keep(); flow = r.flow; test = null; lit = []; open = null; fresh = made ? ['start', ...all(flow.steps).map(s => s.id)] : [...flow.steps, ...flow.steps.flatMap(s => s.ways ?? [])].filter(s => !old.has(s.id)).map(s => s.id)
  const next = () => tellMimi({ text: made ? 'I drew it. It is not on yet.' : 'Changed. Please look.', did: r.did, undo: true })
  if (r.ask) tellMimi({ text: r.ask.say, did: r.did, choices: r.ask.what === 'post' ? [...POSTS.map(p => postButton(p, () => { const had = flow.item; setPost(p); flow.item = had ?? p.item; r.did.push(`On "${p.title}"`); draw(); panel(); next() })), h('button', { class: 'opt', onclick: () => { flow.start.posts = 'next'; r.did.push('On your next post'); draw(); if (flow.item) next(); else askItem() } }, 'My next post')] : itemChoices() }); else next()
  function itemChoices() { return ITEMS.map(i => h('button', { class: 'opt', onclick: () => { flow.item = i.id; r.did.push(`Sends price and link of ${i.title}`); draw(); panel(); next() } }, img(i.pic, 30), i.title)) }
  function askItem() { tellMimi({ text: 'Which item do I send?', did: r.did, choices: itemChoices() }) }
  draw(); panel(); if (!small()) fit()
}
$('.talk form').onsubmit = e => { e.preventDefault(); const box = $('#say'), t = box.value.trim(); if (!t) return; box.value = ''; send(t) }
$('#mic').onclick = () => toast('In the app you can speak here. This try-out only reads.')

// ───────── turning it on ─────────
const dialog = $('dialog')
function turnOn() {
  const bad = problems().filter(p => p.stop), own = [...flow.steps, ...flow.steps.flatMap(s => s.ways ?? [])].map(x => x.when ? { id: x.id, kind: x.steps[0].kind, step: x.steps[0], way: x } : { id: x.id, kind: x.kind, step: x }).filter(x => ['message', 'public', 'saved', 'nudge'].includes(x.kind))
  dialog.replaceChildren(...(bad.length ? [h('h2', { id: 'dt' }, 'Not ready yet'), ...bad.map(b => h('button', { class: 'hint bad', style: 'text-align:left', onclick: () => { dialog.close(); choose(b.step) } }, icon('warning'), h('span', {}, b.say))), h('div', { class: 'acts' }, quiet('Close', () => dialog.close()))]
    : [h('h2', { id: 'dt' }, 'These words go out by themselves'), h('small', {}, `${title()}. ${MATCH(flow.start)}. ${flow.start.where.map(w => w[0].toUpperCase() + w.slice(1)).join(' and ')}. ${flow.start.until ? `Until ${day(flow.start.until)}` : 'No end'}.`), ...own.flatMap(x => [h('b', {}, words(x.id, x.kind, x.step, x.way)[0]), h('div', { class: 'say out', style: 'justify-self:stretch;max-width:none' }, x.kind === 'public' ? x.step.lines.join('\n') : filled(x.step.text))]), hint('Everything else Mimi writes waits for your tap.', 'warn', 'lock'),
      h('div', { class: 'acts' }, quiet('Not yet', () => dialog.close()), go('These words are right', () => { live = structuredClone(flow); said = null; talk(); dialog.close(); draw(); panel(); toast(flow.start.posts === 'next' ? 'On. It waits for your next post' : 'On. Mimi tells you when the first one went out') }, 'green'))]))
  dialog.showModal()
}
function off() { live = null; said = null; talk(); draw(); panel(); toast('Off. Nothing more goes out, also what was waiting') }

let toastTime
function toast(text, back) { const t = $('.toast'); clearTimeout(toastTime); $('span', t).textContent = text; $('button', t).hidden = !back; $('button', t).onclick = () => { t.hidden = true; back() }; t.hidden = false; toastTime = setTimeout(() => t.hidden = true, back ? 10000 : 4000) }

// ───────── frame, zoom, moving the map with the hand ─────────
const size = () => { const was = small(); app.classList.toggle('small', app.clientWidth < 860); if (was !== small() || !size.ran) { size.ran = true; draw(); panel(); if (flow && (!small() || view === 'map')) fit() } }
size(); new ResizeObserver(size).observe(app)
for (const b of $('#frame').children) b.onclick = () => { document.body.classList.toggle('framed', b.dataset.frame === 'phone'); for (const x of $('#frame').children) x.setAttribute('aria-pressed', String(x === b)) }
for (const b of $('#views').children) b.onclick = () => { view = b.dataset.view; draw(); if (view === 'map') fit() }
$('#undo').onclick = undo; $('#try').onclick = () => { said = null; talk(); choose('try') }; $('#turn').onclick = turnOn; $('.veil').onclick = shut
$('#less').onclick = () => { auto = false; scale = Math.max(.35, scale - .15); draw() }; $('#more').onclick = () => { auto = false; scale = Math.min(1.3, scale + .15); draw() }; $('#fit').onclick = fit
$('#back').onclick = () => { if (flow) { keep(); flow = null; live = null; open = null; said = null; talk(); draw(); panel() } }
const map = $('#map'); let hand
map.onpointerdown = e => { if (e.pointerType === 'mouse' && !e.button && map.className === 'map' && !e.target.closest('button')) { hand = [e.clientX + map.scrollLeft, e.clientY + map.scrollTop]; map.setPointerCapture(e.pointerId); map.classList.add('drag') } }
map.onpointermove = e => { if (hand) map.scrollTo(hand[0] - e.clientX, hand[1] - e.clientY) }; map.onpointerup = map.onpointercancel = () => { hand = null; map.classList.remove('drag') }
map.addEventListener('wheel', e => { if (!e.ctrlKey || map.className !== 'map') return; e.preventDefault(); scale = Math.max(.35, Math.min(1.3, scale * (e.deltaY < 0 ? 1.08 : .92))); draw() }, { passive: false })
addEventListener('keydown', e => { if (e.key === 'Escape' && !dialog.open && open) shut() })

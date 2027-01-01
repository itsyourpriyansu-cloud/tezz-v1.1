// What opens when a step of an automatic reply is tapped. Each one changes one thing. On a laptop it stands beside the map.
import { openSheet } from '../shared/app.js'
import { html, icon } from '../shared/html.js'
import { post } from '../shared/net.js'
import { choose, field, note, send, sign } from '../shared/pieces.js'
import { onDay, today } from '../shared/words.js'
import { rowOf, told } from '../buyer/rows.js'
import { change } from './flow.js'
import { filled, WHICH } from './flow-map.js'
import { api } from './shop.js'

const REMIND = 'Hi {name}, do you still want {item}? You can choose your day here: {link}', LINE = 'I sent you the details in a message.'
const TINT = ['needs', 'tap', 'buyer'], BLANKS = ['name', 'item', 'price', 'link']
const wrong = (c, id) => c.data.faults.filter(f => f.step === id).map(f => note(f.stop ? 'stop' : 'needs', f.say))
const under = words => html`<p class="small soft under-title">${words}</p>`
const bubble = text => html`<p class="said mine whole">${text || '...'}</p>`
const away = words => html`<button type="button" class="plain red-words middle" data-do="drop">${words}</button>`
/** A post as a row: a button, or one of several to choose from. */
const inside = (p, i) => html`<i class="${TINT[i % 3]}">${icon('image')}</i><span class="grow"><b>${p.title}</b>${p.at && html`<small>${p.place === 'facebook' ? 'Facebook' : 'Instagram'}, ${onDay(p.at)}</small>`}</span>`
export const postRow = (p, i) => html`<button type="button" class="post" data-do="post" data-id="${p.id}" data-place="${p.place}">${inside(p, i)}</button>`

/** A text with blanks that are filled in when it goes out, and how it will look. */
const words = (c, value, label, end) => html`${field('text', label, { value, long: true, most: 1200, more: html`data-input="typed"` })}
  <div class="wrap">${BLANKS.map(k => html`<button type="button" class="quiet small" data-do="blank" data-name="${k}">${icon('plus')}${k}</button>`)}</div>
  <div class="stack close"><h3>${c.data.facts.name} reads</h3>${bubble([filled(c.ui.text ?? value, c.data.facts), end].filter(Boolean).join('\n'))}</div>`
const typing = {
  typed: c => { c.ui.text = c.el.value; c.draw() },
  blank(c) {
    const box = c.form.elements.text
    box.setRangeText(`{${c.set.name}}`, box.selectionStart, box.selectionEnd, 'end')
    c.ui.text = box.value
    box.focus()
  },
}
const sheet = (title, view, taps = {}, ui = {}) => openSheet({ title, side: true, ui, view, do: { ...typing, ...taps } })
const keep = (c, edit, done = 'Changed') => change(c, edit, done).then(() => c.closeSheet())

// ── the first step: under which post, which comments, which item, until when. Each tap is kept at once ──
const pick = (name, value, label, now, redraw) => html`<label class="chip" data-key="${name}-${value}"><input type="radio" name="${name}" value="${value}" ${value === now ? html`checked` : ''} data-redraw data-change="${redraw}">${label}</label>`
const START = c => {
  const { flow: f, posts, items, name } = c.data, spot = f.posts === 'chosen' ? f.post : f.posts, here = posts.filter(p => p.place === (f.place ?? 'instagram'))
  const shown = here.slice(0, c.ui.posts ? 40 : 3), chosen = f.posts === 'chosen' && !shown.some(p => p.id === f.post) ? [here.find(p => p.id === f.post) ?? { id: f.post, title: name }] : []
  const item = items.find(i => i.id === f.item), some = item && !c.ui.items ? [item] : items, day = c.ui.day ?? (f.until ? 'day' : 'none')
  return html`<form class="stack">${wrong(c, 'start')}
    ${(c.data.places.length > 1 || f.place === 'facebook') && choose('place', 'On which page?', [['instagram', 'Instagram'], ['facebook', 'Facebook']], f.place ?? 'instagram', { redraw: 'place' })}
    <fieldset><legend>Under which post</legend><div class="stack close">${[...chosen, ...shown].map((p, i) => html`<label class="post" data-key="spot-${p.id}"><input type="radio" name="spot" value="${p.id}" ${p.id === spot ? html`checked` : ''} data-redraw data-change="spot">${inside(p, i)}</label>`)}</div>
      <div class="wrap">${pick('spot', 'next', 'My next post', spot, 'spot')}${pick('spot', 'all', 'All posts', spot, 'spot')}${here.length > shown.length && html`<button type="button" class="chip" data-do="posts">Older posts</button>`}</div></fieldset>
    ${f.posts === 'next' && html`<p class="small soft">It waits for the first post you make after you turned it on.</p>`}
    <fieldset><legend>Which comments</legend><div class="wrap">${['meaning', 'words', 'every'].map(k => pick('match', k, WHICH[k], f.match, 'match'))}</div></fieldset>
    ${f.match === 'words' ? field('words', 'The words, with a comma between them', { value: f.words.join(', '), most: 400, more: html`data-change="words" autocapitalize="off"` })
      : html`<p class="small soft">${f.match === 'every' ? 'Also "so pretty" gets a message. That is too much for most posts.' : `${c.data.helper.name} understands "kitne ka hai" too. When it is not sure, the comment comes to you.`}</p>`}
    <fieldset><legend>Which item</legend><div class="wrap">${some.map(i => pick('item', i.id, i.title, f.item, 'item'))}${item && !c.ui.items && items.length > 1 && html`<button type="button" class="chip" data-do="items">Another one</button>`}</div></fieldset>
    <fieldset><legend>Until</legend><div class="wrap">${pick('day', 'none', 'No end', day, 'day')}${pick('day', 'day', 'A day', day, 'day')}</div></fieldset>
    ${day === 'day' && field('until', 'The last day', { type: 'date', value: f.until ?? '', more: html`data-change="until" min="${today()}"` })}</form>`
}
const start = {
  posts: c => { c.ui.posts = true }, items: c => { c.ui.items = true },
  place: c => change(c, f => Object.assign(f, { place: c.el.value, ...(f.posts === 'chosen' ? { posts: null, post: null } : {}) })),       // the other page has other posts
  spot: c => change(c, f => Object.assign(f, ['next', 'all'].includes(c.el.value) ? { posts: c.el.value, post: null } : { posts: 'chosen', post: c.el.value })),
  match: c => change(c, f => { f.match = c.el.value }), item: c => { c.ui.items = false; return change(c, f => { f.item = c.el.value }) }, until: c => change(c, f => { f.until = c.el.value || null }),
  day(c) { c.ui.day = c.el.value; return c.ui.day === 'none' && c.data.flow.until ? change(c, f => { f.until = null }) : undefined },
  words: c => change(c, f => { f.words = [...new Set(c.el.value.toLowerCase().split(',').map(w => w.trim().slice(0, 40)).filter(Boolean))].slice(0, 20) }),
}

/** `i`: which way, or none for a new one. */
const ask = i => [c => {
  const w = c.data.flow.ways[i] ?? { about: '', text: '' }
  return html`<form class="stack" data-do="keep">${under('Goes out by itself, when they ask exactly this')}${i !== undefined && wrong(c, `way-${i}`)}
    ${field('about', 'They ask about', { value: w.about, most: 60, hint: 'One or two words, such as delivery', more: html`autocapitalize="off"` })}${words(c, w.text, 'Your answer')}${send('Keep this answer')}${i !== undefined && away('Take this away')}</form>`
}, { keep: c => keep(c, f => { f.ways[i ?? f.ways.length] = { when: 'ask', about: c.values.about, text: c.values.text } }), drop: c => keep(c, f => { f.ways.splice(i, 1) }, 'Taken away') }]
const quiet = i => [c => {
  const w = c.data.flow.ways[i] ?? { hours: 4, text: REMIND }, hours = c.ui.hours ?? w.hours
  return html`<form class="stack" data-do="keep">${under('Goes out once, if they wrote and did not order. Never between 9 PM and 8 AM.')}${i !== undefined && wrong(c, `way-${i}`)}
    ${choose('hours', 'After how long', [...new Set([1, 4, 8, 20, w.hours])].sort((a, b) => a - b).map(n => [n, n === 1 ? '1 hour' : `${n} hours`]), hours, { redraw: 'hours' })}${words(c, w.text, 'Your words')}${send('Keep this reminder')}${i !== undefined && away('Take this away')}</form>`
}, { hours: c => { c.ui.hours = Number(c.el.value) }, keep: c => keep(c, f => { f.ways[i ?? f.ways.length] = { when: 'quiet', hours: Number(c.values.hours), text: c.values.text } }),
  drop: c => keep(c, f => { f.ways.splice(i, 1) }, 'Taken away') }]

const says = (title, ...lines) => c => html`<div class="stack">${under(title)}${lines.map(l => html`<p>${typeof l === 'function' ? l(c.data) : l}</p>`)}</div>`
const STEPS = {
  guard: ['Safety first', says('Nobody can turn this step off', 'Every comment and every answer is read for danger first. These come straight to you, and nothing goes out by itself:',
    'Somebody is ill or in danger. Allergies and "is it safe". A complaint. Money back. Somebody who wants to talk to a person.')],
  message: ['Private message', c => html`<form class="stack" data-do="keep">${under('Goes out by itself, once for each person')}${wrong(c, 'message')}
    ${words(c, c.data.flow.message, 'Your words', c.data.autoLine)}${told('tap', 'lock-simple-fill', '', 'Only one message may go out before the buyer answers. So the link is already in it.')}${send('Keep these words')}</form>`, { keep: c => keep(c, f => { f.message = c.values.text }) }],
  lines: ['Line under the post', c => html`<form class="stack" data-do="keep">${under('Goes out by itself, after the message has arrived. Everybody can read it.')}${wrong(c, 'lines')}
    ${field('text', 'Your lines', { value: (c.data.flow.lines.length ? c.data.flow.lines : [LINE]).join('\n'), long: true, most: 1100,
      hint: 'Up to five, each on its own line. They are used in turn.' })}${send('Keep these lines')}${c.data.flow.lines.length > 0 && away('No line under the post')}</form>`,
  { keep: c => keep(c, f => { f.lines = c.values.text.split('\n').map(l => l.trim()).filter(Boolean).slice(0, 5) }), drop: c => keep(c, f => { f.lines = [] }, 'Taken away') }],
  answers: ['The buyer answers', says('You can write to each other for 24 hours', d => `${d.helper.name} looks what they want and takes one of your answers.`, 'When it is not sure, the message always comes to you.')],
  else: ['Anything else', says('Goes out when you tap Send', d => d.ready ? `The message waits in your inbox. Often ${d.helper.name} has written an answer there, and you read it first.` : 'The message waits in your inbox.',
    'Words that a computer wrote never go out by themselves.', 'Does one question come again and again? Add your own answer for it.')],
}
export function openStep(c, id) {
  const i = Number(id.split('-')[1]), way = c.data.flow.ways[i]
  if (id === 'start') return sheet('Somebody comments', START, start)
  if (way) return sheet(...way.when === 'ask' ? ['One question, your answer', ...ask(i)] : ['One reminder', ...quiet(i)])
  return sheet(...STEPS[id])
}
export function openAdd(c) {
  const f = c.data.flow, room = f.ways.length < 3
  sheet('Add a step', () => html`<div class="stack">${under('Only what may stand here')}<section class="card list">
    ${room && rowOf(sign('tap', 'paper-plane-tilt-fill'), 'My answer to one question', 'Goes out by itself', { tap: 'ask' })}
    ${room && !f.ways.some(w => w.when === 'quiet') && rowOf(sign('tap', 'clock-fill'), 'One reminder', 'If they wrote and did not order', { tap: 'quiet' })}
    ${!f.lines.length && rowOf(sign('tap', 'chat-text-fill'), 'A line under the post', 'After the message has arrived', { tap: 'lines' })}</section>
    ${told('money', 'check-circle-fill', '', 'The cards place themselves. Nothing can hang loose.')}</div>`,
  { lines: () => sheet(...STEPS.lines), ask: () => sheet('One question, your answer', ...ask()), quiet: () => sheet('One reminder', ...quiet()) })
}

// ── trying it. Nothing is sent ──
const WAITS = d => told('needs', 'hand-palm-fill', 'Waits for you', d.ready ? `${d.helper.name} writes an answer about this item. It goes out when you tap Send.` : 'It comes to your inbox, and you answer it.')
const ENDS = { danger: d => told('needs', 'hand-palm-fill', '', 'This may be a complaint or danger. It goes straight to you, and nothing is sent.'), yours: WAITS,
  none: () => told('tap', 'info-fill', '', 'Nothing happens. Nobody waits for an answer here.') }
export function openTry(c) {
  sheet('Try it', ({ data: d, ui }) => {
    const [comment, ...rest] = ui.said, last = ui.said.at(-1), over = last && (last.goes === 'danger' || comment.goes !== 'send')
    return html`<form class="stack" data-do="try">${under('Nothing is sent')}<div class="stack" role="log">
      ${comment && html`<div class="stack close small"><b>${d.name}</b><p class="soft">${d.facts.name}: ${comment.text}</p>${comment.goes === 'send' && d.flow.lines[0] && html`<p class="soft">You: ${d.flow.lines[0]}</p>`}</div>`}
      ${comment && (comment.goes === 'send' ? bubble(`${filled(d.flow.message, d.facts)}\n${d.autoLine}`) : ENDS[comment.goes](d))}
      ${rest.map(x => html`<p class="said">${x.text}</p>${x.goes === 'answer' ? bubble(x.back) : ENDS[x.goes](d)}`)}</div>
      ${over ? html`<button type="button" class="quiet" data-do="again">Start again</button>`
        : html`${field('text', comment ? 'Write like a buyer' : 'Write a comment like a buyer', { most: 300, more: html`placeholder="${comment ? 'Can it come on Friday?' : 'kitne ka hai?'}"` })}${send(comment ? 'Answer' : 'See what happens')}`}</form>`
  }, {
    async try(c) {
      const { text } = c.values, box = c.form.elements.text, answer = c.ui.said.length > 0
      if (!text) return box.focus()
      const r = await post(`${api(c)}/flows/try`, { flow: c.data.flow, text, answer })
      c.ui.said.push({ text, goes: r.goes, back: r.text })
      box.value = ''
    },
    again: c => { c.ui.said = [] },
  }, { said: [] })
}

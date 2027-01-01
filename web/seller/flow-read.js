// Every word that would go out by itself, once more, with a comment to try. Only after reading this the owner turns it on.
import { go, tell } from '../shared/app.js'
import { html, icon } from '../shared/html.js'
import { get, post } from '../shared/net.js'
import { field, main, sign } from '../shared/pieces.js'
import { day } from '../shared/words.js'
import { rowOf, titled, told, way } from '../buyer/rows.js'
import { filled } from './flow-map.js'
import { pet } from './pet.js'
import { api, shopOf } from './shop.js'

const at = c => `${api(c)}/flows/${c.params.id}`
/** The name of a step, for a fault that belongs to it. */
const STEP = (f, id) => ({ start: 'Somebody comments', message: 'Private message', lines: 'Line under the post' })[id]
  ?? (f.ways[id?.split('-')[1]]?.when === 'quiet' ? 'The reminder' : 'One of your answers')
const GOES = { send: 'Yes, this would get the answer.',
  danger: 'No. This may be danger. It rings at once, and it comes to you.', yours: 'No. This one comes to you.', none: 'No. Nobody waits for an answer here.' }
const WHICH = { every: 'Every comment', meaning: 'Asks for the price or the link' }

function read(d, ui) {
  const f = d.flow, bubble = text => html`<div class="bubble">${filled(text, d.facts)}</div>`, part = (name, ...kids) => html`<section class="stack close"><h3>${name}</h3>${kids}</section>`
  return html`<p class="soft">${d.name}. ${WHICH[f.match] ?? `Comments with ${f.words.map(w => `"${w}"`).join(' or ')}`}. ${f.place === 'facebook' ? 'Facebook' : 'Instagram'}. ${f.until ? `Until ${day(f.until)}` : 'No end'}.</p>
    <section class="card">${part(`${d.facts.name} will get`, bubble(f.message))}<p class="small soft">${d.autoLine}</p>
      ${f.lines.length > 0 && part(f.lines.length > 1 ? 'Line under the post, in turn' : 'Line under the post', f.lines.map(bubble))}
      ${f.ways.map(w => part(w.when === 'ask' ? `Asks about ${w.about}` : `Quiet for ${w.hours} ${w.hours === 1 ? 'hour' : 'hours'}`, bubble(w.text)))}</section>
    <form class="card" data-do="tryIt">${field('text', 'Try a comment', { value: ui.tried?.text, most: 300, more: html`placeholder="kitne ka hai"` })}
      ${ui.tried && (ui.tried.goes === 'send' ? html`<p class="small soft" role="status">${GOES.send}</p>` : html`<div role="status">${told(ui.tried.goes === 'danger' ? 'stop' : 'needs', 'hand-palm-fill', '', GOES[ui.tried.goes])}</div>`)}
      <button class="quiet">See what happens</button></form>`
}
const broken = (c, bad) => bad.map((x, i) => html`<a class="fact told stop" data-key="f${i}" href="/${c.params.shop}/flows/${c.params.id}?step=${x.step}">${icon('warning-circle-fill')}<p class="grow"><b>${STEP(c.data.flow, x.step)}</b><span>${x.say}</span></p>${icon('caret-right')}</a>`)
const on = c => html`<div class="page has-foot">${way('Automatic replies', `/${c.params.shop}/flows`, { from: 'Automatic replies' })}${titled('It is on')}<div class="two"><div class="stack">
    <section class="card nothing">${pet(c.data.pet, 'celebrating')}
      <div><h2>${c.data.pet.name} answers under "${c.data.name}"</h2><p class="small soft">You can stop it at any time, at once.</p></div></section></div>
  <div class="stack"><section class="card list">${rowOf(sign('tap', 'chat-text-fill'), 'See who got it', 'In your inbox', { to: `/${c.params.shop}/inbox` })}${rowOf(sign('needs', 'hand-palm-fill'), 'Stop it', 'At any time, at once', { to: `/${c.params.shop}/flows` })}</section>
    <div class="foot"><a class="go" href="/${c.params.shop}/flows/${c.params.id}"><span><b>See the steps</b></span></a></div></div></div></div>`

export default {
  title: 'Read and turn on',
  async load(c) { const [shop, d] = await Promise.all([shopOf(c), get(at(c))]); return { ...d, owner: shop.role === 'owner', pet: shop.helper } },
  view(c) {
    const d = c.data, { ui } = c, map = `/${c.params.shop}/flows/${c.params.id}`, bad = d.faults.filter(x => x.stop)
    if (ui.on) return on(c)
    return html`<div class="page has-foot">${way('Automatic replies', map, { from: 'The steps' })}${titled(bad.length ? 'Not ready yet' : 'These words go out by themselves', bad.length > 0 && 'Tap one to repair it.')}<div class="two"><div class="stack">${bad.length ? broken(c, bad) : read(d, ui)}</div>
      <div class="stack">${!bad.length && html`${told('tap', 'tag-fill', '', 'The name and the price are filled in fresh each time.')}${told('needs', 'hand-palm-fill', '', 'Everything else waits for your tap. Danger, allergies and complaints always come to you.')}`}
        <div class="foot"><div class="stack">${d.owner ? main('These words are right', { do: 'on', colour: 'green', off: bad.length > 0 }) : main('Ask the owner', { do: 'askOwner', off: bad.length > 0 })}<a class="quiet" href="${map}">Change the words</a></div></div></div></div></div>`
  },
  do: {
    async tryIt(c) { const { text } = c.values; if (text) c.ui.tried = { text, ...await post(`${api(c)}/flows/try`, { flow: c.data.flow, text }) } },
    async on(c) { await post(`${at(c)}/on`, { no: c.data.no }); c.ui.on = true; scrollTo(0, 0) },
    async askOwner(c) { await post(`${at(c)}/ask`); tell('The owner sees it now'); await go(`/${c.params.shop}/flows/${c.params.id}`, { replace: true }) },
  },
}

// Automatic replies: one reply for each post on Instagram or Facebook, and three short texts. Each has its switch.
import { go, openSheet, tell } from '../shared/app.js'
import { html, icon, pic } from '../shared/html.js'
import { get, post, put } from '../shared/net.js'
import { field, send, sign, sure } from '../shared/pieces.js'
import { count, day, rupees } from '../shared/words.js'
import { nothing, rowOf, titled, told, way } from '../buyer/rows.js'
import { api, shopOf } from './shop.js'

const FIXED = {
  story: ['Answer stories', 'When somebody answers or shares your story', 'Thank you for sharing! That makes my day.'],
  welcome: ['Welcome new buyers', 'The first message somebody ever writes to you', 'Hi {name}! Thank you for writing. I read every message myself and answer soon.'],
  away: ['I will answer soon', 'When you are closed, or busy for 10 minutes', 'I am working on orders right now. I answer you today.'],
}
const PLACE = { instagram: 'Instagram', facebook: 'Facebook' }
/** A row that opens, with a switch beside it. A switch goes on only after the words were read. */
const switched = (open, name, words, on, tap, more) => html`<div class="line turn">${open(html`<b>${name}</b><small>${words}</small>`)}
  <label class="hit"><input type="checkbox" class="switch" role="switch" aria-label="${name}" data-change="${tap}" ${more} ${on ? html`checked` : ''}></label></div>`
function flow(c, f) {
  const done = f.sent ? `${count(f.sent, 'message')}, ${count(f.orders, 'order')}${f.orders ? `, ${rupees(f.paise)}` : ''}` : f.on ? 'Waits for the first comment' : 'Nothing goes out'
  return switched(inside => html`<a class="open" href="/${c.params.shop}/flows/${f.id}">${inside}</a>`, f.name, `${PLACE[f.place ?? 'instagram']}. ${done}${f.on && f.until ? `, until ${day(f.until)}` : ''}${f.on && f.changed ? '. Your change waits' : ''}`, f.on, 'flow', html`data-id="${f.id}"`)
}
const fixed = (c, k) => { const [name, when] = FIXED[k]; return switched(inside => html`<button type="button" class="open" data-do="words" data-recipe="${k}">${inside}</button>`, name, when, c.data.fixed.find(x => x.recipe === k)?.on, 'fixed', html`data-recipe="${k}" ${c.data.owner ? '' : html`disabled`}`) }
const WHY = {
  stops: ['is paused', '3 people wrote "stop" within an hour. Look at the words before you turn it on.'],
  item: ['is paused', 'The item is sold out or hidden. Nothing goes out until you have it again, or choose another item.'],
}

export default {
  title: 'Automatic replies',
  async load(c) { const [d, shop] = await Promise.all([get(`${api(c)}/flows`), shopOf(c)]); return { ...d, owner: shop.role === 'owner', helper: shop.helper.name } },
  view(c) {
    const d = c.data, at = `/${c.params.shop}`, here = ['instagram', 'facebook'].filter(p => d[p]), on = [...d.flows, ...d.fixed].some(x => x.on)
    const head = html`${way('Settings', `${at}/settings`, { from: 'Settings' })}${titled('Automatic replies', 'They send only words you approved.')}`
    if (!here.length) return html`<div class="page has-foot">${head}<div class="two"><div class="stack">${nothing(pic('chat'), 'Connect Instagram or Facebook first.', { soft: 'Then your own words can answer comments under your posts.' })}</div>
      <div class="foot"><a class="go" href="${at}/channels"><span><b>Connect</b></span></a></div></div></div>`
    return html`<div class="page">${head}<div class="two"><div class="stack">
        ${!d.robots && told('needs', 'hand-palm-fill', 'Everything is stopped', 'We have paused all automatic replies for a moment. Comments come to you.')}
        ${here.filter(p => !d[p].on).map(p => told('needs', 'warning-circle-fill', `${PLACE[p]} is not connected`, 'Nothing goes out there until you connect it again.'))}
        ${d.flows.filter(f => !f.on && WHY[f.why]).map(f => told('needs', 'warning-circle-fill', `"${f.name}" ${WHY[f.why][0]}`, WHY[f.why][1]))}
        ${d.yours > 0 && html`<section class="card list">${rowOf(sign('needs', 'chat-text-fill'), `${count(d.yours, 'comment')} for you`, 'No reply went out by itself', { to: `${at}/comments` })}</section>`}
        <section class="card list"><h2>Answer comments</h2>${d.flows.map(f => flow(c, f))}${rowOf(sign('tap', 'plus'), 'New automatic reply', d.flows.length ? '' : 'When somebody asks for the price under a post', { to: `${at}/flows/new` })}</section>
        <section class="card list">${Object.keys(FIXED).map(k => fixed(c, k))}</section></div>
      <div class="stack">${on && d.owner && html`<button type="button" class="quiet stop" data-do="stop">Stop everything now</button>`}
        ${told('needs', 'hand-palm-fill', '', 'Safety, complaints and money always come to you.')}
        <section class="card list">${rowOf(sign('buyer', 'instagram-logo-fill'), 'Instagram and WhatsApp', here.map(p => d[p].name).join(', '), { to: `${at}/channels` })}</section></div></div></div>`
  },
  do: {
    flow(c) {
      const { id } = c.set
      if (c.el.checked) { c.el.checked = false; return go(`/${c.params.shop}/flows/${id}/read`) }
      c.el.checked = true
      sure('Turn it off?', 'From now on nothing goes out by itself under this post. Comments come to you.', 'Turn it off', async () => { await post(`${api(c)}/flows/${id}/off`); await c.reload() })
    },
    async fixed(c) {
      const k = c.set.recipe, now = c.data.fixed.find(x => x.recipe === k)
      if (c.el.checked) { c.el.checked = false; return openWords(c, k) }
      await put(`${api(c)}/fixed-replies`, { recipe: k, on: false, text: now.text })
      tell('It is off')
      await c.reload()
    },
    words: c => openWords(c, c.set.recipe),
    stop: c => sure('Stop everything now?', 'Nothing goes out by itself any more. Every comment and message comes to you.', 'Stop everything', async () => {
      const gone = await Promise.allSettled([...c.data.flows.filter(f => f.on).map(f => post(`${api(c)}/flows/${f.id}/off`)), ...c.data.fixed.filter(x => x.on).map(x => put(`${api(c)}/fixed-replies`, { recipe: x.recipe, on: false, text: x.text }))])
      await c.reload()
      tell(gone.some(g => g.status === 'rejected') ? 'Not everything stopped. Please look at the switches.' : 'Everything is stopped')
    }),
  },
}
function openWords(c, k) {
  const [name, when, first] = FIXED[k], now = c.data.fixed.find(x => x.recipe === k), { owner } = c.data
  const save = async (s, on) => {
    await put(`${api(c)}/fixed-replies`, { recipe: k, on, text: s.values.text || first })
    s.closeSheet()
    tell(on ? 'It is on' : 'It is off')
    await c.reload()
  }
  openSheet({ title: name, view: () => html`<form class="stack" data-do="on"><p class="soft">${when}. Never for danger or a complaint.</p>${field('text', 'Your words', { value: now?.text ?? first, long: true, most: 900, hint: '{name} becomes their name.', more: owner ? '' : html`readonly` })}
    ${owner ? send(now?.on ? 'Keep these words' : 'These words are right', { colour: 'green' }) : html`<p>Only the owner can change this.</p>`}${now?.on && owner && html`<button type="button" class="quiet stop" data-do="off">${icon('hand-palm')}Turn it off</button>`}</form>`,
  do: { on: s => save(s, true), off: s => save(s, false) } })
}

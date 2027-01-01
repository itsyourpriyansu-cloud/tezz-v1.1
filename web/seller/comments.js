// Comments on Instagram and Facebook that need a person: a question we were not sure about, a complaint, or a message that did not arrive.
// And the ones that were answered by themselves, with the words the owner approved.
import { openSheet, tell } from '../shared/app.js'
import { html, icon, pic } from '../shared/html.js'
import { get, keyFor, post } from '../shared/net.js'
import { field, letter, note, send, sign } from '../shared/pieces.js'
import { ago } from '../shared/words.js'
import { nothing, rowOf, titled, told, way } from '../buyer/rows.js'
import { CHANNEL } from './channels.js'
import { api } from './shop.js'

const WHY = { TOO_OLD: 'The automatic message waited too long, so it did not go out.', ITEM_GONE: 'The item was sold out, so nothing went out.' }
const one = k => html`<li class="card" data-key="${k.id}"><div class="row">${letter(k.name)}<div class="grow"><b>${k.name}</b><p class="small soft">${CHANNEL[k.channel].name} · ${ago(k.at)}</p></div>
    <button type="button" class="round clear" data-do="done" data-id="${k.id}" aria-label="No answer needed for ${k.name}">${icon('x')}</button></div>
  ${k.post && html`<p class="small soft clip">Under "${k.post.split('\n')[0].slice(0, 60)}"</p>`}<p class="asked">${k.text}</p>
  ${k.danger && note('stop', 'This person may be in danger. Please answer with your own words, in a message and not under the post.')}
  ${k.failed && told('needs', 'warning-circle-fill', '', WHY[k.failed] ?? 'Our message did not reach them. Maybe they take no messages from shops.')}
  ${!k.private && told('tap', 'clock-fill', '', `Older than 7 days. ${CHANNEL[k.channel].name} allows only an answer under the post.`)}
  <div class="${k.private ? 'both' : 'stack'}">${k.private && html`<button type="button" class="quiet blue" data-do="write" data-where="private" data-id="${k.id}" data-name="${k.name}">${icon('paper-plane-tilt-fill')}Message</button>`}
    <button type="button" class="quiet" data-do="write" data-where="public" data-id="${k.id}" data-name="${k.name}">${icon('chat-text-fill')}In public</button></div></li>`
const at = (c, before) => `${api(c)}/comments${before ? `?before=${encodeURIComponent(before)}` : ''}`
const alone = k => rowOf(sign('money', 'check-circle-fill'), `${k.name}: "${k.text.length > 60 ? `${k.text.slice(0, 60)}…` : k.text}"`, `Got your message · ${ago(k.at)}`)

export default {
  title: 'Comments',
  async load(c) {
    const [list, by, flows] = await Promise.all([get(at(c)), get(`${api(c)}/comments/alone`), get(`${api(c)}/flows`).catch(() => undefined)])
    return { list, by, on: flows?.flows.filter(f => f.on).length ?? 0 }
  },
  view(c) {
    const { list, by, on } = c.data, self = c.query.get('show') === 'alone', here = `/${c.params.shop}/comments`
    return html`<div class="page">${way('Inbox', `/${c.params.shop}/inbox`, { from: 'Inbox' })}${titled('Comments')}<div class="two"><div class="stack">
        <nav class="switcher" aria-label="What is shown"><a href="${here}" ${self ? '' : html`aria-current="true"`}>For you, ${by.yours}</a><a href="${here}?show=alone" ${self ? html`aria-current="true"` : ''}>By itself, ${by.alone}</a></nav>
        ${self ? by.list.length ? html`<section class="card list">${by.list.map(alone)}</section><p class="small soft">They got the words you approved, word for word. These are the last 30 days.</p>`
          : nothing(pic('chat'), 'Nothing was answered by itself.', { soft: 'Turn on an automatic reply for a post, and comments there get an answer at once.' })
        : list.length ? html`<ul class="stack">${list.map(one)}</ul>${list.length >= 40 && html`<button type="button" class="quiet" data-do="more">Older ones</button>`}`
          : nothing(pic('chat'), 'No comment is waiting.', { soft: 'New comments under your posts land here.' })}</div>
      <div class="stack"><section class="card list">${rowOf(sign('tap', 'paper-plane-tilt-fill'), 'Automatic replies', on ? `${on} ${on === 1 ? 'is' : 'are'} on` : 'None is on', { to: `/${c.params.shop}/flows` })}
        ${on > 0 && rowOf(sign('tap', 'clock-fill'), 'Goes by itself', 'What waits now, and how to stop it', { to: `/${c.params.shop}/by-itself` })}</section></div></div></div>`
  },
  do: {
    more: async c => { c.data.list.push(...await get(at(c, c.data.list.at(-1).at))) },
    done: async c => { await post(`${api(c)}/comments/${c.set.id}/done`); await c.reload() },
    write(c) {
      const { id, where, name } = c.set, alone = where === 'private'
      openSheet({ title: alone ? `Write to ${name}` : 'Answer under the post', view: () => html`<form class="stack" data-do="go"><p class="soft">${alone ? 'You can send one message. When they answer, the chat is open.' : 'Everybody can read this.'}</p>
        ${field('text', 'Your words', { long: true, most: alone ? 1000 : 300 })}${send('Send')}</form>`,
      do: { go: async c => { await post(`${api(c)}/comments/${id}`, { where, text: c.values.text, key: keyFor(c.ui, c.values.text, where) }); c.closeSheet(); tell('It is on its way'); await c.reload() } } })
    },
  },
}

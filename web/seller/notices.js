// Everything that is new and not done yet.
import { html, icon, pic } from '../shared/html.js'
import { top } from '../shared/pieces.js'
import { ago } from '../shared/words.js'
import { at, look, markDone, noticesNow } from './news.js'

const COLOUR = { needs_you: 'needs', money: 'money', buyer: 'buyer', good: 'tap', trouble: 'stop', danger: 'stop' }
export default {
  title: 'Notices',
  load: () => look(true),
  view: c => html`<div class="page has-foot">${top('Notices', { back: `/${c.params.shop}`, right: html`<a class="round" href="/${c.params.shop}/settings/quiet" aria-label="What we tell you">${icon('sliders-horizontal')}</a>` })}${noticesNow().length ? html`<ul class="stack">${noticesNow().map(n => html`<li class="card" data-key="${n.id}"><div><span class="pill ${COLOUR[n.tone]}">${n.label}</span> <small>${ago(n.at)}</small><h3>${n.title}</h3></div>
      <div class="both"><a class="quiet" href="${at(n)}">${n.button}</a>${n.tone !== 'danger' && html`<button type="button" class="quiet" data-do="done" data-id="${n.id}">${icon('check')}Mark as done</button>`}</div></li>`)}</ul>`
    : html`<div class="empty">${pic('bell')}<h2>Nothing new</h2><p class="soft">New orders, messages and questions come here.</p></div>`}</div>`,
  do: { done: c => markDone(noticesNow().find(n => n.id === c.set.id)) },
}

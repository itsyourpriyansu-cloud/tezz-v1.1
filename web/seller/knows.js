// What the helper knows about this shop, what it is missing, and a place to try it like a buyer. Nothing that is tried here is sent.
import { html } from '../shared/html.js'
import { post } from '../shared/net.js'
import { field, folder, main, note, sign } from '../shared/pieces.js'
import { count } from '../shared/words.js'
import { rowOf, titled, told, way } from '../buyer/rows.js'
import { askSheet } from './question.js'
import { language, YOURS } from './reply.js'
import { api, shopOf } from './shop.js'

const SHOWN = 3
function said({ reply: r }, s) {
  if (r.do === 'ready') return html`<p class="said mine">${r.words}</p><p class="small soft">${r.spoken ? `They seem to write in ${language(r.spoken)}. ` : ''}Nothing was sent.</p>`
  const why = r.do === 'danger' ? 'Somebody may be in danger here. A real message like this rings on your phone, and you answer it yourself.'
    : r.do === 'off' ? 'No reply is prepared, because this is switched off.' : r.do === 'nothing' ? 'Nothing is asked here, so no reply is needed.'
    : r.why === 'no_fact' ? `${s.helper.name} does not know this yet. Add it to your saved answers.` : YOURS[r.why]('This buyer')
  return html`${note(r.do === 'danger' ? 'stop' : 'needs', why)}<p class="small soft">Nothing was sent.</p>`
}
export default {
  title: 'What the helper knows',
  load: c => shopOf(c, true),
  view({ data: s, params, ui }) {
    const at = `/${params.shop}`, open = s.answers.filter(a => !a.answer), have = s.answers.length - open.length, { name } = s.helper
    return html`<div class="page">${way('Settings', `${at}/settings`, { from: 'Settings' })}${titled(`What ${name} knows`)}<div class="two"><div class="stack">
        ${s.repliesStopped ? told('needs', 'hand-palm-fill', `${name} does not write replies now`, 'We stopped it for every shop for a while. Until then you answer by hand. Your chats work as always.')
          : !s.readyReplies && told('needs', 'hand-palm-fill', `${name} does not write replies`, 'You switched it off under "Saved answers".')}
        ${folder({ kind: 'info', picture: 'star', tab: `Only for ${s.name}` }, html`<h2>${have} of ${count(s.answers.length, 'answer')} ${have === 1 ? 'is' : 'are'} there</h2>
          <p class="small">Your items, prices, days and hours it knows by itself. What you change counts for the next reply.</p>`)}
        ${open.length > 0 && html`<section class="card list"><h2>${name} does not know yet</h2>${open.slice(0, SHOWN).map(a => html`<button type="button" class="line" data-do="answer" data-topic="${a.topic}">
          ${sign('tap', 'chat-text-fill')}<span class="grow"><b>${a.question}</b></span></button>`)}</section>${main('Answer the first one', { do: 'answer' })}`}</div>
      <div class="stack">${ui.tried ? html`<section class="card"><h2>Ask it like a buyer</h2><div class="talk"><p class="said">${ui.tried.text}</p>${said(ui.tried, s)}</div><button type="button" class="quiet" data-do="again">Ask something else</button></section>`
        : html`<form class="card" data-do="try"><h2 id="try-it">Ask it like a buyer</h2>${field('text', html`<span class="unseen">What a buyer could ask</span>`, { most: 500, more: html`placeholder="Can I get it by Friday?" autocomplete="off"` })}
          <button class="quiet">See the reply</button><p class="small soft">Nothing is sent.</p></form>`}
        <section class="card list">${rowOf(sign('needs', 'question-fill'), 'Saved answers', have ? `${count(have, 'question')}, answered by you` : 'None yet', { to: `${at}/settings/answers` })}
          ${rowOf(sign('money', 'file-xls'), 'All of it in one Excel file', '', { to: `${at}/excel` })}</section></div></div></div>`
  },
  do: {
    answer: c => askSheet(c, c.data, c.data.answers.find(a => c.set.topic ? a.topic === c.set.topic : !a.answer)),
    async try(c) { const { text } = c.values; c.ui.tried = { text, reply: await post(`${api(c)}/try-reply`, { text }) } },
    again: c => { c.ui.tried = undefined },
  },
}

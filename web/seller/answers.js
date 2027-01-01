// Saved answers: the questions buyers ask, in the words of the seller. The helper uses them first.
import { html, icon, pic } from '../shared/html.js'
import { main, sign } from '../shared/pieces.js'
import { nothing, rowOf, switched, titled, told, way } from '../buyer/rows.js'
import { askSheet, saveShop } from './question.js'
import { shopOf } from './shop.js'

const row = a => html`<button type="button" class="line" data-do="change" data-topic="${a.topic}">${a.answer ? sign('tap', 'chat-text-fill') : sign('needs', 'hand-palm-fill')}
  <span class="grow"><b>${a.question}</b><small class="two-lines">${a.answer ?? 'Always asks you'}</small></span>${icon('caret-right')}</button>`

export default {
  title: 'Saved answers',
  load: c => shopOf(c, true),
  view({ data: s, ui, params }) {
    const have = s.answers.filter(a => a.answer), open = s.answers.filter(a => !a.answer), find = (ui.find ?? '').trim().toLowerCase(), shown = have.filter(a => `${a.question} ${a.answer}`.toLowerCase().includes(find))
    return html`<div class="page ${have.length ? 'has-foot' : ''}">${way('Settings', `/${params.shop}/settings`, { from: 'Settings' })}${titled('Saved answers')}<div class="two"><div class="stack">
        ${have.length ? html`<label class="find"><span class="unseen">Search your answers</span><input class="box" type="search" value="${ui.find ?? ''}" placeholder="Search" data-input="find" autocomplete="off">${icon('magnifying-glass')}</label>
          ${shown.length ? html`<section class="card list">${shown.map(row)}</section>` : nothing(pic('search'), 'Nothing matches that.')}`
        : nothing(pic('chat'), 'No saved answers yet.', { soft: 'Start with the question you hear every day.', button: html`<button type="button" class="quiet" data-do="add">Write the first one</button>` })}
        ${!find && open.length > 0 && html`<section class="card list"><h2>Without an answer</h2>${open.map(row)}</section>`}</div>
      <div class="stack">${told('buyer', 'sparkle-fill', '', `${s.helper.name} uses these words first. You still tap Send.`)}
        <section class="card tight">${switched('readyReplies', 'Prepare replies in a chat', s.readyReplies, html`data-change="ready"`)}</section>
        <section class="card list">${rowOf(sign('money', 'file-xls'), 'You have many?', 'Write them all in one Excel file', { to: `/${params.shop}/excel` })}</section>
        ${have.length > 0 && html`<div class="foot">${main('Add an answer', { do: 'add' })}</div>`}</div></div></div>`
  },
  do: {
    find: c => { c.ui.find = c.el.value },
    ready: c => saveShop(c, c.data, { readyReplies: c.el.checked }, c.el.checked ? 'Replies are prepared' : 'No replies are prepared'),
    add: c => askSheet(c, c.data),
    change: c => askSheet(c, c.data, c.data.answers.find(x => x.topic === c.set.topic)),
  },
}

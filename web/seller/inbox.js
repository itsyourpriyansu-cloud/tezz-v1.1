// All talks. The ones that wait for an answer come first when asked for.
import { html, icon, pic } from '../shared/html.js'
import { get } from '../shared/net.js'
import { pill, top } from '../shared/pieces.js'
import { ago } from '../shared/words.js'
import { api } from './shop.js'

const ask = (c, before) => get(`${api(c)}/chats?${c.query.get('show') === 'waiting' ? 'show=waiting&' : ''}${before ? `before=${encodeURIComponent(before)}` : ''}`)
export default {
  title: 'Inbox',
  load: c => ask(c),
  view(c) {
    const shop = c.params.shop, waiting = c.query.get('show') === 'waiting'
    return html`<div class="page has-foot">${top('Inbox')}<nav class="switcher" aria-label="Which chats"><a href="/${shop}/inbox" ${waiting ? '' : html`aria-current="true"`}>All</a>
      <a href="/${shop}/inbox?show=waiting" ${waiting ? html`aria-current="true"` : ''}>To answer</a></nav>
      ${c.data.length ? html`<ul class="card list">${c.data.map(t => html`<li data-key="${t.id}"><a class="line" href="/${shop}/inbox/${t.id}">
        <span class="face" aria-hidden="true">${t.buyer[0]}</span>
        <span class="grow"><b>${t.buyer}</b><small class="clip">${t.lastWho === 'shop' && html`<span class="ticks ${t.seen ? 'seen' : ''}" role="img" aria-label="${t.seen ? 'Seen' : 'Sent'}">${icon('check')}${t.seen && icon('check')}</span> `}${t.last ?? (t.hasPhoto ? 'A photo' : '')}</small></span>
        <span class="stack close"><small>${ago(t.at)}</small>${t.danger ? pill('stop', 'Ill') : t.unread ? pill('tap', 'New') : t.waitingSince ? pill('needs', 'Answer') : ''}</span></a></li>`)}</ul>${c.data.length >= 30 && html`<button type="button" class="quiet" data-do="more">Older chats</button>`}`
        : html`<div class="empty">${pic('chat')}<h2>${waiting ? 'Everybody has an answer' : 'No messages yet'}</h2>
          <p class="soft">${waiting ? '' : 'Buyers write to you from your shop page or from their order.'}</p></div>`}</div>`
  },
  do: { more: async c => { c.data.push(...await ask(c, c.data.at(-1).at)) } },
}

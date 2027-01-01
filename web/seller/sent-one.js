// One message that went out: what was asked, the words, and who did what.
import { html, icon } from '../shared/html.js'
import { get } from '../shared/net.js'
import { day, dayKey, hour, today } from '../shared/words.js'
import { path, titled, told, way } from '../buyer/rows.js'
import { CHANNEL } from './channels.js'
import { api, shopOf } from './shop.js'

const at = t => dayKey(t) === today() ? hour(t) : `${day(t)}, ${hour(t)}`
export default {
  title: 'One message',
  async load(c) { const [m, shop] = await Promise.all([get(`${api(c)}/went-out/${c.params.id}`), shopOf(c)]); return { ...m, helper: shop.helper.name } },
  view({ data: m, params }) {
    const who = m.mine ? 'You' : m.by ?? 'Somebody in your shop', there = !m.mine && !m.by && m.channel, seen = m.seen ? [['done', `${m.buyer} saw it`, '']] : []
    return html`<div class="page">${way('What went out', `/${params.shop}/sent`, { from: 'What went out' })}${titled(`To ${m.buyer}`)}<div class="two"><div class="stack">
        <div class="talk">${(m.asked || m.askedAt) && html`<div class="said"><p>${m.asked ?? 'A photo'}</p><time>${at(m.askedAt)}</time></div>`}
          <div class="said mine"><p>${m.body ?? 'A photo'}</p><time>${at(m.at)}
            <span class="ticks ${m.seen ? 'seen' : ''}" role="img" aria-label="${m.seen ? 'Seen' : 'Sent'}">${icon('check')}${m.seen && icon('check')}</span></time></div></div></div>
      <div class="stack"><section class="card">${path(m.auto ? [['done', 'You approved the words', ''], ['done', 'It went by itself', at(m.at)], ...seen]
          : [...m.prepared ? [['done', `${m.helper} wrote it`, '']] : [], ['done', m.prepared ? `${who} read it and tapped Send` : there ? `Written in ${CHANNEL[m.channel].app}` : `${who} wrote it and sent it`, at(m.at)], ...seen])}</section>
        ${told('tap', 'info-fill', '', 'A message that is out cannot be taken back. You can send a second one.')}<a class="quiet" href="/${params.shop}/inbox/${m.chat}">Write a correction</a></div></div></div>`
  },
}

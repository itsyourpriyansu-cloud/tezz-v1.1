// Who may use the desk. Somebody new, and a new second code, only on the server itself: no page can do it, so no stolen sign-in can.
import { html } from '../shared/html.js'
import { post } from '../shared/net.js'
import { letter, pill } from '../shared/pieces.js'
import { ago, day } from '../shared/words.js'
import { line, titled, told, way } from '../buyer/rows.js'
import { change, look } from './ask.js'

const person = (u, may) => html`<section class="card" data-key="${u.id}"><div class="row">${letter(u.name)}<b class="grow">${u.name ?? `Number ends in ${u.phoneEnds}`}${u.me && ' (you)'}</b>${pill(u.level === 'act' ? 'tap' : '', u.level === 'act' ? 'May change things' : 'May only look')}</div>
  <dl class="sum">${line('Since', day(u.since))}${line('Signed in now', u.open ? `On ${u.open}, last ${ago(u.last)}` : 'No')}</dl>
  ${may && html`<div class="pair">${u.open > 0 && html`<button type="button" class="quiet" data-do="out" data-id="${u.id}">Sign out</button>`}${!u.me && html`<button type="button" class="quiet stop" data-do="away" data-id="${u.id}">Take it away</button>`}</div>`}</section>`
export default {
  title: 'Only for us', load: () => look('/api/us'),
  view: ({ data: { rows, may } }) => html`<div class="page">${way('You', '/more', { from: 'You' })}${titled('Only for us')}<div class="two"><div class="stack">${rows.map(u => person(u, may))}</div>
    <div class="stack">${told('money', 'shield-check-fill', 'Two locks',
      'Everybody signs in with a code on WhatsApp and with six numbers from a code app. It ends after 12 hours, and it cannot be switched off.')}
    <section class="card"><h2>Somebody new</h2><p>To let somebody in, or to make a new second code after a lost phone, type this on the server:</p>
      <p class="asked number">sudo bash ops/server/desk-person.sh THE_NUMBER act</p><p class="small soft">With "look" in place of "act" they can only look.</p></section></div></div></div>`,
  do: {
    out: c => change(c, 'Sign out everywhere?', 'They can sign in again with both codes.', 'Sign out', reason => post(`/api/us/${c.set.id}`, { what: 'out', reason })),
    away: c => change(c, 'Take the desk away?', 'They are signed out at once. Only the server can let them in again.', 'Take it away', reason => post(`/api/us/${c.set.id}`, { what: 'away', reason }), { colour: 'red' }),
  },
}

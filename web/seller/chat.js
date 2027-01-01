// A talk with one buyer, with their orders beside it.
import { html } from '../shared/html.js'
import { get } from '../shared/net.js'
import { note, pill, top } from '../shared/pieces.js'
import { messagesOf, talkTaps, toEnd, withOlder, writer } from '../shared/talk.js'
import { day, stateColour } from '../shared/words.js'
import { STATE } from './orders.js'
import { api } from './shop.js'

const at = c => `${api(c)}/chats/${c.params.id}`
export default {
  title: c => c.data?.buyer.name,
  load: c => get(at(c)),
  live: () => { toEnd() },
  view: c => html`<div class="page has-foot">${top(c.data.buyer.name, { back: `/${c.params.shop}/inbox`, under: c.data.buyer.phone })}
    ${!c.data.proven && note('needs', 'We do not know yet if this number is really theirs. Please say nothing about an order here.')}
    ${c.data.orders.length > 0 && html`<ul class="card list">${c.data.orders.map(o => html`<li><a class="line" href="/${c.params.shop}/orders/${o.id}"><span class="grow"><b>${o.item}</b>
      <small>${day(o.due)}</small></span>${pill(stateColour(o.state), STATE[o.state])}</a></li>`)}</ul>`}
    ${messagesOf(withOlder(c.data, c.ui), 'shop', id => `${api(c)}/photos/${id}`)}${writer(c.ui, `Write to ${c.data.buyer.name}`)}</div>`,
  do: talkTaps(at, c => `${api(c)}/photos?for=chat`),
}

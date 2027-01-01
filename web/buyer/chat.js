// The buyer's talk with a shop.
import { html } from '../shared/html.js'
import { listen } from '../shared/app.js'
import { get } from '../shared/net.js'
import { top } from '../shared/pieces.js'
import { messagesOf, talkTaps, toEnd, withOlder, writer } from '../shared/talk.js'

const at = c => `/api/c/${c.params.link}`
export default {
  title: c => c.data?.shop.name,
  load: c => get(at(c)),
  live: (c, again) => { toEnd(); return listen(`kind=chat&link=${c.params.link}`, again) },
  view: c => html`<div class="page has-foot">${top(c.data.shop.name, { back: `/${c.data.shop.handle}`, under: 'A person answers, as soon as they can' })}
    ${messagesOf(withOlder(c.data, c.ui), 'buyer', id => `${at(c)}/photos/${id}`)}${writer(c.ui, `Write to ${c.data.shop.name}`)}</div>`,
  do: talkTaps(at, c => `${at(c)}/photos`),
}

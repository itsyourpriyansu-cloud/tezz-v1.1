// For the driver who collects an order: where, when and the number. Not who ordered it, and not what it cost.
import { html, pic } from '../shared/html.js'
import { listen, tell } from '../shared/app.js'
import { get } from '../shared/net.js'
import { copy } from '../shared/pieces.js'
import { clockHour, day, hour, hours } from '../shared/words.js'
import { line, nothing, told, way } from './parts.js'

/** Opens the phone's own "share". Where there is none, the link is copied. */
export async function shareDriver(link, shop) {
  if (!navigator.share) return copy(link, tell)
  try { await navigator.share({ title: `Collect at ${shop}`, url: link }) } catch (err) { if (err.name !== 'AbortError') await copy(link, tell) }
}
const OVER = {
  collected: o => nothing(pic('done'), 'This parcel is collected.', { soft: `${day(o.at)}, ${hour(o.at)}. Nothing more to do.` }),
  cancelled: () => nothing(pic('receipt'), 'Please do not go there.', { soft: 'This order was cancelled. Ask the person who sent you this page.' }),
}
const head = way('TheZeroApp', true), span = ([from, until]) => `${clockHour(from)} to ${clockHour(until)}`
/** The number is there when it is ready and paid. Before that the driver reads why there is none. */
const code = o => o.code ? html`<section class="card"><p class="small soft">Say this number at the door</p><p class="door-code">${[...o.code].join(' ')}</p><p class="small soft">Keep it flat, and out of the sun.</p></section>`
  : o.ready ? told('needs', 'clock-fill', 'Please wait', 'It is made, but something has to be paid first. Ask the person who sent you this page.')
  : told('needs', 'clock-fill', 'It is not ready yet', 'The number for the door comes here by itself.')
export default {
  title: c => c.data && `Collect at ${c.data.shop}`,
  load: c => get(`/api/d/${c.params.link}`),
  live: (c, again) => listen(`kind=driver&link=${c.params.link}`, again),
  view({ data: o }) {
    if (o.over) return html`<div class="page narrow">${head}<h1 class="unseen">${o.shop}</h1>${OVER[o.over](o)}</div>`
    const a = o.address
    return html`<div class="page narrow has-foot">${head}
      <section class="card"><h1 class="as-h2">Collect one parcel</h1><p>${[o.shop, a?.address].filter(Boolean).join(', ')}</p>${a?.note && html`<p class="small soft">${a.note}</p>`}
        <dl class="sum plain-sum">${line('When', `${day(o.due)}, ${hours(o.due, o.until)}`, 'strong')}${line('Shop is open', span(o.open))}${line('Order', o.ref)}</dl></section>
      ${code(o)}${told('money', 'shield-check-fill', '', "From the door on, the parcel is the buyer's own risk. This page ends when it is collected.")}
      ${(a?.map || o.phone) && html`<div class="foot stack">${a?.map && html`<a class="go" href="${a.map}" target="_blank" rel="noopener"><span><b>Open map</b></span></a>`}${o.phone && html`<a class="quiet" href="tel:${o.phone}">Call the shop</a>`}</div>`}</div>`
  },
}

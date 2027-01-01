// After signing in: straight into the shop, or a choice when there are several.
import { go } from '../shared/app.js'
import { html, icon, pic } from '../shared/html.js'
import { get, post } from '../shared/net.js'
import { pill, top } from '../shared/pieces.js'

const SAYS = { draft: ['needs', 'Not open yet'], live: ['money', 'Open'], paused: ['', 'Takes no orders'], suspended: ['stop', 'Stopped'] }
export default {
  title: 'Your shops',
  async load(c) {
    const { shops } = await get('/api/shops')
    if (shops.length === 1 && !c.query.has('all')) { setTimeout(() => go(`/${shops[0].handle}`, { replace: true })); return { shops: null } }
    return { shops }
  },
  view: ({ data: { shops } }) => shops === null ? html`<div class="wait"><i class="spin"></i></div>` : html`<div class="page">${top('Your shops')}
    ${shops.length ? html`<div class="card list">${shops.map(s => html`<a class="line" href="/${s.handle}"><span class="face" aria-hidden="true">${s.name[0]}</span>
      <span class="grow"><b>${s.name}</b><small>${s.role === 'owner' ? 'You are the owner' : 'You help here'}</small></span>${pill(...SAYS[s.status])}</a>`)}</div>`
      : html`<div class="empty">${pic('shop')}<h2>You have no shop yet</h2><p class="soft">It takes about ten minutes. You need one photo, one price and your UPI name.</p></div>`}
    <a class="go" href="/new"><span>${icon('plus')}<b>${shops.length ? 'Open another shop' : 'Make my shop'}</b></span></a>
      <button type="button" class="quiet" data-do="out">${icon('sign-out')}Sign out</button></div>`,
  do: { out: async () => { await post('/api/sign-out'); location.assign('/sign-in') } },
}

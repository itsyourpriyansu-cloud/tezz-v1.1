// After signing in: straight into the shop, or a choice when there are several.
import { go } from '../shared/app.js'
import { html } from '../shared/html.js'
import { forget, get, post } from '../shared/net.js'
import { letter, sign } from '../shared/pieces.js'
import { rowOf, titled, way } from '../buyer/rows.js'

const SAYS = { draft: 'not open yet', live: 'open', paused: 'on a break', suspended: 'stopped by us' }
export default {
  title: 'Your shops',
  /** Without a shop the next page opens one, and with a single shop it is that shop. `?all` shows the list all the same. */
  async load(c) {
    const { shops } = await get('/api/shops')
    const to = shops.length === 1 ? `/${shops[0].handle}${shops[0].status === 'draft' ? '/open' : ''}` : shops.length ? '' : '/new'
    if (to && !c.query.has('all')) { setTimeout(() => go(to, { replace: true })); return { shops: null } }
    return { shops }
  },
  view: ({ data: { shops }, query }) => shops === null ? html`<div class="wait"><i class="spin"></i></div>` : html`<div class="page narrow"><b class="brand">TheZeroApp</b>${query.has('all') && way('TheZeroApp', true)}${titled('Your shops')}
    ${shops.length > 0 && html`<section class="card list people">${shops.map(s => rowOf(letter(s.name), s.name, `${s.role === 'owner' ? 'Yours' : 'You help here'} · ${SAYS[s.status]}`,
      { to: `/${s.handle}${['draft', 'suspended'].includes(s.status) ? '/open' : ''}` }))}</section>`}
    <section class="card list">${rowOf(sign('tap', 'plus'), shops.length ? 'Open another shop' : 'Open your shop', '', { to: '/new' })}${rowOf(sign('', 'sign-out'), 'Sign out', '', { tap: 'out' })}</section></div>`,
  do: { out: async () => { await post('/api/sign-out'); forget(); location.assign('/sign-in') } },
}

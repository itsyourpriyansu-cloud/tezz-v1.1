// The buyer's side: shop pages, the bag, and the private links. Nobody has to sign in to order.
import { startApp } from '../shared/app.js'
import { bar } from '../shared/bar.js'
import { html, icon } from '../shared/html.js'
import { safe } from './gone.js'
import './phone.js'
import { at, bagOf, keepShop, lastShop, ours, own } from './store.js'

const OURS = /^\/(terms|privacy|delete-data.*|d\/.*)?$/, TABS = ['/saved', '/orders', '/account']
/** Shop and Custom need a shop: the one of this page, or the last one. Whoever has seen none yet gets three tabs. */
function top({ path, params, data }) {
  const now = path.split('?')[0].replace(/(.)\/$/, '$1'), of = [data?.shop, (data?.order ?? data?.q)?.shop, data].find(x => x?.handle)
  if (of) keepShop(of)
  const shop = !own && OURS.test(now) ? null : lastShop(), root = shop && !data?.broken && (own ? now === '/' : now === `/${params.shop}`), n = shop ? bagOf(shop.handle).lines.length : 0
  const
    tabs = [...shop ? [[at(shop), 'storefront', 'Shop'], [at(shop, '/ask'), 'tag', 'Custom']] : [], ['/saved', 'heart', 'Saved'], [ours('/orders'), 'receipt', 'Orders'],
      [ours('/account'), 'user-circle', 'Account']]
  const name = now.startsWith('/account/') ? 'TheZeroApp' : shop?.name ?? 'TheZeroApp'
  return bar({ name, home: shop ? at(shop) : '/', at: root ? 0 : tabs.findIndex(([to]) => to === now && TABS.includes(to)), deep: !root && !TABS.includes(now), tabs,
    right: shop && html`<a class="round to-bag" href="${at(shop, '/bag')}" aria-label="Your bag, ${n} in it">${icon('bag')}${n > 0 && html`<b class="how-many">${n}</b>`}</a>` })
}

const page = (path, load) => [path, safe(load)], gone = ['/.*', () => import('./gone.js')]
const bag = () => import('./bag.js'), info = () => import('./info.js'), shop = () => import('./shop.js'), item = () => import('./item.js'), ask = () => import('./ask.js')
const place = () => import('./place.js'), saved = () => import('./saved.js'), mine = () => import('./mine.js'), data = () => import('./data.js')
startApp(own ? {
  // A seller's own domain has only the shop itself.
  name: '', bar: top, params: { shop: own.content },
  routes: [page('/', shop), page('/item/:id', item), page('/bag', bag), page('/bag/day', place), page('/ask', ask), page('/saved', saved), gone],
} : {
  name: 'TheZeroApp', signIn: '/account', bar: top,
  routes: [
    ['/', info], ['/terms', info], ['/privacy', info],
    page('/orders', () => import('./orders.js')), page('/account', () => import('./account.js')), page('/saved', saved),
    page('/orders/find', () => import('./find.js')), page('/account/you', () => import('./you.js')), page('/account/messages', mine), page('/account/shops', mine),
    page('/account/data', data), page('/delete-data', data), page('/delete-data/:code', () => import('./deleted.js')),
    page('/o/:link', () => import('./order.js')), page('/o/:link/wrong', () => import('./wrong.js')),
    page('/q/:link', () => import('./price.js')), page('/c/:link', () => import('./chat.js')), page('/d/:link', () => import('./driver.js')),
    page('/:shop', shop), page('/:shop/item/:id', item), page('/:shop/bag', bag), page('/:shop/bag/day', place), page('/:shop/ask', ask), gone,
  ],
})

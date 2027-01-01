// The seller's side: today, talks, orders and the shop. Helpers see the same pages without the money.
import { startApp } from '../shared/app.js'
import { html, icon } from '../shared/html.js'
import { follow, unread } from './news.js'

const TABS = [['', 'calendar-blank', 'Today'], ['/inbox', 'chat-text', 'Inbox'], ['/orders', 'receipt', 'Orders'], ['/items', 'tag', 'Items'], ['/shop', 'storefront', 'Shop']]
const UNDER = { days: '/orders', prices: '/orders', notices: '', settings: '/shop', money: '/shop', open: '/shop', helpers: '/shop' }
const DEEP = /^\/[^/]+\/(inbox|orders|items|prices)\/.+/                // pages with a main button of their own

function bar({ params, path }) {
  const shop = params.shop
  if (!shop) return ''
  const deep = DEEP.test(path) || /\/(settings|open)/.test(path)         // the bar would cover the main button there. A wide screen has room for both
  const part = path.split('?')[0].split('/')[2] ?? '', now = part in UNDER ? UNDER[part] : part && `/${part}`, at = TABS.findIndex(([to]) => to === now), news = unread()
  return html`<nav class="nav ${deep ? 'deep' : ''}" aria-label="Main"><div class="bar glass">
    <span class="lens lens-${at}"></span>${TABS.map(([to, sign, words], i) => html`<a href="/${shop}${to}" ${i === at ? html`aria-current="page"` : ''}>${icon(sign)}${words}
    ${news[to] > 0 && html`<b>${news[to]}<span class="unseen"> new</span></b>`}</a>`)}</div></nav>`
}
const settings = () => import('./settings.js')
startApp({
  name: 'My shop', signIn: '/sign-in', bar, opened: c => follow(c.params.shop),
  routes: [
    ['/', () => import('./start.js')], ['/sign-in', () => import('./sign-in.js')], ['/new', () => import('./new.js')],
    ['/:shop', () => import('./today.js')], ['/:shop/notices', () => import('./notices.js')],
    ['/:shop/inbox', () => import('./inbox.js')], ['/:shop/inbox/:id', () => import('./chat.js')],
    ['/:shop/orders', () => import('./orders.js')], ['/:shop/orders/:id', () => import('./order.js')], ['/:shop/days', () => import('./days.js')],
    ['/:shop/prices', () => import('./prices.js')], ['/:shop/prices/:id', () => import('./price.js')],
    ['/:shop/items', () => import('./items.js')], ['/:shop/items/:id', () => import('./item.js')],
    ['/:shop/shop', () => import('./menu.js')], ['/:shop/open', () => import('./first-day.js')], ['/:shop/money', () => import('./money.js')],
    ['/:shop/helpers', () => import('./helpers.js')], ['/:shop/settings/:part', settings],
  ],
})

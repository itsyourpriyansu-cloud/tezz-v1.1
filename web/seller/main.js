// The seller's side: today, talks, orders and the shop. Helpers see the same pages without the money.
import { draw, startApp } from '../shared/app.js'
import { bar } from '../shared/bar.js'
import { html } from '../shared/html.js'
import { follow, unread } from './news.js'
import { face } from './pet.js'
import { helperOf, nameOf, shopOf } from './shop.js'

const TABS = [['', 'check-circle', 'Today'], ['/inbox', 'chat-text', 'Inbox'], ['/orders', 'receipt', 'Orders'], ['/shop', 'storefront', 'Shop']]
const UNDER = { kitchen: '/orders', tasks: '/orders', buyers: '/inbox', days: '/orders', prices: '/orders',
  notices: '', ask: '', open: '', comments: '/inbox', answer: '/inbox', sent: '/inbox', 'by-itself': '/inbox' }      // everything else is under Shop
const DEEP = new RegExp('^/[^/]+/((inbox|tasks|orders|items|prices|offers|flows)/.+|settings|ask|helper|add|excel|money|offers|channels|flows|payments|numbers'
  + '|comments|buyers|links|domain|help|helpers|answer|sent|by-itself)(/|\\?|$)')
// ↑ on a phone the bar would cover the main button there

function top({ params, path, data }) {
  const shop = params.shop
  const part = path.split('?')[0].split('/')[2] ?? ''
  if (!shop || part === 'first') return ''            // opening a shop goes step by step
  const now = part ? UNDER[part] ?? (TABS.some(([to]) => to === `/${part}`) ? `/${part}` : '/shop') : '', news = unread(), pet = helperOf(shop)
  return bar({ name: nameOf(shop) ?? data?.shopName ?? shop, home: `/${shop}`, at: TABS.findIndex(([to]) => to === now), deep: DEEP.test(path), tabs: TABS.map(([to, sign, words]) => [`/${shop}${to}`, sign, words, news[to]]),
    right: pet && html`<a class="pet-button glass" href="/${shop}/ask" aria-label="Ask ${pet.name}">${face(pet)}<b>${pet.name}</b></a>` })
}
const settings = () => import('./settings.js'), back = () => import('./instagram.js')
startApp({
  name: 'My shop', signIn: '/sign-in', bar: top, opened: c => { follow(c.params.shop); if (c.params.shop && !helperOf(c.params.shop)) shopOf(c).then(draw, () => {}) },
  routes: [
    ['/', () => import('./start.js')], ['/sign-in', () => import('./sign-in.js')], ['/new', () => import('./new.js')], ['/instagram', back], ['/facebook', back], ['/whatsapp', back],
    ['/:shop', () => import('./today.js')], ['/:shop/notices', () => import('./notices.js')],
    ['/:shop/inbox', () => import('./inbox.js')], ['/:shop/inbox/:id', () => import('./chat.js')], ['/:shop/answer', () => import('./answer.js')], ['/:shop/sent', () => import('./sent.js')],
    ['/:shop/sent/:id', () => import('./sent-one.js')], ['/:shop/by-itself', () => import('./by-itself.js')],
    ['/:shop/ask', () => import('./ask.js')], ['/:shop/ask/done', () => import('./ask-done.js')], ['/:shop/ask/say', () => import('./ask-say.js')],
    ['/:shop/orders', () => import('./orders.js')], ['/:shop/orders/:id', () => import('./order.js')], ['/:shop/days', () => import('./days.js')], ['/:shop/tasks/:id', () => import('./task.js')],
    ['/:shop/prices', () => import('./prices.js')], ['/:shop/prices/:id', () => import('./price.js')],
    ['/:shop/items', () => import('./items.js')], ['/:shop/add', () => import('./add.js')], ['/:shop/items/:id', () => import('./item.js')], ['/:shop/excel', () => import('./excel.js')],
    ['/:shop/shop', () => import('./items.js')],
    ['/:shop/settings', () => import('./menu.js')], ['/:shop/help', () => import('./help.js')], ['/:shop/settings/answers', () => import('./answers.js')],
    ['/:shop/settings/knows', () => import('./knows.js')],
    ['/:shop/open', () => import('./first-day.js')], ['/:shop/first', () => import('./first-item.js')], ['/:shop/money', () => import('./money.js')],
    ['/:shop/offers', () => import('./offers.js')], ['/:shop/offers/new', () => import('./offer.js')], ['/:shop/offers/:id', () => import('./offer-one.js')],
    ['/:shop/offers/:id/change', () => import('./offer.js')],
    ['/:shop/channels', () => import('./channels.js')],
    ['/:shop/flows', () => import('./flows.js')],
    ['/:shop/flows/:id', () => import('./flow.js')], ['/:shop/flows/:id/read', () => import('./flow-read.js')], ['/:shop/comments', () => import('./comments.js')],
    ['/:shop/kitchen', () => import('./kitchen.js')], ['/:shop/buyers/:id', () => import('./one-buyer.js')],
    ['/:shop/payments', () => import('./payments.js')], ['/:shop/numbers', () => import('./numbers.js')], ['/:shop/links', () => import('./links.js')],
    ['/:shop/domain', () => import('./domain.js')], ['/:shop/helpers', () => import('./helpers.js')], ['/:shop/settings/helper', () => import('./helper.js')], ['/:shop/settings/:part', settings],
  ],
})

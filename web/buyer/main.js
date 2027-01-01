// The buyer's side: shop pages, the bag, and the private links. Nobody has to sign in to order.
import { startApp } from '../shared/app.js'
const bag = () => import('./bag.js'), info = () => import('./info.js')
startApp({
  name: 'TheZeroApp', signIn: '/account',
  routes: [
    ['/', info], ['/terms', info], ['/privacy', info],
    ['/orders', () => import('./orders.js')], ['/account', () => import('./account.js')],
    ['/o/:link', () => import('./order.js')], ['/q/:link', () => import('./price.js')], ['/c/:link', () => import('./chat.js')],
    ['/:shop', () => import('./shop.js')], ['/:shop/item/:id', () => import('./item.js')], ['/:shop/bag', bag], ['/:shop/ask', () => import('./ask.js')],
  ],
})

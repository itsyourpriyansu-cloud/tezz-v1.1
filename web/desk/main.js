// Our own desk, for the people who run TheZeroApp: what needs us, the shops, the numbers, and how everything runs.
import { startApp } from '../shared/app.js'
import { bar, PLACES } from './parts.js'

startApp({
  name: 'Desk', signIn: '/sign-in',
  bar({ path }) {
    const part = path.split('?')[0].split('/')[1]
    return part === 'sign-in' ? '' : bar(PLACES.some(([to]) => to === part) ? part : part === 'more' || part === 'us' ? undefined : '')
  },
  routes: [
    ['/', () => import('./home.js')], ['/sign-in', () => import('./sign-in.js')], ['/stuck', () => import('./stuck.js')], ['/order', () => import('./order.js')],
    ['/shops', () => import('./shops.js')], ['/shops/:id', () => import('./shop.js')], ['/system', () => import('./system.js')], ['/more', () => import('./more.js')],
    ['/replies', () => import('./replies.js')], ['/numbers', () => import('./numbers.js')], ['/log', () => import('./log.js')], ['/us', () => import('./us.js')],
  ],
})

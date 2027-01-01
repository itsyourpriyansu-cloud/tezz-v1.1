// Signing in as a buyer. Only needed to see all orders on any phone.
import { html, icon } from '../shared/html.js'
import { get, No, post, put } from '../shared/net.js'
import { field, send, sure, top } from '../shared/pieces.js'
import { forgetMe } from './store.js'
import { back, signInCard, signInTaps } from '../shared/sign-in.js'

export const whoAmI = () => get('/api/me').catch(err => { if (err instanceof No && err.code === 'LOGIN_NEEDED') return null; throw err })
export default {
  title: 'You',
  load: async () => ({ me: await whoAmI() }),
  view: c => html`<div class="page">${top('You', { back: '/orders' })}${!c.data.me ? signInCard(c, 'Sign in to see all your orders on any phone.') : html`
    <form class="card" data-do="name">${field('name', 'Your name', { value: c.data.me.name ?? '', most: 60 })}<p class="small soft">Your number ends in ${c.data.me.phoneEnds}</p>${send('Save')}</form>
    <section class="card list"><a class="line" href="/orders">${icon('receipt')}<b class="grow">Your orders</b>${icon('caret-right')}</a>
      <a class="line" href="/privacy">${icon('lock-simple')}<b class="grow">What we keep about you</b>${icon('caret-right')}</a></section>
    <button type="button" class="quiet" data-do="out">${icon('sign-out')}Sign out</button><button type="button" class="plain" data-do="outAll">Sign out on all phones</button>`}</div>`,
  do: {
    ...signInTaps(c => c.go(back(c, '/orders'), { replace: true })),
    name: async c => { c.data.me = { ...c.data.me, ...await put('/api/me', { name: c.values.name }) } },
    out: async c => { await post('/api/sign-out'); forgetMe(); await c.go('/orders') },
    outAll: () => sure('Sign out everywhere?', 'Every phone and computer needs a new code then.', 'Sign out everywhere',
      async () => { await post('/api/sign-out-everywhere'); forgetMe(); location.assign('/orders') }),
  },
}

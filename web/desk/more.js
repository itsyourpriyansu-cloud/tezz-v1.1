// You: who may come in here, and signing out.
import { html, icon } from '../shared/html.js'
import { forget, post } from '../shared/net.js'
import { sign } from '../shared/pieces.js'
import { rowOf, titled, way } from '../buyer/rows.js'
import { look, myName } from './ask.js'

export default {
  title: 'You', load: () => look('/api/me'),
  view: ({ data }) => html`<div class="page narrow">${way('Your desk', '/', { from: 'Your desk', kind: 'stays' })}${titled(myName() ?? 'You', data.may ? 'You may look and change things.' : 'You may only look.')}
    <section class="card list">${rowOf(sign('tap', 'lock-simple-fill'), 'Only for us', 'Who may use this desk', { to: '/us' })}</section>
    <button type="button" class="quiet" data-do="out">${icon('sign-out')}Sign out</button></div>`,
  do: { async out() { await post('/api/sign-out'); forget(); location.assign('/sign-in') } },
}

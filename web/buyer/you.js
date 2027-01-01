// The name and the address of somebody who signed in. The bag fills them in by itself.
import { html, icon } from '../shared/html.js'
import { tell } from '../shared/app.js'
import { get, No, put } from '../shared/net.js'
import { field, send } from '../shared/pieces.js'
import { foot, titled, way } from './parts.js'
import { me, saveMe } from './store.js'

export default {
  title: 'Name and address',
  async load() { const [who, { ship }] = await Promise.all([get('/api/me'), get('/api/my-address')]); return { who, ship } },
  view({ data: { who, ship } }) {
    return html`<form class="page narrow has-foot" data-do="save">${way('TheZeroApp', '/account', { from: 'Account', kind: 'stays' })}${titled('Name and address')}
      <section class="card">${field('name', 'Your name', { value: who.name ?? '', most: 60, more: html`autocomplete="name"` })}
        <div class="field"><span>Your phone</span><p class="box locked"><span class="grow">•••••• ${who.phoneEnds}</span>${icon('lock-simple')}</p>
          <small>To change it, sign out and sign in with the new one.</small></div></section>
      <section class="card">${field('shipTo.address', 'Flat, street, area', { value: ship?.address ?? '', most: 300, more: html`autocomplete="street-address"`,
          hint: 'Only for couriers. It stays in your account, and a shop sees it when you order by courier.' })}
        ${field('shipTo.city', 'City', { value: ship?.city ?? '', most: 60, more: html`autocomplete="address-level2"` })}
        ${field('shipTo.pincode', 'PIN code', { value: ship?.pincode ?? '', most: 6, more: html`inputmode="numeric" autocomplete="postal-code"` })}</section>${foot(send('Save'))}</form>`
  },
  do: {
    async save(c) {
      const v = c.values, pincode = v['shipTo.pincode']
      if (pincode && !/^\d{6}$/.test(pincode)) throw new No('BAD_PIN', 'A PIN code has 6 numbers.', { field: 'shipTo.pincode' })
      const { name } = await put('/api/me', { name: v.name })
      const { ship } = await put('/api/my-address', { address: v['shipTo.address'], city: v['shipTo.city'], pincode })
      Object.assign(c.data, { who: { ...c.data.who, name }, ship })
      saveMe({ ...me(), name, ship: ship ?? undefined })
      tell('Saved')
    },
  },
}

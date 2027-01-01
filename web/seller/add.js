// What to add: something that is made, something that is ready, or many things at once.
import { html } from '../shared/html.js'
import { sign } from '../shared/pieces.js'
import { rowOf, titled, way } from '../buyer/rows.js'

export default {
  title: 'What do you want to add?',
  view({ params }) {
    const at = `/${params.shop}`
    return html`<div class="page mist">${way('Shop', `${at}/shop`, { from: 'Shop' })}${titled('What do you want to add?')}<div class="two">
      <section class="card list">${rowOf('sewing', 'Something I make after the order', 'The buyer picks a day. Cakes, clothes, gifts', { to: `${at}/items/new` })}
        ${rowOf('parcel', 'Something I have ready', 'You count how many are left', { to: `${at}/items/new?ready=1` })}</section>
      <section class="card list">${rowOf(sign('money', 'file-xls'), 'Add many from an Excel file', '', { to: `${at}/excel` })}</section></div></div>`
  },
}

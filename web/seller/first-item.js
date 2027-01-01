// The first item of a new shop: a photo, a name and a price. Everything else can wait.
import { html, icon } from '../shared/html.js'
import { No, post, sendPhoto } from '../shared/net.js'
import { choose, field, send } from '../shared/pieces.js'
import { MARKS } from './item-more.js'
import { api, shopOf, toPaise } from './shop.js'
import { stepHead } from './steps.js'

const photo = p => html`<label class="photo-box ${p ? 'there' : ''}">${p ? html`<img src="${p.url}" alt="Your photo">` : html`${icon('camera')}
    <b>Add a photo</b><small>One from your phone is enough</small>`}
  <input class="unseen" type="file" accept="image/*" data-change="photo" aria-label="${p ? 'Another photo' : 'Add a photo'}"></label>`
export default {
  title: 'Your first item',
  load: shopOf,
  view: ({ data: s, ui, params }) => html`<form class="page narrow has-foot" data-do="save">${stepHead(4, 'Your first item', `/${params.shop}/open`)}
    <section class="card">${photo(ui.photo)}${ui.photo && !ui.photo.id && html`<div class="going-up" role="status"><i></i><p class="small soft">Photo is going up. You can go on typing.</p></div>`}
      ${field('title', 'Name', { most: 80 })}${s.food && choose('foodMark', 'The mark', MARKS)}
      ${field('price', 'Price', { most: 12, more: html`inputmode="decimal" placeholder="₹"` })}</section>
    <div class="foot stack">${send('Save and go on')}<a class="quiet" href="/${params.shop}/open">Later</a></div></form>`,
  do: {
    async photo(c) {
      const file = c.el.files[0]
      c.el.value = ''
      if (!file) return
      const now = c.ui.photo = { url: URL.createObjectURL(file) }
      c.draw()
      now.sent = sendPhoto(`${api(c)}/photos?for=item`, file, id => `${api(c)}/photos/${id}/small`)
      try { now.id = await now.sent } catch (err) { if (c.ui.photo === now) c.ui.photo = undefined; throw err }
    },
    async save(c) {
      const { title, price, foodMark } = c.values, pricePaise = toPaise(price)
      if (!pricePaise) throw new No('PRICE', 'Please write a price in rupees.', { field: 'price' })
      if (c.ui.photo) await c.ui.photo.sent                  // the button waits for the photo
      await post(`${api(c)}/items`, { title, live: true, foodMark, photos: c.ui.photo ? [c.ui.photo.id] : [], sizes: [{ pricePaise }] })
      await shopOf(c, true)
      await c.go(`/${c.params.shop}/open`, { replace: true })
    },
  },
}

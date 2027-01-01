// "What would this cost?", or simply a message to the shop.
import { html } from '../shared/html.js'
import { keyFor, post } from '../shared/net.js'
import { field, photoPicker, photoTaps, send, top } from '../shared/pieces.js'
import { today } from '../shared/words.js'
import { me, saveMe, shopOf } from './store.js'

export default {
  title: c => c.query.get('chat') ? 'Write to the shop' : 'Ask for a price',
  ui: () => ({ photos: [] }),
  load: async c => { const shop = await shopOf(c.params.shop); return { shop, item: shop.items.find(i => i.id === c.query.get('item')) } },
  view({ data: { shop: s, item }, ui, query }) {
    const chat = query.get('chat'), who = me()
    return html`<form class="page has-foot" data-do="${chat ? 'write' : 'ask'}">${top(chat ? `Write to ${s.name}` : 'Ask for a price', { back: `/${s.handle}`, under: chat ? 'A person answers' : item ? item.title : `${s.name} looks at it and names one price` })}
      <section class="card">${chat ? field('text', 'Your message', { long: true, most: 2000 }) : html`${field('wish', 'What do you wish for?', { long: true, most: 1000, hint: 'For how many people, which colours, which words' })}
        ${photoPicker(ui.photos, 4, 'Add a picture you like')}<label class="field"><span>For which day?</span><input type="date" name="day" min="${today()}" required>
          <span class="why" role="alert"></span></label>`}</section>
      <section class="card">${field('name', 'Your name', { value: who.name, most: 60, more: html`autocomplete="name"` })}
        ${field('phone', 'Your WhatsApp number', { value: who.phone, type: 'tel', most: 16, more: html`autocomplete="tel" inputmode="tel"`, hint: 'So the shop can reach you. No adverts.' })}</section>
      <div class="foot">${send(chat ? 'Send' : 'Ask for a price')}</div></form>`
  },
  do: {
    ...photoTaps(c => `/api/shop/${c.data.shop.handle}/photos`),
    async ask(c) {
      const { name, phone, wish, day } = c.values, photos = c.ui.photos.map(p => p.id)
      saveMe({ ...me(), name, phone })
      const { link } = await post(`/api/shop/${c.data.shop.handle}/prices`, { screenKey: keyFor(c.ui, name, phone, wish, day, photos), name, phone, wish, day, item: c.data.item?.id, photos })
      await c.go(new URL(link).pathname, { replace: true })
    },
    async write(c) {
      const { name, phone, text } = c.values
      saveMe({ ...me(), name, phone })
      await c.go((await post(`/api/shop/${c.data.shop.handle}/chat`, { name, phone, text, key: keyFor(c.ui, name, phone, text) })).link, { replace: true })
    },
  },
}

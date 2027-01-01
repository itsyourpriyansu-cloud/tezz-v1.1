// What the shop sells, and how many ready boxes are on the shelf.
import { html, icon, pic } from '../shared/html.js'
import { get, put } from '../shared/net.js'
import { pill, top } from '../shared/pieces.js'
import { rupees } from '../shared/words.js'
import { api, shopOf } from './shop.js'

export default {
  title: 'Items',
  async load(c) { const [shop, items] = await Promise.all([shopOf(c), get(`${api(c)}/items`)]); return { shop, items } },
  view(c) {
    const { items, shop } = c.data, owner = shop.role === 'owner', at = `/${c.params.shop}/items`
    return html`<div class="page has-foot">${top('Items', { right: owner && html`<a class="round" href="${at}/new" aria-label="A new item">${icon('plus')}</a>` })}
      ${items.length ? html`<ul class="stack">${items.map(i => { const body = html`${i.photos[0] ? html`<img class="photo small" src="${api(c)}/photos/${i.photos[0]}?small" loading="lazy" alt="">` : html`<span class="photo small"></span>`}
          <span class="grow"><b>${i.title}</b><small>${i.sizes.length ? i.sizes.map(s => rupees(s.pricePaise)).join(', ') : i.fromPaise ? `From ${rupees(i.fromPaise)}` : 'No price'}</small></span>${i.live ? pill('money', 'On the page') : pill('', 'Hidden')}`
        return html`<li class="card" data-key="${i.id}">${owner ? html`<a class="line" href="${at}/${i.id}">${body}${icon('caret-right')}</a>` : html`<div class="line">${body}</div>`}
          ${i.sizes.filter(s => s.stock !== null).map(s => html`<div class="row ends"><span><b>${s.label === 'Standard' ? 'Ready boxes' : s.label}</b><small> on the shelf</small></span>
            <span class="count"><button type="button" class="round" data-do="shelf" data-id="${s.id}" data-add="-1" aria-label="One less">${icon('minus')}</button><b class="number" aria-live="polite">${s.stock}</b><button type="button" class="round" data-do="shelf" data-id="${s.id}" data-add="1" aria-label="One more">${icon('plus')}</button></span></div>`)}</li>` })}</ul>`
        : html`<div class="empty">${pic('shop')}<h2>Nothing for sale yet</h2><p class="soft">A photo, a name and a price are enough.</p></div>`}
      ${owner && html`<a class="quiet" href="${at}/new">${icon('plus')}A new item</a>`}</div>`
  },
  do: {
    async shelf(c) {
      const size = c.data.items.flatMap(i => i.sizes).find(s => s.id === c.set.id)
      size.stock = (await put(`${api(c)}/sizes/${size.id}/stock`, { add: Number(c.set.add) })).stock
    },
  },
}

// One item: what it is, what to choose, and into the bag.
import { html, icon } from '../shared/html.js'
import { No } from '../shared/net.js'
import { choose, field, note, pill, top } from '../shared/pieces.js'
import { rupees } from '../shared/words.js'
import { mark, photo, ready } from './shop.js'
import { bagOf, saveBag, shopOf } from './store.js'

const ALLERGENS = { gluten: 'Gluten', milk: 'Milk', egg: 'Egg', nuts: 'Nuts', peanuts: 'Peanuts', soy: 'Soy', sesame: 'Sesame' }
/** What the buyer has picked so far, and what it costs. */
function now({ data, ui }) {
  const size = data.item.sizes.find(s => s.id === ui.answers.size) ?? (data.item.sizes.length === 1 ? data.item.sizes[0] : undefined)
  const extra = data.item.choices.reduce((n, c) => n + (c.picks.find(p => p.name === ui.answers[c.key])?.extraPaise ?? 0), 0)
  return { size, price: size && size.pricePaise + extra }
}
const question = (q, ui) => html`<div class="stack close">${field(`answers.${q.key}`, q.name, { value: ui.answers[q.key] ?? '', hint: q.hint, most: q.max, must: q.must ? undefined : false })}
  ${q.none && html`<label class="tick"><input type="checkbox" name="none.${q.key}" data-change="none" data-question="${q.key}">${q.none}</label>`}</div>`

export default {
  title: c => c.data.item.title,
  ui: () => ({ answers: {} }),
  async load(c) {
    const shop = await shopOf(c.params.shop), item = shop.items.find(i => i.id === c.params.id)
    if (!item) throw new No('NOT_FOUND', 'This item is no longer for sale.')
    return { shop, item }
  },
  view(c) {
    const { shop: s, item: i } = c.data, { size, price } = now(c), [kind, words] = ready(s, i, size ? [size] : undefined), details = Object.entries(i.details)
    return html`<form class="page has-foot" data-do="add">${top(i.title, { back: `/${s.handle}`, under: s.name })}
      ${i.photos.length > 0 && html`<div class="photos" tabindex="0" aria-label="Photos">${i.photos.map((p, n) => html`<img src="${photo(p)}" alt="${i.title}, photo ${n + 1}" ${n ? html`loading="lazy"` : html`fetchpriority="high"`}>`)}</div>`}
      <div class="row ends"><p><b class="number" aria-live="polite">${price ? rupees(price) : `From ${rupees(Math.min(...i.sizes.map(x => x.pricePaise)))}`}</b>
        <small>${i.advancePercent ?? s.advancePercent}% when you order, the rest later</small></p>${pill(kind, words)}</div>
      ${i.about && html`<p>${i.about}</p>`}
      ${i.foodMark && html`<p class="row">${mark(i.foodMark)}${{ veg: 'Vegetarian', egg: 'Made with egg', nonveg: 'Not vegetarian' }[i.foodMark]}</p>`}
      ${i.sizes.length > 1 && choose('answers.size', 'Which one?', i.sizes.map(x => [x.id, `${x.label}, ${rupees(x.pricePaise)}${x.stock === 0 ? ', sold out' : ''}`, x.stock === 0]), size?.id, { redraw: 'pick' })}
      ${i.choices.map(x => choose(`answers.${x.key}`, x.name, x.picks.map(p => [p.name, `${p.name}${p.extraPaise ? `, +${rupees(p.extraPaise)}` : ''}`]), c.ui.answers[x.key], { redraw: 'pick' }))}
      <div class="stack">${s.questions.map(q => question(q, c.ui))}</div>
      ${i.allergens?.length ? note('needs', html`<b>Contains</b> ${i.allergens.map(a => ALLERGENS[a]).join(', ')}`) : s.food ? note('needs', 'The shop has not said what this contains. If you are allergic to something, please write to them first.') : ''}
      ${details.length > 0 && html`<dl class="card sum small">${details.map(([k, v]) => html`<div><dt>${s.detailNames[k] ?? k}</dt><dd>${v}</dd></div>`)}</dl>`}
      <div class="foot"><button class="go" ${s.takingOrders && ready(s, i)[1] !== 'Sold out' ? '' : html`disabled`}>
        <span>${icon('bag')}<b>${s.takingOrders ? price ? `Put in the bag, ${rupees(price)}` : 'Put in the bag' : 'No new orders right now'}</b></span></button></div>
    </form>`
  },
  do: {
    pick: c => { c.ui.answers[c.el.name.replace('answers.', '')] = c.el.value },
    none(c) {
      const box = c.form.elements[`answers.${c.set.question}`]
      box.value = c.el.checked ? c.data.shop.questions.find(q => q.key === c.set.question).none : ''
      box.readOnly = c.el.checked
    },
    add(c) {
      const { shop, item } = c.data, { size } = now(c), answers = {}
      const need = (key, question) => { throw new No('ANSWER_NEEDED', 'Please answer this.', { field: `answers.${key}`, question }) }
      if (!size) need('size', 'Which one?')
      for (const x of item.choices) { const v = c.values[`answers.${x.key}`]; if (v) answers[x.key] = v; else if (x.must) need(x.key, '') }
      for (const q of shop.questions) { const v = c.values[`answers.${q.key}`]; if (v) answers[q.key] = v; else if (q.must) need(q.key, q.none ? `Or tick "${q.none}".` : '') }
      const bag = bagOf(shop.handle)
      saveBag(shop.handle, { ...bag, lines: [...bag.lines, { key: crypto.randomUUID(), sizeId: size.id, title: item.title, quantity: 1, answers }] })
      c.go(`/${shop.handle}/bag`)
    },
  },
}

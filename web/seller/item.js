// One item to fill in. Only the photo, the name and the price are asked first. The rest waits below.
import { html, icon } from '../shared/html.js'
import { tell } from '../shared/app.js'
import { del, get, No, post, put } from '../shared/net.js'
import { choose, field, note, photoPicker, photoTaps, send, sure, top } from '../shared/pieces.js'
import { api, inRupees, shopOf, toPaise } from './shop.js'

const ALLERGENS = [['gluten', 'Gluten'], ['milk', 'Milk'], ['egg', 'Egg'], ['nuts', 'Nuts'], ['peanuts', 'Peanuts'], ['soy', 'Soy'], ['sesame', 'Sesame']]
const MARKS = [['veg', 'Vegetarian'], ['egg', 'With egg'], ['nonveg', 'Not vegetarian']]
let count = 0
const fresh = () => ({ key: ++count })
const draft = (i, shop) => i ? {
  ...i, sizes: i.sizes.map(s => ({ ...s, key: ++count, price: inRupees(s.pricePaise), ready: s.stock !== null })),
  choices: i.choices.map(x => ({ name: x.name, key: ++count, picks: x.picks.map(p => ({ name: p.name, extra: inRupees(p.extraPaise), key: ++count })) })),
}
  : { live: true, sizes: [{ ...fresh(), label: 'Standard', points: shop.weights[0].points }], choices: [], details: {}, steps: shop.steps[0].steps, photos: [] }

/** What is typed right now goes into the draft, so adding a line never loses a word. */
function read(c) {
  const d = c.ui.d, v = c.values
  Object.assign(d, { title: v.title, about: v.about, foodMark: v.foodMark ?? null, live: v.live, fromRupees: v.from, noticeHours: v.notice,
    advancePercent: v.advance, courier: v.courier, steps: v.steps?.split('|') ?? d.steps, asked: v.asked })
  d.allergens = ALLERGENS.filter(([k]) => v[`allergen.${k}`]).map(([k]) => k)
  for (const s of d.sizes) Object.assign(s, { label: v[`size.${s.key}.label`] || s.label, price: v[`size.${s.key}.price`], points: Number(v[`size.${s.key}.points`] ?? s.points), ready: !!v[`size.${s.key}.ready`] })
  for (const x of d.choices) { x.name = v[`choice.${x.key}`]; for (const p of x.picks) Object.assign(p, { name: v[`pick.${p.key}.name`], extra: v[`pick.${p.key}.extra`] }) }
  for (const x of c.data.shop.details) d.details[x.key] = v[`detail.${x.key}`]
  return d
}
const round = (act, key, words, more = '') => html`<button class="round" type="button" data-do="${act}" data-key="${key}" ${more} aria-label="${words}">${icon('trash')}</button>`

export default {
  title: c => c.params.id === 'new' ? 'A new item' : c.data?.item?.title,
  async load(c) {
    const [shop, items] = await Promise.all([shopOf(c), get(`${api(c)}/items`)]), item = items.find(i => i.id === c.params.id)
    if (!item && c.params.id !== 'new') throw new No('NOT_FOUND', 'This item is no longer there.')
    if (!c.ui.d) { c.ui.d = draft(item, shop); c.ui.photos = (item?.photos ?? []).map(id => ({ id, url: `${api(c)}/photos/${id}` })) }
    return { shop, item }
  },
  view({ data: { shop: s, item }, ui, params }) {
    const d = ui.d, courier = s.handover.includes('courier')
    return html`<form class="page has-foot" data-do="save">${top(item ? item.title : 'A new item', { back: `/${params.shop}/items` })}
      <section class="card">${photoPicker(ui.photos, 8)}${field('title', 'Name', { value: d.title, most: 80 })}
        ${s.food && choose('foodMark', 'What is in it?', MARKS, d.foodMark)}</section>
      <section class="card"><h2>Price</h2>${d.sizes.map(x => html`<div class="stack" data-key="size-${x.key}"><div class="row">${d.sizes.length > 1 ? html`<div class="grow">
        ${field(`size.${x.key}.label`, 'Size', { value: x.label, most: 40 })}</div>` : ''}<div class="grow">
        ${field(`size.${x.key}.price`, 'Rupees', { value: x.price, more: html`inputmode="decimal"`, most: 12 })}</div>${d.sizes.length > 1 && round('lessSize', x.key, 'Take this size away')}</div>
        <label class="tick"><input type="checkbox" name="size.${x.key}.ready" ${x.ready ? html`checked` : ''}><span>Ready on the shelf, nothing to make. You count them on the page Items</span></label>
        <label class="field"><span>How much work is one?</span><select name="size.${x.key}.points">${s.weights.map(w => html`<option value="${w.points}" ${w.points === x.points ? html`selected` : ''}>${w.name}</option>`)}</select></label></div>`)}
        <button class="quiet" type="button" data-do="moreSize">${icon('plus')}Another size</button>${d.sizes.length === 0 && field('from', 'Price on request, from how many rupees?', { value: d.fromRupees ?? inRupees(d.fromPaise), more: html`inputmode="numeric"` })}
        ${d.sizes.length === 1 && html`<button class="plain small" type="button" data-do="onRequest">I name a price each time</button>`}</section>
      <section class="card"><h2>What the buyer picks</h2>${d.choices.map(x => html`<div class="stack" data-key="choice-${x.key}"><div class="row"><div class="grow">
        ${field(`choice.${x.key}`, 'Question', { value: x.name, most: 40, hint: 'Such as: Which flavour?' })}</div>${round('lessChoice', x.key, 'Take this question away')}</div>
        ${x.picks.map(p => html`<div class="row" data-key="pick-${p.key}"><div class="grow">${field(`pick.${p.key}.name`, 'Answer', { value: p.name, most: 40 })}</div><div class="grow">
          ${field(`pick.${p.key}.extra`, 'Costs more', { value: p.extra || '', more: html`inputmode="numeric" placeholder="0"` })}</div>${x.picks.length > 2 && round('lessPick', p.key, 'Take this answer away')}</div>`)}
        <button class="plain" type="button" data-do="morePick" data-key="${x.key}">${icon('plus')}Another answer</button></div>`)}
          <button class="quiet" type="button" data-do="moreChoice">${icon('plus')}A question with answers to pick</button></section>
      ${s.food && html`<section class="card"><fieldset><legend>Contains</legend>
        <div class="wrap">${ALLERGENS.map(([key, words]) => html`<label class="chip"><input type="checkbox" name="allergen.${key}" ${d.allergens?.includes(key) ? html`checked` : ''}>${words}</label>`)}</div></fieldset>
        <label class="tick"><input type="checkbox" name="asked" ${d.asked ?? !!d.allergens?.length ? html`checked` : ''}><span>I have checked this list. It is complete</span></label>
          ${note('needs', 'This can save a life. If you do not tick it, buyers read that you have not said what it contains.')}</section>`}
      <section class="card"><h2>More about it</h2>${field('about', 'A few words', { value: d.about, long: true, most: 1000, must: false })}${s.details.map(x => field(`detail.${x.key}`, x.name, { value: d.details[x.key], hint: x.hint, must: false }))}</section>
      <section class="card"><h2>Rules for this item</h2>${field('notice', 'Hours you need before', { value: d.noticeHours, hint: `Empty means as in your shop: ${s.noticeHours}`, type: 'number', more: html`min="0" max="2160"`, must: false })}${field('advance', 'Percent paid first', { value: d.advancePercent, hint: `Empty means as in your shop: ${s.advancePercent}`, type: 'number', more: html`min="25" max="100"`, must: false })}
        ${courier && field('courier', 'Courier, in rupees', { value: d.courier ?? inRupees(d.courierPaise), hint: 'Empty means it cannot be sent. 0 means you pay for it', more: html`inputmode="numeric"`, must: false })}${s.steps.length > 1 && choose('steps', 'How is it made?', s.steps.map(x => [x.steps.join('|'), `${x.name}: ${x.steps.join(', ')}`]), d.steps.join('|'))}</section>
      <section class="card"><label class="tick"><input type="checkbox" class="switch" role="switch" name="live" ${d.live ? html`checked` : ''}><b>Show it on my page</b></label></section>
      ${item && html`<button class="quiet stop" type="button" data-do="remove">${icon('trash')}Delete this item</button>`}<div class="foot">${send('Save')}</div></form>`
  },
  do: {
    ...photoTaps(c => `${api(c)}/photos?for=item`, (c, id) => `${api(c)}/photos/${id}/small`),
    moreSize: c => { const d = read(c); d.sizes.push({ ...fresh(), label: '', points: d.sizes[0]?.points ?? c.data.shop.weights[0].points }) },
    lessSize: c => { const d = read(c); d.sizes = d.sizes.filter(s => s.key !== Number(c.set.key)) }, onRequest: c => { read(c).sizes = [] },
    moreChoice: c => { read(c).choices.push({ ...fresh(), name: '', picks: [fresh(), fresh()] }) },
    lessChoice: c => { const d = read(c); d.choices = d.choices.filter(x => x.key !== Number(c.set.key)) },
    morePick: c => { read(c).choices.find(x => x.key === Number(c.set.key)).picks.push(fresh()) },
    lessPick: c => { for (const x of read(c).choices) x.picks = x.picks.filter(p => p.key !== Number(c.set.key)) },
    remove: c => sure('Delete this item?', 'It leaves your page at once. Orders that are booked already stay as they are.', 'Delete',
      async () => { await del(`${api(c)}/items/${c.params.id}`); await c.go(`/${c.params.shop}/items`, { replace: true }) }),
    async save(c) {
      const d = read(c), n = v => v === '' || v === null || v === undefined ? undefined : Number(v)
      const price = (v, field) => toPaise(v) ?? (() => { throw new No('PRICE', 'Please write a price in rupees.', { field }) })()
      const body = {
        title: d.title, about: d.about || undefined, live: d.live, foodMark: d.foodMark ?? undefined, allergens: d.asked ? d.allergens : undefined, photos: c.ui.photos.map(p => p.id),
        sizes: d.sizes.map(s => ({ id: s.id, label: s.label || 'Standard', pricePaise: price(s.price, `size.${s.key}.price`), points: s.ready ? 0 : s.points || 1, ...(s.ready ? s.stock === null || s.stock === undefined ? { stock: 0 } : {} : { stock: null }) })),
        fromPaise: d.sizes.length ? undefined : price(d.fromRupees ?? inRupees(d.fromPaise), 'from'),
        choices: d.choices.map(x => ({ name: x.name, picks: x.picks.map(p => ({ name: p.name, extraPaise: toPaise(p.extra) ?? 0 })) })),
        details: Object.fromEntries(Object.entries(d.details).filter(([, v]) => v)),
        noticeHours: n(d.noticeHours), advancePercent: n(d.advancePercent), courierPaise: d.courier === '' ? undefined : toPaise(d.courier) ?? d.courierPaise ?? undefined,
        steps: d.steps, freshDays: d.freshDays, designFirst: d.designFirst,
      }
      await (c.params.id === 'new' ? post(`${api(c)}/items`, body) : put(`${api(c)}/items/${c.params.id}`, body))
      await shopOf(c, true)
      tell('Saved')
      await c.go(c.data.shop.status === 'draft' ? `/${c.params.shop}/open` : `/${c.params.shop}/items`, { replace: true })
    },
  },
}

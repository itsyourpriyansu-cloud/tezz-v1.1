// One item to fill in. Only the photo, the name and the price are asked first. The rest opens with a tap.
import { html, icon } from '../shared/html.js'
import { tell } from '../shared/app.js'
import { del, get, No, post, put } from '../shared/net.js'
import { choose, field, photoTaps, send, sure } from '../shared/pieces.js'
import { count, rupees } from '../shared/words.js'
import { switched, titled, way } from '../buyer/rows.js'
import { ALLERGENS, allergens, asks, details, MARKS, moreOf, sizes } from './item-more.js'
import { api, shopOf, toPaise } from './shop.js'

const MOST = 8, WEEK = 168, TIMES = [[24, '1 day'], [48, '2 days'], [72, '3 days'], [WEEK, 'A week']]
const money = paise => paise === null || paise === undefined ? '' : rupees(paise)
let keys = 0
const fresh = () => ({ key: ++keys })
const draft = (i, shop, ready) => i ? {
  ...i, sizes: i.sizes.map(s => ({ ...s, key: ++keys, price: money(s.pricePaise), ready: s.stock !== null })),
  choices: i.choices.map(x => ({ name: x.name, key: ++keys, picks: x.picks.map(p => ({ name: p.name, extra: p.extraPaise ? money(p.extraPaise) : '', key: ++keys })) })),
}
  : { live: true, takesWords: shop.words.atStart, sizes: [{ ...fresh(), label: 'Standard', points: shop.weights[0].points, ready }], choices: [], details: {}, steps: shop.steps[0].steps, photos: [] }

/** What is typed right now goes into the draft, so adding a line never loses a word. What is not on the page stays as it was. */
function read(c) {
  const d = c.ui.d, v = c.values, take = (to, name, from = name) => { if (from in v) to[name] = v[from] }
  for (const name of ['title', 'about', 'foodMark', 'live', 'takesWords', 'asked']) take(d, name)
  take(d, 'fromTyped', 'from'); take(d, 'advancePercent', 'advance'); take(d, 'courierTyped', 'courier')
  if (v.steps) d.steps = v.steps.split('|')
  if ('asked' in v) d.allergens = ALLERGENS.filter(([k]) => v[`allergen.${k}`]).map(([k]) => k)
  if (v.ready === 'now') d.sizes[0].ready = true
  else if (v.ready) { d.sizes[0].ready = false; if (v.ready !== 'other') d.noticeHours = Number(v.ready); c.ui.otherTime = v.ready === 'other' }
  if (v.days) d.noticeHours = Number(v.days) * 24
  for (const s of d.sizes) {
    for (const name of ['label', 'price', 'ready', 'count']) take(s, name, `size.${s.key}.${name}`)
    if (v[`size.${s.key}.points`]) s.points = Number(v[`size.${s.key}.points`])
  }
  for (const x of d.choices) { take(x, 'name', `choice.${x.key}`); for (const p of x.picks) { take(p, 'name', `pick.${p.key}.name`); take(p, 'extra', `pick.${p.key}.extra`) } }
  for (const x of c.data.shop.details) take(d.details, x.key, `detail.${x.key}`)
  return d
}
const photos = list => html`<div class="field">${list[0] && html`<img class="photo first-photo" src="${list[0].url}" alt="Photo 1">`}
  ${list.length > 0 && html`<div class="wrap">${list.map((p, i) => html`<div class="thumb" data-key="${p.id}"><img class="photo small" src="${p.url}" alt="Photo ${i + 1}">
    <button type="button" class="round" data-do="dropPhoto" data-id="${p.id}" aria-label="Take photo ${i + 1} away">${icon('x')}</button></div>`)}</div>`}
  ${list.length < MOST && html`<label class="${list.length ? 'quiet' : 'photo-box'}">${icon('camera')}<b>${list.length ? 'Another photo' : 'Add a photo'}</b>
    <input class="unseen" type="file" name="photo" accept="image/*" data-change="addPhoto"></label>`}<span class="why" role="alert"></span></div>`
/** One size: its price, and when it is ready. With more sizes this stands in the lower card. */
function price(d, s, ui) {
  const x = d.sizes[0], hours = d.noticeHours ?? s.noticeHours, known = TIMES.some(([h]) => h === hours) && !ui.otherTime, now = x?.ready ? 'now' : known ? hours : 'other'
  if (!x) return html`${field('from', 'Price on request, from', { value: d.fromTyped ?? money(d.fromPaise), most: 12, hint: 'Buyers see "From". You name the price each time', more: html`inputmode="decimal" placeholder="₹"` })}
    <button type="button" class="plain" data-do="onePrice">${icon('tag')}One fixed price</button>`
  if (d.sizes.length > 1) return ''
  return html`${field(`size.${x.key}.price`, 'Price', { value: x.price, most: 12, more: html`inputmode="decimal" placeholder="₹"` })}
    ${ui.noPrice && html`<button type="button" class="chip" data-do="onRequest">Price on request</button>`}
    ${choose('ready', 'Ready in', [['now', 'It is ready now'], ...TIMES, ['other', 'Another']], now, { redraw: 'ready' })}
    ${now === 'other' && field('days', 'How many days?', { value: Math.ceil(hours / 24), type: 'number', more: html`min="1" max="90" inputmode="numeric"` })}
    ${x.ready && (x.stock != null ? html`<p class="small soft">${count(x.stock, 'piece')} on the shelf now. You change that in your shop, behind the three dots.</p>`
      : field(`size.${x.key}.count`, 'How many are there now?', { value: x.count, most: 5, more: html`inputmode="numeric"`, hint: 'With 0 it is sold out' }))}`
}

export default {
  title: c => c.params.id === 'new' ? 'New item' : c.data?.item?.title, asks: true,
  async load(c) {
    const [shop, items] = await Promise.all([shopOf(c), get(`${api(c)}/items`)]), item = items.find(i => i.id === c.params.id)
    if (!item && c.params.id !== 'new') throw new No('NOT_FOUND', 'This item is no longer there.')
    if (!c.ui.d) { c.ui.d = draft(item, shop, c.query.has('ready')); c.ui.photos = (item?.photos ?? []).map(id => ({ id, url: `${api(c)}/photos/${id}` })) }
    c.ui.open ??= Boolean(item && (item.sizes.length > 1 || item.choices.length))
    return { shop, item }
  },
  view({ data: { shop: s, item }, ui, params }) {
    const d = ui.d
    return html`<form class="page has-foot" data-do="save">${way('Shop', `/${params.shop}/shop`, { from: 'Shop' })}${titled(item ? item.title : 'New item')}<div class="two"><div class="stack">
      <section class="card">${photos(ui.photos)}${field('title', 'Name', { value: d.title, most: 80 })}${price(d, s, ui)}${s.food && choose('foodMark', 'The mark', MARKS, d.foodMark)}
        ${!ui.open && html`<button type="button" class="plain" data-do="open">${icon('plus')}Add colours, sizes and more</button>`}</section>
      ${s.food && allergens(d)}${ui.open && html`${sizes(d, s)}${details(d, s)}${moreOf(d, s)}`}</div>
      <aside class="stack">${asks(d, s, ui)}<section class="card tight">${switched('live', 'Show it on my page', d.live)}</section>
        <div class="foot">${send('Save')}</div>${item && html`<button class="quiet stop" type="button" data-do="remove">${icon('trash')}Delete this item</button>`}</aside></div></form>`
  },
  do: {
    ready: c => { read(c) },
    open: c => { read(c); c.ui.open = true },
    dropPhoto: c => { read(c); taps.dropPhoto(c) },
    async addPhoto(c) {
      try { await taps.addPhoto(c) } catch (err) {
        if (err.code === 'NOT_A_PHOTO') throw new No(err.code, 'This photo does not open here. Take a screenshot of it, and add that.', { field: 'photo' })
        throw err
      }
    },
    moreSize(c) {
      const d = read(c)
      d.sizes.push({ ...fresh(), label: '', points: d.sizes[0]?.points ?? c.data.shop.weights[0].points })
      if (d.sizes.length === 2 && d.sizes[0].label === 'Standard') d.sizes[0].label = ''
    },
    lessSize: c => { const d = read(c); d.sizes = d.sizes.filter(s => s.key !== Number(c.set.key)) },
    onRequest: c => { read(c).sizes = [] }, onePrice: c => { read(c).sizes = [{ ...fresh(), label: 'Standard', points: c.data.shop.weights[0].points }]; c.ui.noPrice = false },
    moreChoice: c => { read(c).choices.push({ ...fresh(), name: '', picks: [fresh(), fresh()] }) },
    lessChoice: c => { const d = read(c); d.choices = d.choices.filter(x => x.key !== Number(c.set.key)) },
    morePick: c => { read(c).choices.find(x => x.key === Number(c.set.key)).picks.push(fresh()) },
    lessPick: c => { for (const x of read(c).choices) x.picks = x.picks.filter(p => p.key !== Number(c.set.key)) },
    remove: c => sure('Delete this item?', 'It leaves your page at once. Orders that are booked already stay as they are.', 'Delete',
      async () => { await del(`${api(c)}/items/${c.params.id}`); await c.go(`/${c.params.shop}/shop`, { replace: true }) }),
    async save(c) {
      const d = read(c), body = bodyOf(c, d)
      await (c.params.id === 'new' ? post(`${api(c)}/items`, body) : put(`${api(c)}/items/${c.params.id}`, body))
      await shopOf(c, true)
      tell(c.params.id !== 'new' ? 'Saved' : d.live ? `${d.title} is in your shop` : 'Saved. Buyers do not see it yet')
      await c.go(c.data.shop.status === 'draft' ? `/${c.params.shop}/open` : `/${c.params.shop}/shop`, { replace: true })
    },
  },
}
const taps = photoTaps(c => `${api(c)}/photos?for=item`, (c, id) => `${api(c)}/photos/${id}/small`)
/** What the server gets. A missing price or number is said at its box. */
function bodyOf(c, d) {
  const s = c.data.shop, n = v => v === '' || v === null || v === undefined ? undefined : Number(v)
  const paise = (v, at) => toPaise(v) || (() => {
    c.ui.noPrice = true
    c.draw()
    throw new No('PRICE', at === 'from' ? 'Type a price above ₹0.' : 'Type a price above ₹0, or choose "Price on request".', { field: at })
  })()
  const counted = x => /^\d{1,5}$/.test(x.count) ? Number(x.count) : (() => { throw new No('COUNT', 'Please write how many are there.', { field: `size.${x.key}.count` }) })()
  return {
    title: d.title, about: d.about || undefined, live: d.live, takesWords: d.takesWords,
    foodMark: d.foodMark ?? undefined, allergens: d.asked ?? d.allergens?.length ? d.allergens : undefined, photos: c.ui.photos.map(p => p.id),
    sizes: d.sizes.map(x => ({ id: x.id, label: x.label || 'Standard', pricePaise: paise(x.price, `size.${x.key}.price`), points: x.ready ? 0 : x.points || 1,
      ...(!x.ready ? { stock: null } : x.stock == null ? { stock: counted(x) } : {}) })),
    fromPaise: d.sizes.length ? undefined : paise(d.fromTyped ?? money(d.fromPaise), 'from'),
    choices: d.choices.map(x => ({ name: x.name, picks: x.picks.map(p => ({ name: p.name, extraPaise: toPaise(p.extra) ?? 0 })) })),
    details: Object.fromEntries(Object.entries(d.details).filter(([, v]) => v)),
    noticeHours: d.noticeHours === s.noticeHours ? undefined : n(d.noticeHours), advancePercent: n(d.advancePercent),
    courierPaise: d.courierTyped === undefined ? d.courierPaise ?? undefined : toPaise(d.courierTyped),
    steps: d.steps, freshDays: d.freshDays, designFirst: d.designFirst,
  }
}

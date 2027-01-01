// The cards behind "Add colours, sizes and more", and what buyers must answer.
import { html, icon } from '../shared/html.js'
import { choose, field, sign } from '../shared/pieces.js'
import { inRupees } from './shop.js'
import { told } from '../buyer/rows.js'

export const ALLERGENS = [['gluten', 'Gluten'], ['milk', 'Milk'], ['egg', 'Egg'], ['nuts', 'Nuts'], ['peanuts', 'Peanuts'], ['soy', 'Soy'], ['sesame', 'Sesame']]
export const MARKS = [['veg', 'Green, vegetarian'], ['egg', 'Brown, with egg'], ['nonveg', 'Brown, with meat']]
const away = (act, key, words) => html`<button class="round" type="button" data-do="${act}" data-key="${key}" aria-label="${words}">${icon('trash')}</button>`
const add = (act, words, key) => html`<button type="button" class="plain" data-do="${act}" ${key && html`data-key="${key}"`}>${icon('plus')}${words}</button>`
const short = w => w.name.split(',')[0]

/** Every size has its own price, and may stand on the shelf. */
export const sizes = (d, s) => html`<section class="card"><h2>What can they choose?</h2><p class="small soft">A size, a weight or a colour with its own price. Up to 20.</p>
  ${d.sizes.length > 1 && d.sizes.map(x => html`<div class="stack part" data-key="size-${x.key}">
    <div class="row low"><div class="grow">${field(`size.${x.key}.label`, 'Size', { value: x.label === 'Standard' ? '' : x.label, most: 40 })}</div>${away('lessSize', x.key, 'Take this size away')}</div>
    <div class="both">${field(`size.${x.key}.price`, 'Price', { value: x.price, most: 12, more: html`inputmode="decimal" placeholder="₹"` })}
      ${x.ready && x.stock == null && field(`size.${x.key}.count`, 'On the shelf', { value: x.count, most: 5, more: html`inputmode="numeric" placeholder="How many?"` })}
      ${x.ready && x.stock != null && html`<div class="field"><span>On the shelf</span><p class="fixed">${x.stock} left</p></div>`}</div>
    <label class="tick"><input type="checkbox" name="size.${x.key}.ready" data-change="ready" ${x.ready ? html`checked` : ''}><span>Ready on the shelf, nothing to make</span></label></div>`)}
  ${d.sizes.length > 0 && add('moreSize', d.sizes.length > 1 ? 'Add a line' : 'Add a size')}
  ${d.sizes.length === 1 && html`<button class="plain" type="button" data-do="onRequest">${icon('tag')}I name a price each time</button>`}</section>`

export const details = (d, s) => html`<section class="card"><h2>What buyers ask about it</h2><p class="small soft">${s.helper.name} answers from here. An empty line goes to you.</p>
  ${s.details.map(x => field(`detail.${x.key}`, x.name, { value: d.details[x.key], hint: x.hint && `Such as: ${x.hint}`, must: false }))}
  ${field('about', 'A few words', { value: d.about, long: true, most: 1000, must: false })}</section>`

export const moreOf = (d, s) => html`<section class="card"><h2>Only you see this</h2>
    ${d.sizes.filter(x => !x.ready).map(x => html`<div data-key="work-${x.key}">${choose(`size.${x.key}.points`, d.sizes.length > 1 && x.label ? `How much of a day does ${x.label} take?` : 'How much of a day does one take?', s.weights.map(w => [w.points, short(w)]), x.points || s.weights[0].points)}</div>`)}
    <p class="small soft">${s.dayIn === 'orders' ? `A day holds ${s.dayHolds} orders.` : `A day holds ${s.dayHolds}. ${s.weights.map(w => `${short(w)} takes ${w.points}`).join(', ')}.`}</p>
    ${s.steps.length > 1 && choose('steps', 'In steps?', s.steps.map(x => [x.steps.join('|'), `${x.name}: ${x.steps.join(', ')}`]), d.steps.join('|'))}</section>
  <section class="card"><h2>For this item only</h2>
    ${field('advance', 'Percent paid first', { value: d.advancePercent, hint: `Empty means as in your shop: ${s.advancePercent}`, type: 'number', more: html`min="25" max="100" inputmode="numeric"`, must: false })}
    ${s.handover.includes('courier') && field('courier', 'Courier, in rupees', { value: d.courierTyped ?? inRupees(d.courierPaise), hint: 'Empty means it cannot be sent. 0 means you pay for it', more: html`inputmode="numeric" placeholder="₹"`, must: false })}</section>`

/** Always open: leaving this out can be dangerous. */
export const allergens = d => html`<section class="card"><fieldset><legend>Contains</legend>
    <div class="wrap">${ALLERGENS.map(([key, words]) => html`<label class="chip"><input type="checkbox" name="allergen.${key}" ${d.allergens?.includes(key) ? html`checked` : ''}>${words}</label>`)}</div></fieldset>
  <label class="tick"><input type="checkbox" name="asked" ${d.asked ?? !!d.allergens?.length ? html`checked` : ''}><span>I have checked this list. It is complete</span></label>
  ${told('needs', 'warning-circle-fill', 'This can save a life', 'Without the tick buyers read that you have not said what it contains.')}</section>`

/** What no order goes through without. */
export const asks = (d, s) => html`<section class="card"><h2>Buyers must answer</h2>
  <label class="line tick">${sign('buyer', 'text-aa')}<span class="grow"><b>The exact words on it</b><small>${s.words.name}</small></span>
    <input class="switch" type="checkbox" name="takesWords" ${d.takesWords ? html`checked` : ''}></label>
  ${d.choices.map(x => html`<div class="stack part" data-key="choice-${x.key}"><div class="row low"><div class="grow">${field(`choice.${x.key}`, 'Question', { value: x.name, most: 40, hint: 'Such as: Which flavour?' })}</div>
      ${away('lessChoice', x.key, 'Take this question away')}</div>
    ${x.picks.map((p, i) => html`<div class="row low" data-key="pick-${p.key}"><div class="grow">${field(`pick.${p.key}.name`, `Answer ${i + 1}`, { value: p.name, most: 40 })}</div>
      <div class="costs">${field(`pick.${p.key}.extra`, 'Costs more', { value: p.extra || '', more: html`inputmode="decimal" placeholder="₹0"` })}</div>${x.picks.length > 2 && away('lessPick', p.key, 'Take this answer away')}</div>`)}
    ${add('morePick', 'Another answer', x.key)}</div>`)}
  <button type="button" class="line" data-do="moreChoice">${sign('tap', 'plus')}<b class="grow">Add a question</b>${icon('caret-right')}</button></section>`

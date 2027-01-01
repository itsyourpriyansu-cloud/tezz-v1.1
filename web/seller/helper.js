// Who helps in this shop: a cat, a lion or a dog, its name, and whether it moves. What it knows stays the same.
import { html, icon } from '../shared/html.js'
import { draw, tell } from '../shared/app.js'
import { put } from '../shared/net.js'
import { note, send } from '../shared/pieces.js'
import { titled, way } from '../buyer/rows.js'
import { pet } from './pet.js'
import { api, keep, shopOf } from './shop.js'

/** The first three names of each, the same as on the server. */
const PETS = { cat: ['Cat', ['Mimi', 'Kittu', 'Zuzu']], lion: ['Lion', ['Raja', 'Leo', 'Bablu']], dog: ['Dog', ['Bruno', 'Golu', 'Tuffy']] }
const offered = name => Object.values(PETS).some(([, names]) => names.includes(name))

export default {
  title: 'Your helper', asks: true,
  async load(c) { const s = await shopOf(c, true), h = s.helper; c.ui.pet ??= h.pet; c.ui.name ??= h.name; c.ui.moves ??= h.moves; return s },
  view({ data: s, ui, params }) {
    const owner = s.role === 'owner', stop = owner ? '' : html`disabled`
    return html`<form class="page has-foot" data-do="save">${way('Settings', `/${params.shop}/settings`, { from: 'Settings' })}${titled('Your helper')}<div class="two"><div class="stack">
      <fieldset class="pets"><legend class="unseen">Which one?</legend>${Object.entries(PETS).map(([k, [words]]) => html`<label class="pet-card ${k}"><input class="unseen" type="radio" name="pet" value="${k}" data-change="pick" ${k === ui.pet ? html`checked` : ''} ${stop}>
        ${pet({ pet: k, moves: ui.moves && k === ui.pet }, k === ui.pet ? 'money' : 'resting')}<b>${k === ui.pet && icon('check-circle-fill')}${words}</b></label>`)}</fieldset>
      <section class="card"><label class="field ${ui.wrong ? 'wrong' : ''}"><span>Name</span><input name="name" required maxlength="40" value="${ui.name}" data-input="typed" autocomplete="off" ${ui.wrong ? html`aria-invalid="true"` : ''} ${stop}>
          <small class="why" role="alert">${ui.wrong && html`${icon('warning-circle')}${ui.wrong}`}</small><small>Up to 12 letters. Only you and your helpers see it.</small></label>
        ${owner && html`<p><b>Or take one of these</b></p><div class="wrap">${PETS[ui.pet][1].map(n => html`<button type="button" class="chip" data-do="take" data-name="${n}" aria-pressed="${String(n === ui.name)}">${n}</button>`)}</div>`}</section></div>
      <div class="stack"><label class="card tick ends"><span class="grow"><b>Moves a little</b><small class="block soft">Blinks, listens and is happy with you</small></span><input class="switch" type="checkbox" role="switch" data-change="moves" ${ui.moves ? html`checked` : ''} ${stop}></label>
        ${note('tap', 'The face and the name change. What it knows stays the same.', 'info-fill')}${owner ? html`<div class="foot">${send('Save', { off: !!ui.wrong || !ui.name.trim() })}</div>` : note('tap', 'Only the owner changes this.', 'lock-simple-fill')}</div></div></form>`
  },
  do: {
    pick: c => { c.ui.pet = c.el.value; if (offered(c.ui.name)) c.ui.name = PETS[c.ui.pet][1][0]; c.ui.wrong = undefined; draw(); document.querySelector('[name=name]').value = c.ui.name },
    take: c => { c.ui.name = c.set.name; c.ui.wrong = undefined; document.querySelector('[name=name]').value = c.ui.name },
    typed: c => { c.ui.name = c.el.value; c.ui.wrong = undefined; draw() }, moves: c => { c.ui.moves = c.el.checked },
    async save(c) {
      try { keep(c.params.shop, await put(`${api(c)}/settings`, { helperPet: c.ui.pet, helperName: c.ui.name.trim(), helperMoves: c.ui.moves })) } catch (err) { if (!/^PET_NAME/.test(err.code)) throw err; c.ui.wrong = err.words; return }
      tell(`${c.ui.name.trim()} is ready to help`)
      await c.go(`/${c.params.shop}/settings`, { replace: true })
    },
  },
}

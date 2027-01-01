// Many items and answers at once: get the shop's own Excel file, fill it in, send it back, look at every change, and only then save.
import { tell } from '../shared/app.js'
import { html, icon, pic } from '../shared/html.js'
import { get, No, post, postFile } from '../shared/net.js'
import { bones, main, pill, sign, sure } from '../shared/pieces.js'
import { ago, count, day } from '../shared/words.js'
import { line, rowOf, titled, told, way } from '../buyer/rows.js'
import { api, shopOf } from './shop.js'

const MOST = 3_000_000, at = c => `${api(c)}/excel`
const input = html`<input class="unseen" type="file" accept=".xlsx" data-change="file">`
const another = words => html`<label class="quiet">${words}${input}</label>`
const feet = (...kids) => html`<div class="foot"><div class="stack">${kids}</div></div>`
const PHOTOS = told('tap', 'image-fill', '', 'Photos are not in the file. Add them later, one tap for each item.')
const SHEETS = [['tap', 'storefront-fill', 'My shop', 'Hours, closed days, what is paid first'], ['needs', 'gift-fill', 'Items and prices', 'Up to 200'],
  ['tap', 'chat-text-fill', 'Shop questions', 'Questions we ask every shop'], ['needs', 'question-fill', 'My own questions', 'The hard ones only your buyers ask']]

/** Every view: [title, left, right]. */
const start = c => ['Add from Excel', html`<section class="card list">
    <a class="line" href="${at(c)}/file" download>${sign('tap', 'download-simple')}
      <span class="grow"><b>1. Get my file</b><small>What you saved is already in it</small></span>${icon('caret-right')}</a>
    ${rowOf(sign('tap', 'pencil-simple'), '2. Fill the yellow boxes', 'In Excel or Google Sheets. An empty box changes nothing')}
    <label class="line">${sign('tap', 'upload-simple')}
      <span class="grow"><b>3. Send my file</b><small>You see every change before it is saved</small></span>${icon('caret-right')}${input}</label></section>
  <section class="card list"><h2>Four sheets</h2>${SHEETS.map(([kind, icon_, title, words]) => rowOf(sign(kind, icon_), title, words))}</section>`,
html`${c.data.last && html`<section class="card list">${undo(`${count(c.data.last.rows, 'change')}, saved ${ago(c.data.last.at)}`)}</section>`}${PHOTOS}${feet(html`<label class="go"><span><b>Send my file</b></span>${input}</label>`)}`]
const undo = words => rowOf(sign('money', 'arrow-counter-clockwise'), 'Undo the last file', words, { tap: 'undo' })
const reading = c => ['Reading your file', html`<section class="card reading"><b class="clip">${c.ui.reading}</b><p class="small soft">Usually a few seconds. Nothing is saved yet.</p>${bones(24, 24, 24)}</section>`,
  feet(html`<button type="button" class="quiet" data-do="drop">Stop</button>`)]
const unread = c => ['Check your file', told('stop', 'warning-circle-fill', 'We cannot read this file', c.ui.no),
  html`${PHOTOS}${feet(html`<a class="go" href="${at(c)}/file" download><span><b>Get my Excel file</b></span></a>`, another('Choose another file'))}`]

const change = (c, x) => html`<li class="file-row" data-key="${x.code}"><label class="tick"><input type="checkbox" data-change="skip" data-redraw data-code="${x.code}" ${c.ui.skip.has(x.code) ? '' : html`checked`}>
  <span class="grow"><b>${x.what}</b> ${x.isNew ? pill('money', 'New') : ''}
    ${x.fields.map(f => html`<small class="said-out">${f.label !== x.what && `${f.label}: `}${f.from && html`<s>${f.from}</s> `}<b>${f.to || 'Empty'}</b></small>`)}</span></label></li>`
const wrong = list => html`<section class="card" id="wrong"><h2>${count(list.length, 'box needs', 'boxes need')} a look</h2><p class="small soft">These rows are left out. Repair them in the file and send it again, now or later.</p>
  <ul class="list">${list.map((p, i) => html`<li class="stack close" data-key="p${i}"><b>${p.sheet.replace(/^\d\. /, '')}${p.row && `, row ${p.row}`}</b><p class="small">${p.box && `${p.box}: `}${p.words}</p></li>`)}</ul></section>`
function looked(c) {
  const { found: f, skip } = c.ui, sheets = [...new Set(f.changes.map(x => x.sheet))]
  const n = f.changes.filter(x => !skip.has(x.code)).length, old = f.made && Date.now() - new Date(f.made) > 86_400_000, fresh = f.changes.filter(x => x.isNew).length
  return ['Check your file', html`<section class="card">${rowOf(sign('money', 'file-xls'), c.ui.name, f.made ? `You got it ${day(f.made).replace('Today', 'today')}` : 'Read just now')}<hr>
      <dl class="sum">${line('New', fresh, 'total')}${line('Changed', f.changes.length - fresh, 'total')}${f.problems.length > 0 && line('Need a look', f.problems.length, 'total')}</dl></section>
    ${old && told('needs', 'warning-circle-fill', 'This file is from another day', 'If you changed something in the app since, please look at the old and the new words.')}
    ${f.problems.length > 0 && wrong(f.problems)}
    ${sheets.map(s => html`<section class="card" data-key="${s}"><h2>${s.replace(/^\d\. /, '')}</h2><ul class="list">${f.changes.filter(x => x.sheet === s).map(x => change(c, x))}</ul></section>`)}
    ${!f.changes.length && told('money', 'check-circle-fill', '', f.problems.length ? 'Nothing else would change.' : 'Everything in this file is in your shop already. Nothing would change.')}`,
  html`${PHOTOS}${feet(f.changes.length > 0 && main(n ? `Save ${count(n, 'change')}` : 'Nothing is ticked', { do: 'save', off: !n }), another('Choose another file'))}`]
}
const done = c => ['All is in', html`<section class="card nothing">${pic('done')}<div><h2>${count(c.ui.done.saved, 'change')} ${c.ui.done.saved === 1 ? 'is' : 'are'} in your shop</h2><p class="small soft">${c.data.helper} uses them from now on</p></div></section>
    ${c.ui.done.problems.length > 0 && wrong(c.ui.done.problems)}<section class="card list">${undo('Puts all back, except what you changed after')}</section>`,
feet(html`<a class="go" href="/${c.params.shop}/shop"><span><b>See my shop</b></span></a>`)]

/** Looks at the file. Nothing is saved by this. A file that was stopped meanwhile says nothing more. */
async function look(c, file, name) {
  const turn = c.ui.turn = {}
  Object.assign(c.ui, { found: undefined, done: undefined, no: undefined, reading: name })
  c.draw()
  try {
    const found = await postFile(`${at(c)}/look`, file)
    if (c.ui.turn === turn) Object.assign(c.ui, { found, file, name, skip: new Set() })
  } catch (err) {
    if (c.ui.turn !== turn) return
    if (err.code === 'OFFLINE' || !err.words) throw err
    c.ui.no = err.words
  } finally { if (c.ui.turn === turn) c.ui.reading = undefined }
  scrollTo(0, 0)
}

export default {
  title: 'Add from Excel',
  ui: () => ({ skip: new Set() }),
  async load(c) {
    const shop = await shopOf(c)
    if (shop.role !== 'owner') throw new No('OWNER_ONLY', 'Only the owner of the shop can do this.')
    return { ...await get(at(c)), helper: shop.helper.name }
  },
  view(c) {
    const { reading: r, found, no, done: d } = c.ui, [title, left, right] = (r ? reading : found ? looked : no ? unread : d ? done : start)(c), shop = `/${c.params.shop}/shop`
    return html`<div class="page has-foot">${way('Shop', shop, { from: 'Shop', ...r || found || no || d ? { tap: 'drop' } : {} })}${titled(title)}<div class="two"><div class="stack">${left}</div><div class="stack">${right}</div></div></div>`
  },
  do: {
    async file(c) {
      // Read at once: a file that is saved again meanwhile could not be read a second time.
      const chosen = c.el.files[0], file = chosen && chosen.size <= MOST ? await chosen.arrayBuffer() : undefined
      c.el.value = ''
      if (!chosen) return
      if (!file) throw new No('TOO_BIG', 'This file is too large. Please use the one you got from here.')
      await look(c, file, chosen.name)
    },
    skip(c) { const s = c.ui.skip; s.has(c.set.code) ? s.delete(c.set.code) : s.add(c.set.code) },
    drop(c) { Object.assign(c.ui, { turn: undefined, reading: undefined, found: undefined, no: undefined, done: undefined }) },
    async save(c) {
      const { found, file, name, skip } = c.ui
      try {
        const { saved } = await postFile(`${at(c)}/save?seen=${found.seen}&skip=${encodeURIComponent([...skip, ...found.refused].join(','))}`, file)
        Object.assign(c.ui, { found: undefined, done: { saved, problems: found.problems } })
        await shopOf(c, true)
        await c.reload()
        scrollTo(0, 0)
      } catch (err) {
        if (err.code === 'CHECK_AGAIN') await look(c, file, name)
        throw err
      }
    },
    undo: c => sure('Undo this file?', 'Everything it changed goes back to how it was. What you changed in the app after it stays.', 'Undo this file', async () => {
      const { back, left } = await post(`${at(c)}/undo`)
      c.ui.done = undefined
      await shopOf(c, true)
      tell(left ? `${count(back, 'change')} taken back. ${left} stayed, because you changed them since.` : `${count(back, 'change')} taken back`)
      await c.reload()
    }),
  },
}

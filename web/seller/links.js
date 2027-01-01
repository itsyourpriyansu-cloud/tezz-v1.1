// The links of the shop, and a picture of the link for the counter, a box or a bill.
import { html, icon } from '../shared/html.js'
import { tell } from '../shared/app.js'
import { copy, sign } from '../shared/pieces.js'
import { qr } from '../shared/qr.js'
import { rowOf, titled, told, way } from '../buyer/rows.js'
import { shopOf } from './shop.js'

const SIZE = 1024
/** Draws the same squares big, so the file is sharp on paper. */
async function save(c) {
  const q = qr(c.data.link), el = document.createElement('canvas'), d = el.getContext('2d'), one = Math.floor(SIZE / q.size)
  el.width = el.height = one * q.size
  d.fillStyle = '#fff'; d.fillRect(0, 0, el.width, el.height)
  d.fillStyle = '#000'; d.scale(one, one); d.fill(new Path2D(q.path))
  const file = URL.createObjectURL(await new Promise(done => el.toBlob(done, 'image/png')))
  Object.assign(document.createElement('a'), { href: file, download: `${c.data.handle}-link.png` }).click()
  setTimeout(() => URL.revokeObjectURL(file), 10_000)
}
const row = (mark, title, words, copied) => html`<div class="line">${mark}<span class="grow"><b>${title}</b><small>${words}</small></span><button type="button" class="plain does" data-do="copy" data-words="${copied}" aria-label="Copy, ${title}">Copy</button></div>`
export default {
  title: 'Links',
  load: c => shopOf(c, true),
  view({ data: s, params }) {
    const q = qr(s.link), plain = s.link.replace(/^https?:\/\//, ''), hello = `Hello! You can see everything from ${s.name} and order here: ${s.link}`
    return html`<div class="page">${way('Settings', `/${params.shop}/settings`, { from: 'Settings' })}${titled('Links')}<div class="two"><div class="stack">
        <section class="card list">${row(sign('tap', 'storefront-fill'), 'Your page', plain, s.link)}
          ${row(sign('buyer', 'instagram-logo-fill'), 'For your Instagram profile', 'Edit your profile, then Links, then add it', s.link)}
          ${row(sign('money', 'whatsapp-logo-fill'), 'A greeting for WhatsApp', hello, hello)}
          <a class="line" href="https://wa.me/?text=${encodeURIComponent(hello)}" target="_blank" rel="noopener noreferrer">
            ${sign('money', 'paper-plane-tilt-fill')}<span class="grow"><b>Send it in WhatsApp</b><small>To a person or your status</small></span>${icon('caret-right')}</a></section>
        ${s.role === 'owner' && html`<section class="card list">${rowOf(sign('tap', 'link-simple'), 'Your own domain', 'If you have bought one', { to: `/${params.shop}/domain` })}</section>`}</div>
      <div class="stack"><section class="card"><h2>A picture to scan</h2>
          <svg class="qr" viewBox="0 0 ${q.size} ${q.size}" role="img" aria-label="Code to scan. It opens ${plain}"><path d="${q.path}"/></svg>
          <p class="small soft middle">For your counter, a box or a bill</p>
          <div class="both"><button type="button" class="quiet" data-do="save">Save it</button>
            <button type="button" class="quiet" data-do="print">${icon('printer')}Print it</button></div></section>
        ${told('tap', 'lock-simple-fill', '', 'Everybody can open these. Your address is not on your page. Buyers get it from us after they pay.')}</div></div></div>`
  },
  do: { copy: c => copy(c.set.words, tell), save, print: () => print() },
}

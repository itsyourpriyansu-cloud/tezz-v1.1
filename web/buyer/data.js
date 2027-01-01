// What we keep about a person: see it, download it, delete it. And the public page that says how.
import { html, pic } from '../shared/html.js'
import { openSheet } from '../shared/app.js'
import { get, post } from '../shared/net.js'
import { main, sign } from '../shared/pieces.js'
import { count } from '../shared/words.js'
import { codeField } from './code-field.js'
import { line, nothing, rowOf, titled, told, way } from './parts.js'
import { forgetMe } from './store.js'

const WHY = {
  unpaid: 'is not paid yet. It ends by itself after 30 minutes', running: 'is still open', checking: 'has a payment that the shop is still looking for',
  back: 'has money that still goes back to you', late: 'may still get a payment from your bank. That is clear within 7 days',
}
const GOES = html`<h2>What goes at once</h2><ul class="stack"><li>Your name, your number and your address.</li><li>All talks and photos in this app.</li><li>What you wrote to an order, prices you asked for, reviews, and saved items.</li>
  <li>All your private links. They open nothing any more.</li></ul>`
const STAYS = html`<h2>What stays</h2><p>A shop has to keep its bills by law. So the order number, the things, the day, the price and the payment stay with the shop, without your name and number.</p>
  <p class="small soft">Our safety copies still have everything for up to 30 days. Then they are gone too.</p>`

const SAFE = ['We do not sell your data', 'Your messages train no shared AI']
const KEPT = html`<section class="card"><h2>What is kept</h2><dl class="sum plain-sum">${line('Orders', 'Name, phone, what you ordered')}${line('Messages', 'Until you delete them')}
  ${line('Address', 'Only for a courier')}${line('Card or UPI', 'Never. Only the bank sees it')}</dl></section>`
const BACK = html`<section class="card"><h2>Take a message back</h2><p>Delete it in Instagram, Facebook or WhatsApp. It is then deleted here too, with its photos.</p></section>`
const NEVER = html`<section class="card list"><h2>What never happens</h2>${SAFE.map(words => rowOf(sign('money', 'shield-check-fill'), words))}</section>`

const publicPage = done => html`<div class="page narrow">${way('TheZeroApp', '/')}${titled('Delete my data')}
  ${done ? nothing(pic('done'), 'Your data is gone.', { soft: 'If you order again with this number, you begin as somebody new.' }) : html`
  <section class="card"><h2>How to do it</h2><ol class="stack numbered"><li>Sign in with the number you ordered or wrote with. We send a code to it.</li>
    <li>Open "Your data". There you can also download everything first.</li>
    <li>Tap "Delete everything". We send one more code, so nobody else can do it with your phone.</li></ol><a class="go" href="/account/data"><span><b>Go to your data</b></span></a></section>`}
  <section class="card">${GOES}</section><section class="card">${STAYS}</section>
  <section class="card"><h2>When you have to wait</h2><p>While an order is open, or money still goes back to you, nothing is deleted. Otherwise your order or your money would be lost.</p></section>
  <section class="card"><h2>Did you write on Instagram or Facebook?</h2><p>A talk there has no phone number, so this page cannot find it. Please write to the shop there. What stands in those apps themselves, you delete there.</p></section></div>`

const whatGoes = c => openSheet({ title: 'Delete everything?', view: () => html`<div class="stack">${GOES}${STAYS}${c.data.works && html`<p>You also work in a shop here. That sign-in stays. Only what you have as a buyer goes.</p>`}
  ${main('Send me a code', { do: 'askCode' })}<button type="button" class="quiet" data-do="close">Keep it</button></div>` })
async function askCode() {
  const { sentTo, ask } = await post('/api/my-data/code')
  openSheet({
    title: 'Delete everything?', view: () => html`<form class="stack" data-do="forget"><p>This cannot be taken back.</p>${codeField('The code from WhatsApp', `Sent to the number ending in ${sentTo}.`)}
      <div class="both"><button type="button" class="quiet" data-do="close">Keep it</button><button class="go red"><span><b>Delete it</b></span></button></div></form>`,
    do: { forget: async x => { await post('/api/my-data/delete', { ask, code: x.values.code }); forgetMe(); await x.go('/delete-data?done', { replace: true }) } },
  })
}
const open = c => c.path.startsWith('/delete-data')
export default {
  title: c => open(c) ? 'Delete my data' : 'Your data',
  load: c => open(c) ? {} : get('/api/my-data'),
  view(c) {
    if (open(c)) return publicPage(c.query.has('done'))
    const d = c.data
    return html`<div class="page"><div class="two parted"><div class="stack rest">${way('TheZeroApp', '/account', { from: 'Account' })}${titled('Your data')}${KEPT}
        ${d.shops.length > 0 && html`<section class="card"><h2>${count(d.shops.length, 'shop knows', 'shops know')} you</h2><p>${d.shops.join(', ')}. Each sees only what you did there.</p></section>`}${BACK}</div>
      <aside class="stack">${NEVER}
        <section class="card list"><a class="line" href="/api/my-data/file" download="my-data.txt">${sign('tap', 'download-simple')}
            <span class="grow"><b>Download everything</b><small>One file that you can read</small></span></a>
          ${d.waits.length === 0 && rowOf(sign('stop', 'trash'), 'Delete everything', 'We send a code first', { tap: 'whatGoes' })}</section>
        ${d.waits.length > 0 && html`${told('needs', 'clock-fill', 'Open orders are finished first', 'Then you can delete everything here.')}
          <section class="card list">${d.waits.map(w => rowOf(sign('needs', 'receipt-fill'), `${w.ref}, ${w.shop}`, `It ${WHY[w.why]}.`, { to: '/orders' }))}</section>`}</aside></div></div>`
  },
  do: { whatGoes, askCode },
}

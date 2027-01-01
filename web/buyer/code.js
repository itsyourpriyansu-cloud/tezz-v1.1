// "I have a code": typing it, and why it does not count.
import { html, icon } from '../shared/html.js'
import { openSheet } from '../shared/app.js'
import { send } from '../shared/pieces.js'
import { count, day, rupees } from '../shared/words.js'
import { askPrice, store } from './bagged.js'
import { codeCard, offerLine } from './bag.js'
import { line, strip } from './parts.js'
import { at, readBag } from './store.js'

const on = d => day(d, { near: false })
/** Why a code does not count. `n`: what the server says, with what the bag costs. */
export const NO_CODE = {
  unknown: (n, s) => `${s.name} has no such code. Look at each letter once more.`, over: n => n.until ? `This code ended on ${on(n.until)}.` : 'This code is over.', early: n => `This code starts on ${on(n.from)}.`,
  small: n => `It works from ${rupees(n.leastPaise)}. Your bag is ${rupees(n.bagPaise)}.`, items: n => n.only?.length ? `It is only for ${n.only.join(' and ')}. There is none in your bag.` : 'It is not for the things in your bag.',
  used: () => 'Your number has used this code already.', gone: n => n.mostTimes ? `All ${n.mostTimes} are used.` : 'All of them are used.', courier: () => 'It is for orders by courier. You choose that on the next page.',
  less: (n, s, price) => `${n.code} would save ${rupees(n.wouldSavePaise)}. One offer for each order, so we kept the better one`,
  tries: n => `That were ${count(5, 'try', 'tries')}. Please wait ${count(n.minutes ?? 10, 'minute')}, or ask the shop.`,
}
const clean = v => (v ?? '').toUpperCase().replace(/[\s-]/g, '')
function view({ ui }, page) {
  const { shop: s } = page.data, { price, no } = ui, back = html`<button type="button" class="quiet" data-do="close">Go on without it</button>`
  if (price?.code) return html`${codeCard(price)}<section class="card"><dl class="sum small">${line('Before', rupees(readBag(s).paise))}${offerLine(price)}</dl><hr><dl class="sum">${line('Total', rupees(price.totalPaise), 'total')}${line('To pay now', rupees(price.advancePaise), 'total now')}</dl></section>
    <button type="button" class="go" data-do="close"><span><b>Back to my bag</b></span></button>`
  if (no?.why === 'less') return html`${strip('money', `You already save ${rupees(price.savedPaise)}`, NO_CODE.less(no, s, price))}<button type="button" class="go" data-do="close"><span><b>Keep ${rupees(price.savedPaise)} off</b></span></button>
    <button type="button" class="quiet" data-do="again">Type another code</button>`
  return html`<form class="stack code-form" data-do="use">${!no && html`<p>Type it as the shop wrote it. Small or big letters are the same.</p>`}
    <label class="field"><span class="unseen">Your code</span><input name="code" autofocus class="${no ? '' : 'strong'}" value="${ui.typed ?? ''}" maxlength="20" autocapitalize="characters" autocomplete="off" spellcheck="false" data-input="typing" ${no ? html`aria-invalid="true"` : ''}>
      <span class="why" role="alert">${no && html`${icon('warning-circle')}${NO_CODE[no.why](no, s)}`}</span></label>
    ${no?.why === 'tries' ? html`<a class="go" href="${at(s, '/ask?chat=1')}"><span><b>Ask ${s.name}</b></span></a>` : send('Use it', { off: !!no || !clean(ui.typed) })}${back}</form>`
}
/** The sheet. `page`: the page behind it, whose price it changes. */
export function openCode(page) {
  openSheet({
    title: 'Your code', ui: {}, view: c => view(c, page),
    do: {
      typing: c => { c.ui.typed = c.el.value; c.ui.no = undefined; c.draw() },
      again: c => { c.ui.no = c.ui.price = undefined; c.ui.typed = '' },
      async use(c) {
        const { shop } = page.data, bag = readBag(shop), code = clean(c.values.code)
        c.ui.typed = c.values.code
        try {
          const price = await askPrice(shop, bag, code)
          c.ui.price = price
          c.ui.no = price.no && { ...price.no, bagPaise: bag.paise }
          if (!price.no) { store(shop, { code }); c.data.price = page.data.price = price }
        } catch (err) { if (err.code !== 'TOO_MANY_TRIES') throw err; c.ui.no = { why: 'tries', minutes: err.more.waitMinutes } }
      },
      async noCode(c) { store(page.data.shop, { code: undefined }); c.closeSheet(); await c.reload() },
    },
  })
}

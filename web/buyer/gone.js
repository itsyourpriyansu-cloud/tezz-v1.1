// A page that cannot be shown: it is not here, the shop is closed, there is no internet, or the fault is ours. One card with the way out.
import { html, icon, pic } from '../shared/html.js'
import { go } from '../shared/app.js'
import { No } from '../shared/net.js'
import { sign } from '../shared/pieces.js'
import { nothing, rowOf, way } from './parts.js'
import { at, lastShop, ours, own } from './store.js'

const again = html`<button type="button" class="quiet" data-do="afresh">Try again</button>`, to = (path, words) => html`<a class="quiet" href="${path}">${words}</a>`
const isLost = e => [404, 410].includes(e.more.status) || e.code === 'NOT_FOUND'
function card(e) {
  if (e.code === 'OFFLINE') return nothing(pic('offline'), 'No internet.', { soft: 'Your bag and your messages are kept on this phone.', button: again })
  if (e.more.closed) return nothing(pic('shop'), 'This shop is not open any more.',
    { soft: 'If you have an order here, it stays, and the shop still finishes it.', button: to(ours('/orders'), 'See your orders') })
  if (e.code === 'ITEM_NOT_FOUND') return nothing(pic('tag'), e.words, { button: lastShop() && to(at(lastShop()), 'Back to the shop') })
  if (isLost(e)) return nothing(pic('broken-link'), 'This page is not here.',
    { soft: 'The link may be old, or one letter is wrong. Ask the shop to send it again.', button: own ? to('/', 'To the shop') : to('/account/shops', 'Your shops') })
  if (e.more.status >= 500 || e.code === 'SOMETHING_BROKE') return nothing(pic('repair'), 'Something broke on our side.',
    { soft: 'We were told by ourselves. Your order and your money are safe.', button: again })
  return nothing(pic('clock'), e.words, { button: again })
}
const view = c => { const e = c.data.broken; return html`<div class="page narrow">${way('TheZeroApp', true)}<h1 class="unseen">${e.words}</h1>${card(e)}
  ${isLost(e) && !e.more.closed && html`<section class="card list">${rowOf(sign('tap', 'receipt-fill'), 'Find my order', 'With your phone and order number', { to: ours('/orders/find') })}</section>`}</div>` }
const isBroken = c => Boolean(c.data?.broken), afresh = c => go(c.path, { replace: true })

/** The same page, but when it cannot open, this card stands there instead. */
export const safe = page => async () => {
  const p = (await page()).default
  return { default: { ...p,
    async load(c) {
      try { return await p.load?.(c) } catch (err) {
        // What stands there already stays, unless the answer is about the thing itself. The rest of that is done in app.js.
        if (!(err instanceof No) || err.code === 'LOGIN_NEEDED' || (c.data && !isBroken(c) && !isLost(err))) throw err
        return { broken: err }
      }
    },
    title: c => isBroken(c) ? '' : typeof p.title === 'function' ? p.title(c) : p.title,
    view: c => isBroken(c) ? view(c) : p.view(c),
    live(c, news) {
      if (!isBroken(c)) return p.live?.(c, news)
      const on = () => afresh(c)
      addEventListener('online', on)
      return () => removeEventListener('online', on)
    },
    do: { ...p.do, afresh },
  } }
}
/** Any address that we do not know. */
export default { title: '', load: () => ({ broken: new No('NOT_FOUND', 'This page is not here.') }), view, do: { afresh } }

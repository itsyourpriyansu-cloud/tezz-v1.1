// Orders, from the bag to the handover.
import { day, uuid } from '../../core/input.ts'
import { limit } from '../../core/limits.ts'
import { openLink } from '../../core/links.ts'
import { privateLink } from '../../core/secret.ts'
import { settings } from '../../core/settings.ts'
import { anyone, type Call, member, person, type Route, withPhoto } from '../../http/route.ts'
import { openBill } from '../money/index.ts'
import { openPrivate, savePhoto } from '../photos/index.ts'
import { findShop } from '../shops/index.ts'
import * as buyer from './buyer.ts'
import { daysForBag, daysForPrice, setBusyDays, setDay } from './days.ts'
import { buyerPage, saveAllFirst, saveNote } from './customer.ts'
import * as deal from './deal.ts'
import { mayOpenPhoto, orderPage } from './page.ts'
import { checkout, priceOfBag } from './place.ts'
import * as quotes from './quotes.ts'
import * as seller from './seller.ts'
import { todayPage } from './today.ts'

export { runTimers } from './clock.ts'
export { LIVE } from './page.ts'
export { setDay } from './days.ts'
export { askDate } from './deal.ts'
export { step } from './seller.ts'
export { todayPage } from './today.ts'
export { customer, readAddress } from './place.ts'

const id = (c: Call) => uuid(c.params.id, 'id')
async function bill(c: Call) {
  const l = await openLink('order', c.params.link)
  return openBill(l.storeId, l.id, `${settings.buyerSite}/o/${privateLink('order', l.id)}`)
}
/** A photo from somebody we do not know, for a wish or a problem. It goes by itself after 30 days if nothing uses it. */
const strangerPhoto = withPhoto(anyone('buyer', 'POST', '/api/shop/:shop/photos', async c => savePhoto((await findShop(c.params.shop)).id, 'order', c.raw)), async c => {
  await findShop(c.params.shop)
  await limit(`photo-ip:${c.ip}`, 40, 60)
})

export const routes: Route[] = [
  anyone('buyer', 'GET', '/api/shop/:shop/days', c => daysForBag(c.params.shop, c.query)),
  anyone('buyer', 'POST', '/api/shop/:shop/price', priceOfBag),
  anyone('buyer', 'POST', '/api/shop/:shop/orders', checkout),
  anyone('buyer', 'POST', '/api/shop/:shop/prices', quotes.ask),
  strangerPhoto,
  anyone('buyer', 'GET', '/api/q/:link', c => quotes.quotePage(c.params.link)),
  anyone('buyer', 'GET', '/api/q/:link/days', c => daysForPrice(c.params.link, c.query)),
  anyone('buyer', 'POST', '/api/q/:link/yes', quotes.accept),
  anyone('buyer', 'POST', '/api/q/:link/no', quotes.refuse),

  anyone('buyer', 'GET', '/api/o/:link', c => orderPage(c.params.link)),
  anyone('buyer', 'GET', '/api/o/:link/photos/:id', async c => openPrivate(await mayOpenPhoto(c.params.link, id(c)), id(c))),
  anyone('buyer', 'POST', '/api/o/:link/bill', bill),
  anyone('buyer', 'POST', '/api/o/:link/cancel', buyer.cancel),
  anyone('buyer', 'POST', '/api/o/:link/change', buyer.change),
  anyone('buyer', 'POST', '/api/o/:link/date', buyer.answerDate),
  anyone('buyer', 'POST', '/api/o/:link/price', buyer.answerPrice),
  anyone('buyer', 'POST', '/api/o/:link/design', buyer.answerDesign),
  anyone('buyer', 'POST', '/api/o/:link/all-right', buyer.allRight),
  anyone('buyer', 'POST', '/api/o/:link/report', buyer.report),
  anyone('buyer', 'POST', '/api/o/:link/review', buyer.review),
  anyone('buyer', 'POST', '/api/o/:link/updates/code', buyer.askUpdates),
  anyone('buyer', 'POST', '/api/o/:link/updates', buyer.allowUpdates),
  anyone('buyer', 'DELETE', '/api/o/:link/updates', buyer.stopUpdates),
  anyone('buyer', 'POST', '/api/lost-link', buyer.lostLink),
  person('buyer', 'GET', '/api/my-orders', c => buyer.myOrders(c.person)),

  member('see_shop', 'GET', '/today', c => todayPage(c.me)),
  member('see_shop', 'GET', '/orders', c => seller.list(c.me, c.query)),
  member('see_shop', 'GET', '/orders/:id', c => seller.show(c.me, id(c))),
  member('move_orders', 'POST', '/orders/:id/step', c => seller.step(c.me, id(c), c.body)),
  member('move_orders', 'POST', '/orders/:id/design', c => seller.showDesign(c.me, id(c), c.body)),
  member('move_orders', 'POST', '/orders/:id/hand-over', c => seller.handOver(c.me, id(c), c.body)),
  member('move_orders', 'POST', '/orders/:id/change', c => deal.answerChange(c.me, id(c), c.body)),
  member('ask_date', 'POST', '/orders/:id/date', c => deal.askDate(c.me, id(c), c.body)),
  member('ask_date', 'DELETE', '/orders/:id/date', c => deal.dropDate(c.me, id(c))),
  member('handle_money', 'POST', '/orders/:id/cash', c => seller.cash(c.me, id(c), c.body)),
  member('change_deal', 'POST', '/orders/:id/price', c => deal.askPrice(c.me, id(c), c.body)),
  member('change_deal', 'POST', '/orders/:id/cancel', c => deal.cancel(c.me, id(c), c.body)),
  member('change_deal', 'POST', '/orders/:id/not-collected', c => deal.notCollected(c.me, id(c), c.body)),
  member('handle_money', 'POST', '/payments/:id/back', c => deal.partBack(c.me, id(c), c.body)),
  member('reply', 'POST', '/orders/:id/review', c => seller.replyReview(c.me, id(c), c.body)),
  member('see_shop', 'GET', '/prices', c => quotes.quotes(c.me)),
  member('see_shop', 'GET', '/prices/:id', c => quotes.quote(c.me, id(c))),
  member('change_deal', 'POST', '/prices/:id', c => quotes.sendPrice(c.me, id(c), c.body)),
  member('change_deal', 'DELETE', '/prices/:id', c => quotes.noPrice(c.me, id(c))),
  member('see_shop', 'GET', '/buyers/:id', c => buyerPage(c.me, id(c))),
  member('reply', 'PUT', '/buyers/:id/note', c => saveNote(c.me, id(c), c.body)),
  member('change_deal', 'PUT', '/buyers/:id/all-first', c => saveAllFirst(c.me, id(c), c.body)),
  member('edit_shop', 'PUT', '/busy-days', c => setBusyDays(c.me, c.body)),
  member('edit_shop', 'PUT', '/days/:day', c => setDay(c.me, day(c.params.day), c.body)),
]

// What a shop sells: items with sizes, choices and ready boxes, for the seller and on the shop page.
import { anyone, member, type Route } from '../../http/route.ts'
import { uuid } from '../../core/input.ts'
import { shopPage } from './page.ts'
import { deleteItem, sellerItems, saveItem, setStock } from './save.ts'

export { type Choice, type Item, itemRows, type Size } from './read.ts'
export { deleteItemIn, saveItemIn, setStock } from './save.ts'
export { shopHead } from './page.ts'

export const routes: Route[] = [
  anyone('buyer', 'GET', '/api/shop/:shop', c => shopPage(c.params.shop)),
  member('see_shop', 'GET', '/items', c => sellerItems(c.me)),
  member('edit_shop', 'POST', '/items', c => saveItem(c.me, null, c.body)),
  member('edit_shop', 'PUT', '/items/:id', c => saveItem(c.me, uuid(c.params.id, 'id'), c.body)),
  member('edit_shop', 'DELETE', '/items/:id', c => deleteItem(c.me, uuid(c.params.id, 'id'))),
  // A helper counts the boxes on the shelf, too.
  member('move_orders', 'PUT', '/sizes/:id/stock', c => setStock(c.me, uuid(c.params.id, 'id'), c.body)),
]

// The work plan: what is made on which day, by whom it can wait, and the seller's own list.
import { uuid } from '../../core/input.ts'
import { member, type Route } from '../../http/route.ts'
import { move, pin, tick, tryMove, undo } from './move.ts'
import { addTask, doneTask, plan } from './read.ts'

export { planWork } from './make.ts'

const id = (c: { params: Record<string, string> }) => uuid(c.params.id, 'id')
export const routes: Route[] = [
  member('see_shop', 'GET', '/plan', c => plan(c.me, c.query)),
  member('move_orders', 'POST', '/plan/:id/try', c => tryMove(c.me, id(c), c.body)),
  member('move_orders', 'POST', '/plan/:id/move', c => move(c.me, id(c), c.body)),
  member('move_orders', 'POST', '/plan/:id/pin', c => pin(c.me, id(c), c.body)),
  member('move_orders', 'POST', '/plan/:id/done', c => tick(c.me, id(c), c.body)),
  member('move_orders', 'POST', '/plan/undo', c => undo(c.me)),
  member('see_shop', 'POST', '/tasks', c => addTask(c.me, c.body)),
  member('see_shop', 'POST', '/tasks/:id/done', c => doneTask(c.me, id(c), c.body)),
]

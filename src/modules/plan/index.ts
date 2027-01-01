// The work plan: what is made on which day, by whom it can wait, and the seller's own list.
import { day, uuid } from '../../core/input.ts'
import { member, type Route } from '../../http/route.ts'
import { kitchen } from './kitchen.ts'
import { move, pin, tick, tryDay, tryMove, undo } from './move.ts'
import { plan, planMonth } from './read.ts'
import { addTask, changeTask, doneTask, dropTask, keepTask } from './tasks.ts'

export { planWork } from './make.ts'
export { emptyDay } from './move.ts'
export { COMES } from './read.ts'
export { move, planNumber, tryMove, undo as undoMove } from './move.ts'
export { plan } from './read.ts'
export { addTask, changeTask, doneTask, dropTask } from './tasks.ts'
export { hiddenHours, moveTasks, remindTasks, tasksOf } from './tasks.ts'

const id = (c: { params: Record<string, string> }) => uuid(c.params.id, 'id')
export const routes: Route[] = [
  member('see_shop', 'GET', '/plan', c => plan(c.me, c.query)),
  member('see_shop', 'GET', '/plan/month', c => planMonth(c.me, c.query)),
  member('see_shop', 'GET', '/kitchen', c => kitchen(c.me, c.query)),
  member('edit_shop', 'POST', '/days/:day/try', c => tryDay(c.me, day(c.params.day), c.body)),
  member('move_orders', 'POST', '/plan/:id/try', c => tryMove(c.me, id(c), c.body)),
  member('move_orders', 'POST', '/plan/:id/move', c => move(c.me, id(c), c.body)),
  member('move_orders', 'POST', '/plan/:id/pin', c => pin(c.me, id(c), c.body)),
  member('move_orders', 'POST', '/plan/:id/done', c => tick(c.me, id(c), c.body)),
  member('move_orders', 'POST', '/plan/undo', c => undo(c.me)),
  member('see_shop', 'POST', '/tasks', c => addTask(c.me, c.body)),
  member('see_shop', 'PUT', '/tasks/:id', c => changeTask(c.me, id(c), c.body)),
  member('see_shop', 'DELETE', '/tasks/:id', c => dropTask(c.me, id(c), c.query)),
  member('see_shop', 'POST', '/tasks/:id/done', c => doneTask(c.me, id(c), c.body)),
  member('see_shop', 'POST', '/tasks/:id/keep', c => keepTask(c.me, id(c))),
]

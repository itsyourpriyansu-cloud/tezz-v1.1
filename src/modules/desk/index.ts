// Our own desk, for the people who run TheZeroApp. What is stuck, the shops, the system and the log. Never a whole talk, never money to another place.
import { uuid } from '../../core/input.ts'
import { desk, member, type Route } from '../../http/route.ts'
import { onDanger, onItem, onPerson, onShop, phoneOf, problemSeen, readDanger, refundAgain, turn, wrongSeen } from './act.ts'
import { home, log, numbers, order, self, shop, shops, stuck, us, wrong } from './look.ts'
import { system } from './system.ts'
import { tellWrong } from './wrong.ts'

export const routes: Route[] = [
  desk('look', 'GET', '/api/me', c => self(c.person)),
  desk('look', 'GET', '/api/home', home),
  desk('look', 'GET', '/api/stuck', stuck),
  desk('act', 'POST', '/api/danger/:id/read', c => readDanger(c.person, uuid(c.params.id, 'id'))),
  desk('act', 'POST', '/api/danger/:id', c => onDanger(c.person, uuid(c.params.id, 'id'), c.body)),
  desk('act', 'POST', '/api/refunds/again', c => refundAgain(c.person, c.body)),
  desk('look', 'GET', '/api/shops', shops),
  desk('look', 'GET', '/api/shops/:id', c => shop(c.person, uuid(c.params.id, 'id'))),
  desk('act', 'POST', '/api/shops/:id', c => onShop(c.person, uuid(c.params.id, 'id'), c.body)),
  desk('act', 'POST', '/api/shops/:id/phone', c => phoneOf(c.person, uuid(c.params.id, 'id'), c.body)),
  desk('act', 'POST', '/api/shops/:id/items/:item', c => onItem(c.person, uuid(c.params.id, 'id'), uuid(c.params.item, 'item'), c.body)),
  // Looking, but with a reason, because it is somebody's order.
  desk('look', 'POST', '/api/order', c => order(c.person, c.body)),
  desk('look', 'GET', '/api/replies', c => wrong(c.person)),
  desk('act', 'POST', '/api/replies/:id', c => wrongSeen(c.person, uuid(c.params.id, 'id'), c.body)),
  desk('look', 'GET', '/api/numbers', numbers),
  desk('look', 'GET', '/api/system', system),
  desk('act', 'POST', '/api/switch', c => turn(c.person, c.body)),
  desk('act', 'POST', '/api/problems/seen', c => problemSeen(c.person, c.body)),
  desk('look', 'GET', '/api/log', log),
  desk('look', 'GET', '/api/us', c => us(c.person)),
  desk('act', 'POST', '/api/us/:id', c => onPerson(c.person, uuid(c.params.id, 'id'), c.body)),
  member('reply', 'POST', '/chats/:id/wrong', c => tellWrong(c.me, uuid(c.params.id, 'id'), c.body)),
]

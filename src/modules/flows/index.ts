// Replies that go out by themselves on Instagram and Facebook: one flow for each post, and three short texts.
// Only words the owner approved ever go out alone. Danger, allergies, complaints and everything unsure go to a person (decisions 0008 and 0012).
import { uuid } from '../../core/input.ts'
import { type Call, member, type Route } from '../../http/route.ts'
import { answer, byThemselves, noAnswer, setFixed, waiting } from './comments.ts'
import { askOwner, choices, hear, home, make, open, save, tryOut, turnOff, turnOn } from './edit.ts'
import { going, holdBack, oneOut, wentOut } from './out.ts'

export { doNextLater } from './later.ts'
export { readNext } from './read.ts'
export { sendNext } from './send.ts'

const id = (c: Call) => uuid(c.params.id, 'id')
export const routes: Route[] = [
  member('see_shop', 'GET', '/flows', c => home(c.me)),
  member('prepare_flows', 'GET', '/flows/choices', c => choices(c.me)),
  member('prepare_flows', 'POST', '/flows/listen', c => hear(c.me, c.body)),
  member('prepare_flows', 'POST', '/flows/try', c => tryOut(c.me, c.body)),
  member('prepare_flows', 'POST', '/flows', c => make(c.me, c.body)),
  member('see_shop', 'GET', '/flows/:id', c => open(c.me, id(c))),
  member('prepare_flows', 'PUT', '/flows/:id', c => save(c.me, id(c), c.body)),
  member('edit_shop', 'POST', '/flows/:id/on', c => turnOn(c.me, id(c), c.body)),
  member('prepare_flows', 'POST', '/flows/:id/off', c => turnOff(c.me, id(c))),
  member('prepare_flows', 'POST', '/flows/:id/ask', c => askOwner(c.me, id(c))),
  member('prepare_flows', 'DELETE', '/flows/:id', c => turnOff(c.me, id(c), true)),
  member('edit_shop', 'PUT', '/fixed-replies', c => setFixed(c.me, c.body)),
  member('see_shop', 'GET', '/comments', c => waiting(c.me, c)),
  member('see_shop', 'GET', '/comments/alone', c => byThemselves(c.me)),
  member('see_shop', 'GET', '/by-itself', c => going(c.me)),
  member('reply', 'POST', '/by-itself/stop', c => holdBack(c.me)),
  member('reply', 'POST', '/by-itself/:id/stop', c => holdBack(c.me, c.params.id)),
  member('see_shop', 'GET', '/went-out', c => wentOut(c.me, c)),
  member('see_shop', 'GET', '/went-out/:id', c => oneOut(c.me, c.params.id ?? '')),
  member('reply', 'POST', '/comments/:id', c => answer(c.me, id(c), c.body)),
  member('reply', 'POST', '/comments/:id/done', c => noAnswer(c.me, id(c))),
]

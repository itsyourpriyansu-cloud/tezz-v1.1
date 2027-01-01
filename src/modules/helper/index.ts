// The seller's helper. It answers, and it prepares changes and messages. A person taps every one of them.
import { AppError } from '../../core/errors.ts'
import { list, text, uuid, whole, yes, maybe } from '../../core/input.ts'
import { limit } from '../../core/limits.ts'
import { type Call, type Member, member, type Route } from '../../http/route.ts'
import { decide, decideAll, doneList } from './act.ts'
import { ask, talkOf } from './ask.ts'
import { readPick } from './find.ts'

async function asked(c: Call & { me: Member }) {
  const words = text(c.body.text, 'text', 500)
  await limit(`helper:${c.me.userId}`, 30, 1)
  return ask(c.me, words, readPick(c.body.pick), yes(c.body.spoken ?? false, 'spoken'))
}
const ids = (c: Call) => list(c.body.ids, 'ids', 8, 1).map(v => uuid(v, 'ids'))
function since(c: Call): Date | null {
  const at = maybe(c.query.get('before'), v => new Date(text(v, 'before', 40)))
  if (at && Number.isNaN(at.getTime())) throw new AppError('BAD_INPUT', { field: 'before' })
  return at
}
// Each job asks for its own right, when it is proposed and again at the tap.
export const routes: Route[] = [
  member('see_shop', 'GET', '/helper', c => talkOf(c.me, maybe(c.query.get('before'), v => whole(Number(v), 'before', 1, Number.MAX_SAFE_INTEGER)))),
  member('see_shop', 'POST', '/helper', asked),
  member('see_shop', 'POST', '/helper/yes', c => decideAll(c.me, ids(c), 'yes')),
  member('see_shop', 'POST', '/helper/no', c => decideAll(c.me, ids(c), 'no')),
  member('see_shop', 'GET', '/helper/done', c => doneList(c.me, since(c))),
  member('see_shop', 'POST', '/helper/jobs/:id/undo', c => decide(c.me, uuid(c.params.id, 'id'), 'undo')),
]

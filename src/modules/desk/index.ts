// The founder's desk: shops that want to open, problems, and how the machine is doing. Never a buyer, never a talk.
import { many, pool } from '../../core/db.ts'
import { AppError } from '../../core/errors.ts'
import { typed, uuid, whole } from '../../core/input.ts'
import { desk, type Route } from '../../http/route.ts'
import { decideShop } from '../shops/index.ts'

const home = async () => ({
  needs: await many(pool, 'select * from needs_admin()'), now: await many(pool, 'select * from system_now()'),
  beats: await many(pool, 'select part, at from beats order by part'), shops: await many(pool, 'select * from desk_shops()'),
  problems: await many(pool, `select event, source, count(*) "times", max(at) "last", max(id) "until", (array_agg(detail order by id desc))[1] "detail" from problems where seen_at is null group by event, source order by max(at) desc limit 50`),
})
async function seen(event: unknown, until: unknown) {
  const r = await pool.query('update problems set seen_at = now() where event = $1 and id <= $2 and seen_at is null', [typed(event), whole(until, 'until', 1, Number.MAX_SAFE_INTEGER)])
  if (!r.rowCount) throw new AppError('NOT_FOUND')
  return home()
}
export const routes: Route[] = [
  desk('look', 'GET', '/api/home', home),
  desk('act', 'POST', '/api/shops/:id', async c => { await decideShop(c.person.id, uuid(c.params.id, 'id'), c.body); return home() }),
  desk('act', 'POST', '/api/refunds/again', async c => { await pool.query('select refunds_again($1)', [c.person.id]); return home() }),
  desk('act', 'POST', '/api/problems/seen', c => seen(c.body.event, c.body.until)),
]

// What the desk sees. Numbers and names of shops; private things only one at a time, and each look is written into the log.
import { did, inShop, many, one, pool } from '../../core/db.ts'
import { AppError } from '../../core/errors.ts'
import { typed, uuid, whole } from '../../core/input.ts'
import type { Call, Person } from '../../http/route.ts'
import { kindOfShop } from '../../rules/kinds.ts'
import { hidePrivate } from '../ai/index.ts'
import { shopLink } from '../shops/index.ts'
import { why } from './act.ts'

const PAGE = 50
/** One more than a page was asked for, so we know if there are others. */
const paged = <T>(rows: T[]) => ({ rows: rows.slice(0, PAGE), more: rows.length > PAGE })
const SHOWS = ['', 'waiting', 'licence', 'live', 'paused', 'suspended', 'draft']
type Row = { id: string; kind: string; waiting: boolean }
async function shopRows(find: string, show: string, skip: number) {
  const { rows, more } = paged(await many<Row>(pool, 'select * from desk_shops($1, $2, $3)', [find, show, skip]))
  return { shops: rows.map(s => ({ ...s, kind: kindOfShop(s.kind).name })), more }
}

/** What needs us now. */
export const home = async () => ({
  now: await many(pool, 'select what, n, since from desk_now() where n > 0'), shops: (await shopRows('', 'waiting', 0)).shops,
  workerRuns: await did(pool, `select from beats where part = 'worker' and at > now() - interval '3 minutes'`),
  off: await many(pool, `select s.name, s.at, l.who "by", l.reason "why" from switches s left join lateral (select who, reason from desk_log(null, null)
    where action = 'switch.off' and data->>'name' = s.name limit 1) l on true where not s.is_on order by s.name`),
})
export const stuck = () => many(pool, 'select kind, id, store_id "shopId", shop, place, ref, paise, n, since, called_at "calledAt" from desk_stuck()')

export function shops(c: Call) {
  const show = typed(c.query.get('show')), find = typed(c.query.get('find')).slice(0, 80)
  if (!SHOWS.includes(show)) throw new AppError('BAD_INPUT', { field: 'show' })
  return shopRows(find, show, whole(Number(c.query.get('skip') ?? 0), 'skip', 0, 1_000_000))
}
export async function shop(me: Person, id: string) {
  const { found } = (await one(pool, 'select desk_shop($1, $2) found', [me.id, id]))!, kind = kindOfShop(found.kind)
  const more = await inShop(id, async db => ({
    link: found.status === 'live' ? await shopLink(db, found.handle) : null, answers: await one(db, `select count(answer)::int "have", count(*)::int "of" from store_answers`),
  }), true)
  return { ...found, ...more, kind: kind.name, food: kind.food, log: (await logRows(null, id)).rows }
}

/** One order, by the seven letters that the buyer and the shop both have. */
export async function order(me: Person, b: Call['body']) {
  const { found } = (await one(pool, 'select desk_order($1, $2, $3) found', [me.id, typed(b.ref).toUpperCase(), why(b)]))!
  return { ...found, complaints: found.complaints.map((x: { words: string | null }) => ({ ...x, words: x.words && hidePrivate(x.words) })) }
}

/** What sellers called wrong. Numbers, addresses and links in the buyer's sentence are hidden. */
export const wrong = async (me: Person) => (await many(pool, 'select id, store_id "shopId", shop, question, words, why, at, seen_at "seenAt", done from desk_wrong($1)', [me.id]))
  .map(r => ({ ...r, question: r.question && hidePrivate(r.question) }))

export const numbers = async () => ({
  counts: Object.fromEntries((await many(pool, 'select * from desk_numbers()')).map(r => [r.what, [r.this_week, r.week_before]])), days: await many(pool, 'select * from desk_days()'),
})

const logRows = async (before: number | null, shopId: string | null) =>
  paged(await many(pool, 'select id, at, who, action, reason, data, store_id "shopId", shop from desk_log($1, $2)', [before, shopId]))
export const log = (c: Call) => {
  const before = c.query.get('before'), of = c.query.get('shop')
  return logRows(before ? whole(Number(before), 'before', 1, Number.MAX_SAFE_INTEGER) : null, of ? uuid(of, 'shop') : null)
}

/** Who may come in here. Somebody new gets in only on the server itself (ops/server/desk-person.sh). */
export const us = (me: Person) => many(pool, `select d.user_id "id", u.name, right(u.phone, 4) "phoneEnds", d.level, d.created_at "since", d.user_id = $1 "me", count(s.token_hash) "open", max(s.created_at) "last"
  from desk_people d join users u on u.id = d.user_id left join sessions s on s.user_id = d.user_id and s.side = 'desk' and s.app_code_ok and s.ends_at > now() group by d.user_id, u.id order by d.created_at`, [me.id])
export const self = (me: Person) => one(pool, 'select d.level, u.name from desk_people d join users u on u.id = d.user_id where d.user_id = $1', [me.id])

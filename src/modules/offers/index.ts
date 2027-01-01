// Offers for an event: the seller makes them, and the bag asks which one counts.
import { type Db, inShop, many, one } from '../../core/db.ts'
import { AppError } from '../../core/errors.ts'
import { type Body, day, list, maybe, MOST_PAISE, name, oneOf, paise, typed, uuid, whole, yes } from '../../core/input.ts'
import { atLimit, limit } from '../../core/limits.ts'
import { addDays, moment, today } from '../../core/time.ts'
import { type Member, member, type Route } from '../../http/route.ts'
import { nextEvents } from '../../rules/events.ts'
import { may } from '../../rules/rights.ts'
import { type Bag, best, type Offer, saves, type Why } from '../../rules/offers.ts'

const AT_ONCE = 5, LONGEST_DAYS = 90, WRONG_CODES = 5, WAIT_MINUTES = 10
const bad = (field: string) => new AppError('BAD_INPUT', { field })
const ROW = `id, name, kind, value, code, starts_at "startsAt", ends_at "endsAt", least_paise "leastPaise", items, most_times "mostTimes", once`, RUNS = 'stopped_at is null and starts_at <= now() and ends_at > now()'
/** Orders that were cancelled or never paid give their use back. */
const USED = `(select count(*) from orders o where o.offer_id = offers.id and o.state not in ('expired', 'cancelled'))`

type Row = Offer & { code: string | null; startsAt: Date; endsAt: Date; mostTimes: number | null; once: boolean }
export const codeFrom = (v: unknown) => typed(v).toUpperCase().replace(/[\s-]/g, '')

function read(b: Body) {
  const kind = oneOf(b.kind, 'kind', ['percent', 'rupees', 'courier']), from = day(b.from, 'from'), until = day(b.until, 'until')
  if (until < from || until < today()) throw bad('until')
  if (until >= addDays(from, LONGEST_DAYS)) throw new AppError('OFFER_TOO_LONG', { field: 'until' })
  const code = b.code == null || b.code === '' ? null : codeFrom(b.code)
  if (code !== null && !/^[A-Z0-9]{4,12}$/.test(code)) throw bad('code')
  return {
    name: name(b.name, 'name', 40), kind, value: kind === 'percent' ? whole(b.value, 'value', 1, 90) : kind === 'rupees' ? Math.min(paise(b.value, 'value'), 10_000_000) : 0, code,
    startsAt: moment(from, '00:00'), endsAt: moment(addDays(until, 1), '00:00'), leastPaise: maybe(b.leastPaise, v => whole(v, 'leastPaise', 0, MOST_PAISE)) ?? 0,
    items: [...new Set(list(b.items ?? [], 'items', 50).map(i => uuid(i, 'items')))], mostTimes: maybe(b.mostTimes, v => whole(v, 'mostTimes', 1, 100_000)), once: yes(b.once ?? false, 'once'),
  }
}
type Given = ReturnType<typeof read>
/** The seller sees it as a buyer would, before it is on: one of their own items, before and after. */
const look = (me: Member, b: Body) => inShop(me.storeId, async db => {
  const o = read(b), i = await one<{ id: string; title: string; paise: number; courier: number | null }>(db, `select f.id, f.title, max(v.price_paise) paise, f.courier_paise courier from offerings f join offering_variants v on v.offering_id = f.id and v.gone_at is null
    where f.is_live and f.gone_at is null and (cardinality($1::uuid[]) = 0 or f.id = any($1)) and ($2 <> 'courier' or f.courier_paise > 0) group by f.id order by paise desc limit 1`, [o.items, o.kind])
  const offer = { ...o, id: '' }, courier = o.kind === 'courier' ? i?.courier ?? 0 : 0
  const savedPaise = i ? saves({ ...offer, leastPaise: 0 }, { things: [{ item: i.id, paise: i.paise }], courierPaise: courier }).paise : 0
  return { ...buyerSees(o), code: o.code, example: i ? { title: i.title, paise: i.paise + courier, savedPaise } : null }
}, true)
const buyerSees = (o: Given | Row) => ({ name: o.name, kind: o.kind, value: o.value,
  until: new Date(o.endsAt.getTime() - 60_000), leastPaise: o.leastPaise, some: o.items.length > 0, items: o.items })

async function save(me: Member, b: Body, id?: string) {
  const o = read(b)
  await inShop(me.storeId, async db => {
    await one(db, 'select from stores where id = current_shop() for update')            // one change after the other, so the counts below are true
    const others = await many<{ code: string | null }>(db, 'select code from offers where stopped_at is null and ends_at > now() and id is distinct from $1', [id ?? null])
    if (others.length >= AT_ONCE) throw new AppError('TOO_MANY_OFFERS')
    if (o.code && others.some(x => x.code === o.code)) throw new AppError('CODE_TAKEN', { field: 'code' })
    if ((await one<{ n: number }>(db, 'select count(*) n from offerings where id = any($1) and gone_at is null', [o.items]))!.n !== o.items.length) throw bad('items')
    const values = [o.name, o.kind, o.value, o.code, o.startsAt, o.endsAt, o.leastPaise, o.items, o.mostTimes, o.once]
    const saved = id ? await one(db, `update offers set name = $1, kind = $2, value = $3, code = $4, starts_at = $5, ends_at = $6, least_paise = $7, items = $8, most_times = $9, once = $10
      where id = $11 and stopped_at is null and ends_at > now() returning id`, [...values, id])
      : await one(db, `insert into offers (store_id, name, kind, value, code, starts_at, ends_at, least_paise, items, most_times, once)
        values (current_shop(), $1, $2, $3, $4, $5, $6, $7, $8, $9, $10) returning id`, values)
    if (!saved) throw new AppError('NOT_FOUND')
    await db.query(`insert into audit_log (store_id, who, action, data) values (current_shop(), $1, 'offer.saved', jsonb_build_object('offer', $2::text))`, [me.userId, saved.id])
  })
  return all(me)
}
const stop = async (me: Member, id: string) => {
  if (!await inShop(me.storeId, db => one(db, 'update offers set stopped_at = now() where id = $1 and stopped_at is null and ends_at > now() returning id', [id]))) throw new AppError('NOT_FOUND')
  return all(me)
}
/** A helper sees the offers, and no sums of money. */
const all = (me: Member) => inShop(me.storeId, async db => ({
  offers: (await many(db, `select ${ROW}, case when stopped_at is not null then 'stopped' when ends_at <= now() then 'over' when starts_at > now() then 'planned' else 'on' end "state", stopped_at "stoppedAt", ${USED}::int "used",
    (select count(*)::int from orders o where o.offer_id = offers.id and o.state = 'cancelled') "givenBack",
    (select jsonb_build_object('orders', count(*), 'savedPaise', coalesce(sum(o.saved_paise), 0), 'soldPaise', coalesce(sum(o.total_paise), 0)) from orders o where o.offer_id = offers.id and o.state not in ('pending_payment', 'expired', 'cancelled')) "result"
    from offers order by stopped_at is null and ends_at > now() desc, ends_at desc limit 30`)).map(o => may(me.role, 'see_money') ? o : { ...o, result: null }),
  items: await many(db, `select f.id, f.title, max(v.price_paise) "paise" from offerings f left join offering_variants v on v.offering_id = f.id and v.gone_at is null where f.is_live and f.gone_at is null group by f.id order by f.title`),
  noticeHours: (await one<{ n: number }>(db, 'select notice_hours n from stores where id = current_shop()'))!.n, events: nextEvents(today()),
}), true)

/** On the shop page: what everybody gets, and if there is a code at all. Never the code itself. */
export async function offersFor(db: Db) {
  const rows = await many<Row>(db, `select ${ROW} from offers where ${RUNS} and (most_times is null or most_times > ${USED}) order by ends_at`)
  return { offers: rows.filter(o => !o.code).map(buyerSees), codes: rows.some(o => o.code) }
}

/** Why a code does not count. The page has the words. */
type No = { code: string; why: Why | 'unknown' | 'over' | 'early' | 'gone' | 'used' | 'less';
  leastPaise?: number; wouldSavePaise?: number; from?: Date; until?: Date; mostTimes?: number | null; only?: string[] }
type Found = { offer?: { id: string; name: string; code: string | null; paise: number }; no?: No }
/** The one offer that counts for this bag. `lock`: an order is made now, so the last use of an offer is given out once only. */
export async function offerFor(db: Db, bag: Bag, by: { storeId: string; ip: string; code: string; customerId?: string; lock?: boolean }): Promise<Found> {
  const key = `code:${by.storeId}:${by.ip}`
  if (by.code) await atLimit(key, WRONG_CODES)
  if (by.lock) await db.query(`select from offers where ${RUNS} and most_times is not null and (code is null or code = $1) order by id for update`, [by.code])
  const rows = await many<Row & { used: number; mine: boolean }>(db, `select ${ROW}, ${USED} "used", once and exists (select from orders o where o.offer_id = offers.id and o.customer_id = $2 and o.state not in ('expired', 'cancelled')) "mine"
    from offers where ${RUNS} and (code is null or code = $1)`, [by.code, by.customerId ?? null])
  const free = rows.filter(o => !o.mine && (o.mostTimes === null || o.used < o.mostTimes)), found = best(free, bag)
  const offer = found && { id: found.offer.id, name: found.offer.name, code: found.offer.code, paise: found.paise }
  if (!by.code || offer?.code === by.code) return { offer }
  const mine = rows.find(o => o.code === by.code)
  if (!mine) {
    const old = await one<{ startsAt: Date; endsAt: Date; early: boolean }>(db, `select starts_at "startsAt", least(ends_at, stopped_at) "endsAt", starts_at > now() "early" from offers
      where code = $1 and (starts_at <= now() or stopped_at is null) order by ends_at desc limit 1`, [by.code])
    if (!old) await limit(key, WRONG_CODES, WAIT_MINUTES)
    return { offer, no: { code: by.code, why: !old ? 'unknown' : old.early ? 'early' : 'over', from: old?.early ? old.startsAt : undefined,
      until: old && !old.early ? new Date(old.endsAt.getTime() - 60_000) : undefined } }
  }
  const { paise: would, why } = saves(mine, bag)
  const only = why === 'items' ? (await many<{ title: string }>(db,
    'select title from offerings where id = any($1) and is_live and gone_at is null order by title limit 3', [mine.items])).map(i => i.title) : undefined
  return { offer, no: { code: by.code, why: mine.mine ? 'used' : !free.includes(mine) ? 'gone' : why ?? 'less', leastPaise: mine.leastPaise, wouldSavePaise: would, mostTimes: mine.mostTimes, only } }
}

const id = (c: { params: Record<string, string | undefined> }) => uuid(c.params.id, 'id')
export const routes: Route[] = [
  member('see_shop', 'GET', '/offers', c => all(c.me)),
  member('edit_shop', 'POST', '/offers', c => save(c.me, c.body)),
  member('edit_shop', 'POST', '/offers/look', c => look(c.me, c.body)),
  member('edit_shop', 'PUT', '/offers/:id', c => save(c.me, c.body, id(c))),
  member('edit_shop', 'POST', '/offers/:id/stop', c => stop(c.me, id(c))),
]

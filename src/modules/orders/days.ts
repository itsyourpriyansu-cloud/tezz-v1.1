// Which days and hours can a buyer choose? The same answer as the one the database gives when they order.
import { type Db, did, inShop, many, one } from '../../core/db.ts'
import { AppError } from '../../core/errors.ts'
import { type Body, day, has, maybe, time, whole, yes } from '../../core/input.ts'
import { openLink } from '../../core/links.ts'
import { addDays, clock, DAY, HOUR, minutes, moment, today, weekday } from '../../core/time.ts'
import type { Member } from '../../http/route.ts'
import { refresh } from '../news/index.ts'
import { emptyDay, hiddenHours, moveTasks } from '../plan/index.ts'
import { findShop, type Shop, shopRules } from '../shops/index.ts'

export const FARTHEST_DAYS = 365
export type Need = { points: number; noticeHours: number }

/** One-hour windows while the shop is open: 10 to 11, 11 to 12. */
export function hoursOf(h: { opens: string; closes: string; breakFrom: string | null; breakUntil: string | null }): { from: string; to: string }[] {
  const out: { from: string; to: string }[] = [], end = minutes(h.closes), stop = h.breakFrom ? minutes(h.breakFrom) : end, go = h.breakUntil ? minutes(h.breakUntil) : end
  for (let m = minutes(h.opens); m < end;) {
    if (m >= stop && m < go) { m = go; continue }
    const until = Math.min(m + 60, m < stop ? Math.min(stop, end) : end)
    out.push({ from: clock(m), to: clock(until) })
    m = until
  }
  return out
}
/** What was set by hand for one day, if anything was. */
type Own = { opens: string | null; closes: string | null; noticeHours: number | null }
export const dayRow = (db: Db, on: string) => one<Own>(db, `select to_char(opens, 'HH24:MI') "opens", to_char(closes, 'HH24:MI') "closes", notice_hours "noticeHours" from store_days where store_id = current_shop() and day = $1`, [on])
type Hours = Pick<Shop, 'opens' | 'closes' | 'otherHours' | 'breakFrom' | 'breakUntil'>
/** The hours of one day: set by hand for it, or for its weekday, or the usual ones. */
function openOn(shop: Hours, on: string, own: Own | undefined) {
  const [opens, closes] = own?.opens ? [own.opens, own.closes!] : shop.otherHours[weekday(on)] ?? [shop.opens, shop.closes]
  return { opens, closes, breakFrom: shop.breakFrom, breakUntil: shop.breakUntil }
}
/** The promised time as two moments. By courier there is no hour, only the day it leaves. */
export function windowOf(shop: Hours, on: string, hour: string | null, own: Own | undefined): { dueAt: Date; dueTo: Date } {
  const h = openOn(shop, on, own)
  if (hour === null) return { dueAt: moment(on, h.opens), dueTo: moment(on, h.closes) }
  const w = hoursOf(h).find(x => x.from === hour)
  if (!w) throw new AppError('OUTSIDE_HOURS', { opens: h.opens, closes: h.closes })
  return { dueAt: moment(on, w.from), dueTo: moment(on, w.to) }
}

/** Says no to a buyer who takes an hour in which the shop is not free. An old page may still show it. */
export async function mustBeFree(db: Db, on: string, hour: string | null): Promise<void> { if ((await hiddenHours(db, on, on))(on, hour)) throw new AppError('OUTSIDE_HOURS') }

export type FreeDay = { day: string; free: boolean; why?: 'closed' | 'soon' | 'full'; hours: string[] }
export async function freeDays(db: Db, from: string, count: number, need: Need): Promise<FreeDay[]> {
  const shop = await shopRules(db), hidden = await hiddenHours(db, from, addDays(from, count))
  const touched = new Map((await many<Own & { day: string; holds: number | null; closed: boolean; used: number }>(db,
    `select day, holds, closed, used, to_char(opens, 'HH24:MI') "opens", to_char(closes, 'HH24:MI') "closes", notice_hours "noticeHours" from store_days where store_id = current_shop() and day between $1 and $2`, [from, addDays(from, count)])).map(d => [d.day, d]))
  return Array.from({ length: count }, (_, i) => addDays(from, i)).map((d): FreeDay => {
    // Before a festival a day can ask for more notice. What stands ready needs none, also then.
    const t = touched.get(d), left = (t?.holds ?? shop.dayHolds) - (t?.used ?? 0), earliest = Date.now() + (need.noticeHours && Math.max(need.noticeHours, t?.noticeHours ?? 0)) * HOUR
    const open = hoursOf(openOn(shop, d, t)).filter(h => moment(d, h.from).getTime() >= earliest).map(h => h.from)
    const shown = open.filter(h => !hidden(d, h))
    if (t?.closed || shop.closedWeekdays.includes(weekday(d)) || (open.length > 0 && !shown.length)) return { day: d, free: false, why: 'closed', hours: [] }
    if (!open.length) return { day: d, free: false, why: 'soon', hours: [] }
    return need.points > 0 && left < need.points ? { day: d, free: false, why: 'full', hours: [] } : { day: d, free: true, hours: shown }
  })
}

const spanOf = (query: URLSearchParams) => ({ from: day(query.get('from') ?? today(), 'from'), count: whole(Number(query.get('days') ?? 31), 'days', 1, 42) })
/** For the bag: `need` says how much of a day it takes, and comes from the sizes, not from the page. */
export async function daysForBag(handle: string | undefined, query: URLSearchParams) {
  const shop = await findShop(handle), { from, count } = spanOf(query)
  const bag = (query.get('bag') ?? '').split(',').filter(Boolean).slice(0, 20).map(x => x.split(':') as [string, string?])
  return inShop(shop.id, async db => freeDays(db, from, count, await needOf(db, bag.map(([id, n]) => ({ id, quantity: Number(n) || 1 })))), true)
}
/** For a price that was sent: with its real size. The day it was asked for needs no notice, because the shop named the price for it. */
export async function daysForPrice(link: string | undefined, query: URLSearchParams) {
  const l = await openLink('quote', link), { from, count } = spanOf(query)
  return inShop(l.storeId, async db => {
    const q = (await one<{ points: number | null; on: string }>(db, 'select points, wanted_on "on" from quotes where id = $1', [l.id]))!, points = q.points ?? 0
    const days = await freeDays(db, from, count, { points, noticeHours: (await shopRules(db)).noticeHours }), at = days.findIndex(d => d.day === q.on)
    if (at >= 0) days[at] = (await freeDays(db, q.on, 1, { points, noticeHours: 0 }))[0]!
    return days
  }, true)
}
/** Ready boxes need no notice and no place on a day. For everything else the longest notice in the bag counts. */
export async function needOf(db: Db, bag: { id: string; quantity: number }[]): Promise<Need> {
  const shop = await shopRules(db), need: Need = { points: 0, noticeHours: 0 }
  const rows = new Map((await many(db,
    'select v.id::text, v.points, v.stock, o.notice_hours from offering_variants v join offerings o on o.id = v.offering_id where v.id::text = any($1)',
    [bag.map(b => b.id)])).map(r => [r.id, r]))
  for (const b of bag) {
    const r = rows.get(b.id)
    if (!r || r.stock !== null) continue
    need.points += r.points * b.quantity
    need.noticeHours = Math.max(need.noticeHours, r.notice_hours ?? shop.noticeHours)
  }
  return need
}

/** One day by hand: closed, other hours, more notice, or another number of places. What is promised stays. With `moves` the work goes to other days, as the page has shown. */
export const setDay = (me: Member, on: string, b: Body) => inShop(me.storeId, async db => {
  await db.query('insert into store_days (store_id, day) values (current_shop(), $1) on conflict do nothing', [on])
  if (has(b, 'closed')) await db.query('update store_days set closed = $2 where store_id = current_shop() and day = $1', [on, yes(b.closed, 'closed')])
  if (has(b, 'holds')) await db.query('update store_days set holds = $2 where store_id = current_shop() and day = $1', [on, maybe(b.holds, v => whole(v, 'holds', 0, 1000))])
  if (has(b, 'opens')) {
    const from = maybe(b.opens, v => time(v, 'opens')), until = from && time(b.closes, 'closes')
    if (from && until! <= from) throw new AppError('BAD_INPUT', { field: 'closes' })
    await db.query('update store_days set opens = $2, closes = $3 where store_id = current_shop() and day = $1', [on, from, until])
  }
  if (has(b, 'noticeHours')) await db.query('update store_days set notice_hours = $2 where store_id = current_shop() and day = $1', [on, maybe(b.noticeHours, v => whole(v, 'noticeHours', 0, 2160))])
  if (has(b, 'moves')) await emptyDay(db, me, on, b.closed === true ? 0 : whole(b.holds, 'holds', 0, 1000), b)
  await refresh(db)
  // So the page can say: "3 works sit on Friday."
  return one(db, `select d.closed, d.holds, d.used, (select count(*) from order_work w join orders o on o.id = w.order_id where w.store_id = current_shop() and w.work_on = d.day and w.done_at is null and o.state in ('confirmed', 'in_progress')) "works",
    (select count(*) from orders o where o.store_id = current_shop() and (o.due_at at time zone 'Asia/Kolkata')::date = d.day and o.state in ('confirmed', 'in_progress', 'ready')) "due" from store_days d where d.store_id = current_shop() and d.day = $1`, [on])
})

/** The days before a festival, all at once: how much fits, and how early people must order. Each day can still be changed alone. */
export const setBusyDays = (me: Member, b: Body) => inShop(me.storeId, async db => {
  const from = day(b.from, 'from'), until = day(b.until, 'until')
  if (from < today()) throw new AppError('BAD_INPUT', { field: 'from' })
  if (until < from || until > addDays(from, 13)) throw new AppError('BAD_INPUT', { field: 'until' })
  const holds = maybe(b.holds, v => whole(v, 'holds', 0, 1000)), noticeHours = maybe(b.noticeHours, v => whole(v, 'noticeHours', 0, 2160))
  await db.query(`insert into store_days (store_id, day, holds, notice_hours) select current_shop(), d::date, $3, $4 from generate_series($1::date, $2::date, interval '1 day') d
    on conflict (store_id, day) do update set holds = excluded.holds, notice_hours = excluded.notice_hours`, [from, until, holds, noticeHours])
  await refresh(db)
  return { ok: true }
})

/** All days an order has, and the one it may get, locked at once and in the order of the calendar. Two changes at the same moment then never wait for each other for ever. */
export async function lockDaysOf(db: Db, orderId: string, newDay: string): Promise<void> {
  await db.query('insert into store_days (store_id, day) values (current_shop(), $1) on conflict do nothing', [newDay])
  await db.query('select lock_days(array(select day from day_holds where order_id = $1 union select $2::date))', [orderId, newDay])
}
/** Gives an order its new day, or refuses and changes nothing. The place on the old day goes back. */
export async function rebook(db: Db, orderId: string, dueAt: Date, dueTo: Date, oldDay: string, newDay: string): Promise<void> {
  if (dueTo.getTime() < Date.now()) throw new AppError('TOO_SOON')
  if (newDay > addDays(today(), FARTHEST_DAYS)) throw new AppError('TOO_FAR')
  const held = await one<{ points: number }>(db, `select case when o.state = 'ready' then 0 else h.points end points from day_holds h join orders o on o.id = h.order_id where h.order_id = $1 order by h.day limit 1`, [orderId])
  if (newDay !== oldDay) {
    await lockDaysOf(db, orderId, newDay)
    await db.query('select hold_day($1, $2, $3)', [orderId, newDay, held?.points ?? 0])
    await db.query('select free_day($1, $2)', [orderId, oldDay])
  }
  // The buyer gets the same extra time to cancel.
  if (!await did(db,
    'update orders set due_at = $2, due_to = $3, free_until = free_until + ($2::timestamptz - due_at), checked_at = null where id = $1',
    [orderId, dueAt, dueTo])) throw new AppError('ORDER_NOT_FOUND')
  await moveTasks(db, orderId, Math.round((Date.parse(newDay) - Date.parse(oldDay)) / DAY))
}

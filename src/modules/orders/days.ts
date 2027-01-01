// Which days and hours can a buyer choose? The same answer as the one the database gives when they order.
import { type Db, did, inShop, many, one } from '../../core/db.ts'
import { AppError } from '../../core/errors.ts'
import { type Body, day, has, maybe, whole, yes } from '../../core/input.ts'
import { openLink } from '../../core/links.ts'
import { addDays, clock, HOUR, minutes, moment, today, weekday } from '../../core/time.ts'
import type { Member } from '../../http/route.ts'
import { refresh } from '../news/index.ts'
import { findShop, type Shop, shopRules } from '../shops/index.ts'

export const FARTHEST_DAYS = 365
export type Need = { points: number; noticeHours: number }

/** One-hour windows while the shop is open: 10 to 11, 11 to 12. */
export function hoursOf(shop: Pick<Shop, 'opens' | 'closes'>): { from: string; to: string }[] {
  const out = [], end = minutes(shop.closes)
  for (let m = minutes(shop.opens); m < end; m += 60) out.push({ from: clock(m), to: clock(Math.min(m + 60, end)) })
  return out
}
/** The promised time as two moments. By courier there is no hour, only the day it leaves. */
export function windowOf(shop: Pick<Shop, 'opens' | 'closes'>, on: string, hour: string | null): { dueAt: Date; dueTo: Date } {
  if (hour === null) return { dueAt: moment(on, shop.opens), dueTo: moment(on, shop.closes) }
  const w = hoursOf(shop).find(h => h.from === hour)
  if (!w) throw new AppError('OUTSIDE_HOURS', { opens: shop.opens, closes: shop.closes })
  return { dueAt: moment(on, w.from), dueTo: moment(on, w.to) }
}

export type FreeDay = { day: string; free: boolean; why?: 'closed' | 'soon' | 'full'; hours: string[] }
export async function freeDays(db: Db, from: string, count: number, need: Need): Promise<FreeDay[]> {
  const shop = await shopRules(db), earliest = Date.now() + need.noticeHours * HOUR, hours = hoursOf(shop)
  const touched = new Map((await many<{ day: string; holds: number | null; closed: boolean; used: number }>(db,
    'select day, holds, closed, used from store_days where store_id = current_shop() and day between $1 and $2', [from, addDays(from, count)])).map(d => [d.day, d]))
  return Array.from({ length: count }, (_, i) => addDays(from, i)).map((d): FreeDay => {
    const t = touched.get(d), left = (t?.holds ?? shop.dayHolds) - (t?.used ?? 0), open = hours.filter(h => moment(d, h.from).getTime() >= earliest).map(h => h.from)
    if (t?.closed || shop.closedWeekdays.includes(weekday(d))) return { day: d, free: false, why: 'closed', hours: [] }
    if (!open.length) return { day: d, free: false, why: 'soon', hours: [] }
    return need.points > 0 && left < need.points ? { day: d, free: false, why: 'full', hours: [] } : { day: d, free: true, hours: open }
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

/** One day by hand: closed, or another number of places. What is booked already stays. */
export const setDay = (me: Member, on: string, b: Body) => inShop(me.storeId, async db => {
  await db.query('insert into store_days (store_id, day) values (current_shop(), $1) on conflict do nothing', [on])
  if (has(b, 'closed')) await db.query('update store_days set closed = $2 where store_id = current_shop() and day = $1', [on, yes(b.closed, 'closed')])
  if (has(b, 'holds')) await db.query('update store_days set holds = $2 where store_id = current_shop() and day = $1', [on, maybe(b.holds, v => whole(v, 'holds', 0, 1000))])
  await refresh(db)
  // So the page can say: "3 works sit on Friday."
  return one(db, `select d.closed, d.holds, d.used, (select count(*) from order_work w join orders o on o.id = w.order_id where w.store_id = current_shop() and w.work_on = d.day and w.done_at is null and o.state in ('confirmed', 'in_progress')) "works",
    (select count(*) from orders o where o.store_id = current_shop() and (o.due_at at time zone 'Asia/Kolkata')::date = d.day and o.state in ('confirmed', 'in_progress', 'ready')) "due" from store_days d where d.store_id = current_shop() and d.day = $1`, [on])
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
  const held = await one<{ points: number }>(db, 'select points from day_holds where order_id = $1 order by day limit 1', [orderId])
  if (newDay !== oldDay) {
    await lockDaysOf(db, orderId, newDay)
    await db.query('select hold_day($1, $2, $3)', [orderId, newDay, held?.points ?? 0])
    await db.query('select free_day($1, $2)', [orderId, oldDay])
  }
  // The buyer gets the same extra time to cancel.
  if (!await did(db,
    'update orders set due_at = $2, due_to = $3, free_until = free_until + ($2::timestamptz - due_at), checked_at = null where id = $1',
    [orderId, dueAt, dueTo])) throw new AppError('ORDER_NOT_FOUND')
}

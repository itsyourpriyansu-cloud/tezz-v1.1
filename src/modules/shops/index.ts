// A shop: opening one, its settings, its people, and the page buyers see.
import { type Db, did, inShop, many, one, pool } from '../../core/db.ts'
import { AppError } from '../../core/errors.ts'
import { type Body, has, list, maybe, name, oneOf, phone, uuid, yes, time } from '../../core/input.ts'
import { anyone, type Member, member, person, type Person, type Route } from '../../http/route.ts'
import { kindOfShop, openKinds } from '../../rules/kinds.ts'
import { NEWS_KINDS } from '../../rules/news.ts'
import { missing } from './open.ts'
import { saveSettings, shopName } from './settings.ts'
import { askToOpen } from './open.ts'
import { addDomain, domainOf, lookNow, removeDomain, shopLink } from './domain.ts'

export { missing } from './open.ts'
export { ownTopic, saveAnswer, saveSettingsIn } from './settings.ts'
export { lookAtNextDomain, shopLink, shopOfHost, siteOfDomain } from './domain.ts'

export type Shop = {
  id: string; handle: string; name: string; kind: string; status: string; opens: string; closes: string; closedWeekdays: number[]
  dayHolds: number; noticeHours: number; advancePercent: number; cancelHours: number
  /** By weekday, such as { 0: ['10:00', '14:00'] }, and the break in the middle of every day. */
  otherHours: Record<string, [string, string]>; breakFrom: string | null; breakUntil: string | null
  /** The food licence has ended: nobody can order until there is a new one. Open orders go on. */
  licenceOver: boolean
}
const RULES = `s.id, s.handle, s.name, s.kind, s.status, to_char(s.opens, 'HH24:MI') "opens", to_char(s.closes, 'HH24:MI') "closes", s.closed_weekdays "closedWeekdays",
  s.day_holds "dayHolds", s.notice_hours "noticeHours", s.advance_percent "advancePercent", s.cancel_hours "cancelHours",
  s.other_hours "otherHours", to_char(s.break_from, 'HH24:MI') "breakFrom", to_char(s.break_until, 'HH24:MI') "breakUntil", coalesce(s.fssai_ends_on < (now() at time zone 'Asia/Kolkata')::date, false) "licenceOver"`

/** The rules of the shop we are in. With `lock` they stay as they are until this step is saved. */
export async function shopRules(db: Db, lock = false): Promise<Shop> {
  return (await one<Shop>(db, `select ${RULES} from stores s where s.id = current_shop()${lock ? ' for share' : ''}`))!
}
/** A shop that buyers may open. `movedTo`: this was its name before. */
export async function findShop(handle: string | undefined): Promise<{ id: string; handle: string; status: string; movedTo?: string }> {
  const s = await one<{ id: string; handle: string; status: string }>(pool, 'select * from find_shop($1)', [handle ?? ''])
  if (!s || (s.status !== 'live' && s.status !== 'paused')) throw new AppError('SHOP_NOT_FOUND', { closed: s?.status === 'suspended' })
  return s.handle === handle?.toLowerCase() ? s : { ...s, movedTo: s.handle }
}

/** When cancelling is free, in one sentence. The same words on the shop page, before paying and on the order. */
export const cancelRule = (hours: number) => hours
  ? `All your money back if you cancel before the shop starts your order, and at least ${hours} hours before the day. After that the shop keeps what you paid first.`
  : 'All your money back if you cancel before the shop starts your order. After that the shop keeps what you paid first.'

async function openShop(me: Person, b: Body) {
  const kind = oneOf(b.kind, 'kind', openKinds().map(k => k.key)), k = kindOfShop(kind), handle = shopName(b.handle)
  const city = maybe(b.city, v => name(v, 'city', 60)), area = maybe(b.area, v => name(v, 'area', 60))
  const made = await one<{ id: string }>(pool,
    'select open_shop($1, $2, $3, $4, $5, $6, $7, $8, $9) id', [me.id, handle, name(b.name, 'name'), kind, k.dayHolds, k.noticeHours, k.advancePercent, k.opens, k.closes])
  // The questions of this kind of shop, without answers. We never invent one.
  await inShop(made!.id, async db => {
    await db.query('insert into store_answers (store_id, topic, question) select current_shop(), * from unnest($1::text[], $2::text[])', [k.answers.map(a => a.topic), k.answers.map(a => a.question)])
    if (city) await db.query('update stores set city = $1, area = $2 where id = current_shop()', [city, area])
  })
  return { handle }
}

const settingsOf = (me: Member) => inShop(me.storeId, async db => {
  const s = (await one(db, `select ${RULES}, s.about, s.city, s.area, s.instagram, s.whatsapp, s.fssai, s.fssai_ends_on "fssaiEndsOn", s.fssai_checked_at "fssaiCheckedAt", not coalesce((select is_on from switches where name = 'ready_replies'), false) "repliesStopped", s.logo, s.cover, s.ready_replies "readyReplies", jsonb_build_object('pet', s.helper_pet, 'name', s.helper_name, 'moves', s.helper_moves) "helper", s.stopped_why "stoppedWhy" from stores s where s.id = current_shop()`))!
  const k = kindOfShop(s.kind)
  return {
    ...s, link: await shopLink(db, s.handle), role: me.role, kindName: k.name, food: k.food, dayIn: k.dayIn, weights: k.weights, steps: k.steps, details: k.details, handover: k.handover,
    words: { name: k.questions.find(q => q.key === 'words')!.name, atStart: k.wordsAtStart },
    address: await one(db, 'select address, map_url "map", gate_note "note" from address_for_owner($1)', [me.userId]) ?? null,
    money: await one(db, 'select way, upi, is_on "on" from money_ways') ?? null,
    answers: await many(db, 'select topic, question, answer, ways from store_answers order by topic'),
    quiet: await one(db, `select quiet "on", to_char(quiet_from, 'HH24:MI') "from", to_char(quiet_until, 'HH24:MI') "until", muted, sound from store_members where user_id = $1`, [me.userId]),
    newsKinds: NEWS_KINDS.filter(n => me.role === 'owner' || !n.owner).map(n => ({ key: n.key, name: n.name })),
    missing: await missing(db), check: await one(db, 'select status, reason, asked_at "at" from shop_checks order by asked_at desc limit 1') ?? null,
  }
}, true)

// ── people ──
const helpers = (me: Member) => inShop(me.storeId, db => many(db, `select u.id, person_name(u.id) "name", u.phone, m.role from store_members m join users u on u.id = m.user_id order by m.role desc, 2`), true)
const addHelper = async (me: Member, b: Body) => {
  const number = phone(b.phone), called = name(b.name, 'name', 60)
  await inShop(me.storeId, async db => {
    await db.query('select from stores where id = current_shop() for update')          // two at once must not become eleven
    if ((await one<{ n: number }>(db, 'select count(*) n from store_members'))!.n >= 10) throw new AppError('TOO_MANY_HELPERS')
    const u = await one<{ id: string }>(db,
      'insert into users (phone) values ($1) on conflict (phone) do update set phone = excluded.phone returning id', [number])
    await db.query(`insert into store_members (store_id, user_id, role, called) values (current_shop(), $1, 'helper', $2) on conflict (store_id, user_id) do update set called = excluded.called where store_members.role = 'helper'`, [u!.id, called])
    await db.query(`insert into audit_log (store_id, who, action, data) values (current_shop(), $1, 'helper.added', jsonb_build_object('user', $2::text))`, [me.userId, u!.id])
  })
  return helpers(me)
}
const removeHelper = async (me: Member, id: string) => {
  await inShop(me.storeId, async db => {
    if (!await did(db, `delete from store_members where user_id = $1 and role = 'helper'`, [id])) throw new AppError('NOT_FOUND')
    await db.query(`insert into audit_log (store_id, who, action, data) values (current_shop(), $1, 'helper.removed', jsonb_build_object('user', $2::text))`, [me.userId, id])
  })
  return helpers(me)
}
/** Each person sets their own. */
const saveQuiet = (me: Member, b: Body) => inShop(me.storeId, async db => {
  const from = time(b.from, 'from'), until = time(b.until, 'until')
  if (from === until) throw new AppError('BAD_INPUT', { field: 'until' })
  const muted = has(b, 'muted') ? [...new Set(list(b.muted, 'muted', 20).map(k => oneOf(k, 'muted', NEWS_KINDS.map(n => n.key))))] : null
  await db.query('update store_members set quiet = $2, quiet_from = $3, quiet_until = $4, muted = coalesce($5, muted), sound = coalesce($6, sound) where user_id = $1',
    [me.userId, yes(b.on, 'on'), from, until, muted, has(b, 'sound') ? yes(b.sound, 'sound') : null])
  return { ok: true }
})

export const routes: Route[] = [
  person('seller', 'GET', '/api/shops', async c => ({ shops: await many(pool,
    'select handle, name, kind, status, role from my_shops($1)', [c.person.id]), kinds: openKinds().map(({ key, name: called }) => ({ key, name: called })) })),
  person('seller', 'POST', '/api/shops', c => openShop(c.person, c.body)),
  anyone('seller', 'GET', '/api/names/:name', async c => {
    const wanted = shopName(c.params.name)
    return { name: wanted, free: !(await one(pool, 'select from name_taken($1) t where t', [wanted])) }
  }),
  member('see_shop', 'GET', '/settings', c => settingsOf(c.me)),
  member('edit_shop', 'PUT', '/settings', async c => { await saveSettings(c.me, c.body); return settingsOf(c.me) }),
  member('edit_shop', 'POST', '/open', c => askToOpen(c.me)),
  member('edit_shop', 'GET', '/helpers', c => helpers(c.me)),
  member('edit_shop', 'POST', '/helpers', c => addHelper(c.me, c.body)),
  member('edit_shop', 'DELETE', '/helpers/:id', c => removeHelper(c.me, uuid(c.params.id, 'id'))),
  member('edit_shop', 'GET', '/domain', c => domainOf(c.me)),
  member('edit_shop', 'POST', '/domain', c => addDomain(c.me, c.body)),
  member('edit_shop', 'POST', '/domain/look', c => lookNow(c.me)),
  member('edit_shop', 'DELETE', '/domain', c => removeDomain(c.me)),
  member('see_shop', 'PUT', '/quiet', c => saveQuiet(c.me, c.body)),
]

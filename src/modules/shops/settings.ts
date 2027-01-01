// Changing a shop. Only what was sent is changed.
import { type Db, inShop, one } from '../../core/db.ts'
import { AppError } from '../../core/errors.ts'
import { type Body, day, has, list, maybe, name, object, objects, oneOf, phone, text, time, typed, uuid, webAddress, whole, yes } from '../../core/input.ts'
import type { Member } from '../../http/route.ts'
import { kindOfShop } from '../../rules/kinds.ts'
import { usePhotos } from '../photos/index.ts'

const bad = (field: string) => new AppError('BAD_INPUT', { field })

/** The name in the link. Dots and underscores from Instagram are left out, because an address may not have them. */
export function shopName(v: unknown): string {
  const wanted = text(v, 'handle', 60).toLowerCase().replace(/^@/, '').replace(/[._]/g, '')
  if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(wanted) || wanted.length < 3 || wanted.length > 30) throw bad('handle')
  return wanted
}
function instagram(v: unknown): string {
  const at = text(v, 'instagram', 80).replace(/^(https?:\/\/)?(www\.)?instagram\.com\//i, '').replace(/^@/, '').replace(/[/?].*$/, '')
  if (!/^[A-Za-z0-9._]{1,30}$/.test(at)) throw bad('instagram')
  return at
}

/** Each field that is simply one column: how to check it, and where it goes. */
const FIELDS: Record<string, [column: string, check: (v: unknown) => unknown]> = {
  name: ['name', v => name(v, 'name')],
  about: ['about', v => maybe(v, t => text(t, 'about', 500))],
  city: ['city', v => name(v, 'city', 60)],
  area: ['area', v => maybe(v, t => name(t, 'area', 60))],
  instagram: ['instagram', v => maybe(v, instagram)],
  whatsapp: ['whatsapp', v => phone(v, 'whatsapp')],
  handle: ['handle', shopName],
  dayHolds: ['day_holds', v => whole(v, 'dayHolds', 0, 1000)],
  noticeHours: ['notice_hours', v => whole(v, 'noticeHours', 0, 2160)],
  cancelHours: ['cancel_hours', v => whole(v, 'cancelHours', 0, 720)],
  advancePercent: ['advance_percent', v => whole(v, 'advancePercent', 25, 100)],
  closedWeekdays: ['closed_weekdays', v => [...new Set(list(v, 'closedWeekdays', 7).map(d => whole(d, 'closedWeekdays', 0, 6)))]],
  opens: ['opens', v => time(v, 'opens')],
  closes: ['closes', v => time(v, 'closes')],
}

export const saveSettings = (me: Member, b: Body) => inShop(me.storeId, async db => {
  const now = (await one<{ kind: string; status: string; opens: string; closes: string }>(db, `select kind, status, to_char(opens, 'HH24:MI') opens, to_char(closes, 'HH24:MI') closes from stores where id = current_shop() for update`))!
  const set = new Map<string, unknown>()
  for (const [field, [column, check]] of Object.entries(FIELDS)) if (has(b, field)) set.set(column, check(b[field]))
  if (String(set.get('closes') ?? now.closes) <= String(set.get('opens') ?? now.opens)) throw bad('closes')
  if (has(b, 'fssai')) {
    if (!kindOfShop(now.kind).food || !/^\d{14}$/.test(typed(b.fssai))) throw bad('fssai')
    set.set('fssai', typed(b.fssai)).set('fssai_ends_on', day(b.fssaiEndsOn, 'fssaiEndsOn')).set('fssai_checked_at', null)
  }
  for (const photo of ['logo', 'cover']) if (has(b, photo)) {
    const id = maybe(b[photo], v => uuid(v, photo))
    if (id) await usePhotos(db, [id], 'logo')
    set.set(photo, id)
  }
  if (has(b, 'takingOrders')) {
    if (now.status !== 'live' && now.status !== 'paused') throw new AppError('NOT_LIVE_YET')
    set.set('status', yes(b.takingOrders, 'takingOrders') ? 'live' : 'paused')
  }
  if (set.size) await db.query(`update stores set ${[...set.keys()].map((column, i) => `${column} = $${i + 1}`).join(', ')} where id = current_shop()`, [...set.values()])
  if (has(b, 'address')) await saveAddress(db, object(b.address, 'address'))
  if (has(b, 'upi')) await saveUpi(db, me, b.upi)
  if (has(b, 'answers')) for (const a of objects(b.answers, 'answers', 50)) {
    await db.query('insert into store_answers (store_id, topic, question, answer) values (current_shop(), $1, $2, $3) on conflict (store_id, topic) do update set answer = excluded.answer',
      [topic(a.topic), text(a.question, 'question', 200), maybe(a.answer, v => text(v, 'answer', 1000))])
  }
})
const topic = (v: unknown) => { const t = text(v, 'topic', 40); if (!/^[a-z_]{2,40}$/.test(t)) throw bad('topic'); return t }

function saveAddress(db: Db, a: Body) {
  const where = text(a.text, 'address', 300)
  if (where.length < 5) throw bad('address')
  return db.query('select save_address($1, $2, $3)', [where, maybe(a.map, v => webAddress(v, 'map')), maybe(a.note, v => text(v, 'note', 200))])
}

/** Where the buyers' money goes. Written down with who changed it, because this is what a thief would change. */
async function saveUpi(db: Db, me: Member, v: unknown) {
  const upi = text(v, 'upi', 80), way = oneOf('upi', 'way', ['upi'])
  if (!/^[\w.-]{2,60}@[a-zA-Z]{2,20}$/.test(upi)) throw bad('upi')
  if (await one(db, `select from payments where status = 'claimed' limit 1`)) throw new AppError('PAYMENT_UNDERWAY')
  await db.query('insert into money_ways (store_id, way, upi) values (current_shop(), $1, $2) on conflict (store_id) do update set way = excluded.way, upi = excluded.upi, is_on = true',
  [way, upi])
  await db.query(`insert into audit_log (store_id, who, action) values (current_shop(), $1, 'money_way.changed')`, [me.userId])
}

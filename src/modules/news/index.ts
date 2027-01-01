// News: written once in the same step as the thing itself, shown on open pages, and sent to a phone when it matters.
import { type Db, did, inShop, many, one } from '../../core/db.ts'
import { AppError } from '../../core/errors.ts'
import { uuid } from '../../core/input.ts'
import { type Member, member, type Route } from '../../http/route.ts'
import { inDanger } from '../../rules/danger.ts'
import { DANGERS, firstName, isMuted, type NewsEvent, newsOf, NEWS } from '../../rules/news.ts'
import { may } from '../../rules/rights.ts'

export { sendNextAlert } from './alerts.ts'

/** Whether our messages reach a buyer: the number is theirs, and they said yes to messages. `c`: the name of the customer in the question. */
export const hears = (c: string) => `(${c}.proven_at is not null and ${c}.updates_at is not null and ${c}.stopped_at is null)`

type About = { about: string; order?: string | null; chat?: string | null; quote?: string | null }
/** `shop`: owner and helpers. `owner`: the owner alone, because it is about money. */
export async function tell(db: Db, to: 'shop' | 'owner' | 'buyer', event: NewsEvent, a: About): Promise<void> {
  const toPhone = 'phone' in NEWS[event]
  await db.query('select tell($1, $2, $3, $4, $5, $6, $7)', [to, event, a.about, a.order ?? null, a.chat ?? null, a.quote ?? null, toPhone])
}
/**
 * Somebody may hurt themselves. Rings once, until the shop has answered. `said`: everything a buyer wrote just now.
 * It is looked for in every text of a buyer, by plain words, so it works without any AI. The AI calls `mayBeHurt` itself when it hears more.
 */
export async function watchWords(db: Db, said: unknown[], a: About): Promise<boolean> {
  const hurt = Boolean(inDanger(said.filter(s => typeof s === 'string').join('\n')))
  if (hurt) await mayBeHurt(db, a)
  return hurt
}
export async function mayBeHurt(db: Db, a: About): Promise<void> {
  const open = `select from notices where event = 'hurt' and done_at is null and (chat_id = $1 or order_id = $2 or quote_id = $3)`
  if (!await did(db, open, [a.chat ?? null, a.order ?? null, a.quote ?? null])) await tell(db, 'shop', 'hurt', a)
}
/** Something changed that is no news of its own, such as a message that was read. Open pages look again. */
export const refresh = (db: Db, about: string | null = null) => db.query('select say_news($1)', [about])

/** What the page shows for each open notice, with today's names. A helper never gets one that is about money. */
const open = (me: Member) => inShop(me.storeId, async db => {
  const roles = may(me.role, 'see_money') ? ['shop', 'owner'] : ['shop']
  const rows = await many(db, `select n.id, n.event, n.about_id, k.from_name, n.made_at, n.order_id, n.chat_id, n.quote_id, c.name, o.ref,
      coalesce((select string_agg(title, ', ' order by title) from order_items where order_id = o.id), q.title, tk.title, case when n.event in ('licence_ends', 'licence_over') then to_char(s.fssai_ends_on, 'FMDD FMMonth') end, 'an order') item, n.task_id, n.task_day
    from notices n join stores s on s.id = n.store_id left join tasks tk on tk.id = n.task_id left join orders o on o.id = n.order_id left join chats t on t.id = n.chat_id left join quotes q on q.id = n.quote_id
      left join customers c on c.id = coalesce(o.customer_id, t.customer_id, q.customer_id) left join comments k on k.id = n.about_id
    where n.for_role = any($1) and n.done_at is null order by n.event = any($2) desc, n.made_at desc limit 100`, [roles, DANGERS])
  const mine = (await one<{ muted: string[]; sound: boolean }>(db,
    'select muted, sound and not is_quiet(quiet, quiet_from, quiet_until, now()) sound from store_members where user_id = $1', [me.userId]))!
  return rows.flatMap(r => {
    const news = newsOf(r.event)
    return news ? [{ id: r.id, event: r.event, tone: news.tone, label: news.label, title: news.title({ name: firstName(r.name ?? r.from_name) ?? 'A buyer', item: r.item, ref: r.ref ?? '' }),
      button: news.button ?? 'Open', at: r.made_at, order: r.order_id, chat: r.chat_id, quote: r.quote_id, about: r.about_id, comment: r.from_name !== null, task: r.task_id, day: r.task_day,
      muted: isMuted(r.event, mine.muted), sound: mine.sound && r.event === 'order_booked' }] : []
  })
}, true)
/** "I have dealt with this." It sends nothing and pays nothing. Danger ends only when a person has answered the chat. */
const markDone = (me: Member, id: string, done: boolean) => inShop(me.storeId, async db => {
  const roles = may(me.role, 'see_money') ? ['shop', 'owner'] : ['shop']
  if (!await did(db, `update notices set done_at = case when $2 then now() end, done_by = $3 where id = $1 and for_role = any($4) and event <> all($5)`, [id, done, me.userId, roles, DANGERS])) throw new AppError('NOT_FOUND')
  await refresh(db)
  return { ok: true }
})

export const routes: Route[] = [
  member('see_shop', 'GET', '/notices', c => open(c.me)),
  member('see_shop', 'POST', '/notices/:id/done', c => markDone(c.me, uuid(c.params.id, 'id'), c.body.done !== false)),
]

// One line to a phone: "there is something for you", with one button. The thing itself stays behind the link.
import { type Alert, phones, type Sent } from '../../connections/phones.ts'
import { type Db, inShop, one, pool } from '../../core/db.ts'
import { info, kindOf, problem } from '../../core/log.ts'
import { linkTo } from '../../core/links.ts'
import { settings } from '../../core/settings.ts'
import { firstName, isMuted, newsOf, templateOf } from '../../rules/news.ts'

const TRIES = 5
type Ready = { alert: Alert; row: string }
/** Why nothing is sent, as the outcome of the job. In quiet hours the job waits. */
type Why = 'GONE' | 'SEEN' | 'NO_PERMISSION' | 'UNKNOWN' | 'MONTH_LIMIT' | 'QUIET' | 'MUTED'

/** Sends the next message that is due. False when there is none. */
export async function sendNextAlert(): Promise<boolean> {
  const job = await one<{ id: string; store_id: string; about: { notice: string }; tries: number }>(pool, `select * from take_job('alert')`)
  if (!job) return false
  const ready = await inShop(job.store_id, db => prepare(db, job.store_id, job.about.notice))
  let outcome: string
  if (typeof ready === 'string') outcome = ready
  else {
    let sent: Sent | undefined
    try { sent = await phones.sendAlert(ready.alert) } catch (err) { problem('alert_unknown', kindOf(err)) }
    // No answer at all: it may have arrived. One missing message is better than two.
    outcome = !sent ? 'UNKNOWN' : sent.result === 'sent' ? 'SENT' : sent.result === 'later' && job.tries < TRIES ? 'LATER' : `FAILED ${sent.code ?? ''}`.trim()
    await inShop(job.store_id, db => outcome === 'LATER' ? db.query('delete from alerts where id = $1', [ready.row])
      : db.query('update alerts set status = $2, provider_id = $3 where id = $1', [ready.row, outcome === 'SENT' ? 'sent' : 'failed', sent?.id ?? null]))
  }
  if (outcome === 'QUIET') await inShop(job.store_id, db => db.query(`update jobs set run_at = now() + interval '10 minutes', tries = tries - 1 where id = $1`, [job.id]))
  else if (outcome !== 'LATER') await inShop(job.store_id, db => db.query('update jobs set done_at = now(), outcome = $2 where id = $1', [job.id, outcome]))
  info('alert', { job: job.id, outcome, tries: job.tries })
  return true
}

async function prepare(db: Db, storeId: string, noticeId: string): Promise<Ready | Why> {
  const n = await one(db, `select n.id, n.event, n.about_id, exists (select from comments k where k.id = n.about_id) "comment", n.for_role, n.done_at, n.order_id, n.chat_id, n.quote_id, s.name shop, s.handle, c.name, c.phone, c.proven_at, c.updates_at, c.stopped_at, t.waiting_since, t.buyer_seen, t.last_seq, t.proven or t.from_order is not null known,
      coalesce((select string_agg(title, ', ' order by title) from order_items where order_id = o.id), q.title, case when n.event in ('licence_ends', 'licence_over') then to_char(s.fssai_ends_on, 'FMDD FMMonth') end, 'your order') item
    from notices n join stores s on s.id = n.store_id left join orders o on o.id = n.order_id left join chats t on t.id = n.chat_id left join quotes q on q.id = n.quote_id
      left join customers c on c.id = coalesce(o.customer_id, t.customer_id, q.customer_id) where n.id = $1`, [noticeId])
  const news = n && newsOf(n.event)
  if (!news?.phone || !news.button) return 'GONE'
  const facts = { name: firstName(n.name), shop: n.shop as string, item: String(n.item).slice(0, 60), ref: '' }
  let to: string, link: string
  if (n.for_role === 'buyer') {
    // They asked for a lost link themselves just now. Everything else needs their yes to our messages.
    // A talk that somebody began with a typed number never sends a message to that number.
    if (!n.proven_at || (n.chat_id && !n.known) || (n.event !== 'lost_link' && (!n.updates_at || n.stopped_at))) return 'NO_PERMISSION'
    if (n.chat_id && n.buyer_seen >= n.last_seq) return 'SEEN'
    to = n.phone
    link = n.order_id ? await linkTo(db, 'order', n.order_id) : n.quote_id ? await linkTo(db, 'quote', n.quote_id) : await linkTo(db, 'chat', n.chat_id)
  } else {
    if (n.done_at || (n.event === 'message' && !n.waiting_since)) return 'SEEN'
    const owner = await one(db, `select u.phone, u.alerts_off_at, is_quiet(m.quiet, m.quiet_from, m.quiet_until, now()) quiet, m.muted from store_members m join users u on u.id = m.user_id where m.role = 'owner' limit 1`)
    if (!owner || owner.alerts_off_at) return 'NO_PERMISSION'
    if (isMuted(n.event, owner.muted)) return 'MUTED'
    if (owner.quiet && news.tone !== 'danger') return 'QUIET'
    to = owner.phone
    link = `${settings.sellerSite}/${n.handle}/${n.order_id ? `orders/${n.order_id}` : n.quote_id ? `prices/${n.quote_id}` : n.chat_id ? `inbox/${n.chat_id}` : n.comment ? 'comments' : n.event === 'task_due' ? 'days' : n.event.startsWith('licence') ? 'settings/licence' : /_ended$/.test(n.event) ? 'channels' : n.event === 'flow_paused' ? `flows/${n.about_id}` : ''}`
  }
  // An earlier try that never reported back may have arrived.
  if (await one(db, 'select from alerts where notice_id = $1', [noticeId])) return 'UNKNOWN'
  const used = await one<{ all: number; mine: number }>(db, 'select alerts_this_month(null) "all", alerts_this_month($1) mine', [storeId])
  if (news.tone !== 'danger' && (used!.all >= settings.alertsAMonth || used!.mine >= settings.alertsAMonthForAShop)) return 'MONTH_LIMIT'
  const row = await one<{ id: string }>(db, 'insert into alerts (store_id, notice_id, event) values ($1, $2, $3) returning id', [storeId, noticeId, n.event])
  const name = facts.name ?? (n.for_role === 'buyer' ? 'there' : 'a buyer')
  const words = templateOf(news).blanks.map(fact => ({ ...facts, name })[fact].replace(/\s+/g, ' '))        // Meta refuses a line break in a blank
  return { row: row!.id, alert: { to, template: n.event, words, text: news.phone({ ...facts, name }), button: news.button, link } }
}

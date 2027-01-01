// A seller's own domain: adding it, looking at its records every few minutes, and which address a shop's links have.
import { randomInt } from 'node:crypto'
import { names } from '../../connections/names.ts'
import { type Db, did, inShop, one, pool } from '../../core/db.ts'
import { AppError } from '../../core/errors.ts'
import { type Body, oneOf, text } from '../../core/input.ts'
import { limit } from '../../core/limits.ts'
import { kindOf, problem } from '../../core/log.ts'
import { settings } from '../../core/settings.ts'
import type { Member } from '../../http/route.ts'
import { afterLook, domainFrom, judge, type Next, type Problem, recordsFor, type State, type Way } from '../../rules/domains.ts'
import { refresh, tell } from '../news/index.ts'

const ourHost = new URL(settings.buyerSite).hostname
/** The same kind of address as ours, with their name in it. */
export const siteOfDomain = (domain: string) => { const url = new URL(settings.buyerSite); url.hostname = domain; return url.origin }
/** Where buyers find this shop: its own domain when that works, otherwise its name on our address. */
export async function shopLink(db: Db, handle: string): Promise<string> {
  const d = await one<{ domain: string }>(db, `select domain from store_domains where state = 'on'`)
  return d ? siteOfDomain(d.domain) : `${settings.buyerSite}/${handle}`
}
/** Whose shop stands behind this host? `domain`: without www. */
export const shopOfHost = (host: string) => one<{ handle: string; domain: string }>(pool, 'select * from shop_of_host($1)', [host])

type Row = { id: string; domain: string; way: Way; code: string; state: State; problem: Problem | null; bad: number; days: number; brokenDays: number }
const ROW = `select id, domain, way, code, state, problem, bad_checks "bad", extract(day from now() - created_at)::int "days", coalesce(extract(day from now() - broken_at)::int, 0) "brokenDays" from store_domains`

export async function domainOf(me: Member) {
  const [d, address] = await Promise.all([inShop(me.storeId, db => one<Row>(db, `${ROW} where state <> 'off' or created_at > now() - interval '30 days' order by state = 'off', created_at desc limit 1`), true), names.ours()])
  // Without our own address we cannot tell them what to type for a whole domain.
  const whole = Boolean(address)
  if (!d) return { domain: null, whole }
  return { domain: d.domain, way: d.way, state: d.state, problem: d.problem, site: siteOfDomain(d.domain), records: recordsFor(d.domain, d.way, d.code, ourHost, address), whole }
}
const LETTERS = 'abcdefghijklmnopqrstuvwxyz0123456789'
export async function addDomain(me: Member, b: Body) {
  const way = oneOf(b.way, 'way', ['front', 'whole']), domain = domainFrom(text(b.domain, 'domain', 253), way, ourHost)
  if (!domain || (way === 'whole' && !await names.ours())) throw new AppError('BAD_INPUT', { field: 'domain' })
  await limit(`domain:${me.storeId}`, 10, 1_440)
  const has = await shopOfHost(domain)
  if (has && has.handle !== me.handle) throw new AppError('DOMAIN_TAKEN', { field: 'domain' })
  await inShop(me.storeId, async db => {
    await db.query(`update store_domains set state = 'off' where state <> 'off'`)
    await db.query('insert into store_domains (store_id, domain, way, code) values (current_shop(), $1, $2, $3)', [domain, way, Array.from({ length: 12 }, () => LETTERS[randomInt(36)]).join('')])
    await db.query(`insert into audit_log (store_id, who, action, data) values (current_shop(), $1, 'domain.added', jsonb_build_object('domain', $2::text))`, [me.userId, domain])
  })
  return domainOf(me)
}
/** "I have added it, look now." */
export async function lookNow(me: Member) {
  await limit(`domain-look:${me.storeId}`, 20, 60)
  if (!await inShop(me.storeId, db => did(db, `update store_domains set next_check_at = now() where state <> 'off'`))) throw new AppError('NOT_FOUND')
  return { ok: true }
}
export async function removeDomain(me: Member) {
  await inShop(me.storeId, async db => {
    if (!await did(db, `update store_domains set state = 'off', problem = null where state <> 'off'`)) throw new AppError('NOT_FOUND')
    await db.query(`insert into audit_log (store_id, who, action) values (current_shop(), $1, 'domain.removed')`, [me.userId])
  })
  return { ok: true }
}

/** The worker's part: looks at the next domain. False when none is due. No database line is held while we wait for the internet. */
export async function lookAtNextDomain(): Promise<boolean> {
  const due = await one<{ id: string; store_id: string }>(pool, 'select * from next_domain()')
  if (!due) return false
  const d = await inShop(due.store_id, db => one<Row>(db, `${ROW} where id = $1`, [due.id]), true)
  if (!d || d.state === 'off') return true
  let wrong: Problem | undefined
  try { wrong = judge(d, await names.look(d.domain, d.way), ourHost, d.way === 'whole' ? await names.ours() : undefined) } catch (err) {
    problem('domain_look_failed', kindOf(err))              // nobody answered, so we know nothing new
    return true
  }
  // Our front door gives out a certificate only for a domain that is proved, so that is saved before the first visit.
  if (!wrong && d.state === 'waiting' && !await save(due.store_id, d, { state: 'proved', problem: null, bad: 0, minutes: 15 })) return true
  const opened = !wrong && d.state !== 'on' && await names.open(d.domain)
  await save(due.store_id, d, afterLook(d, wrong, opened))
  return true
}
/** False when another shop proved this domain first. */
async function save(storeId: string, d: Row, next: Next): Promise<boolean> {
  try {
    await inShop(storeId, async db => {
      if (!await did(db, `update store_domains set state = $2, problem = $3, bad_checks = $4, next_check_at = now() + make_interval(mins => $5), on_at = case when $2 = 'on' then coalesce(on_at, now()) else on_at end,
        broken_at = case when $2 = 'broken' then coalesce(broken_at, now()) end where id = $1 and state <> 'off'`, [d.id, next.state, next.problem, next.bad, next.minutes])) return
      const event = next.state === d.state ? undefined : next.state === 'on' ? 'domain_on' : next.state === 'broken' ? 'domain_broken' : undefined
      if (event) {
        await db.query(`delete from notices where about_id = $1 and event in ('domain_on', 'domain_broken')`, [d.id])      // it can break and heal more than once
        await tell(db, 'owner', event, { about: d.id })
      } else if (next.state !== d.state || next.problem !== d.problem) await refresh(db)
    })
    return true
  } catch (err) {
    if ((err as { constraint?: string }).constraint !== 'store_domains_one_shop') throw err
    await save(storeId, d, { state: 'waiting', problem: 'taken', bad: 0, minutes: 60 })
    return false
  }
}

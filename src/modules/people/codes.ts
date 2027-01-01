// Six digits to a phone, and nothing else, prove who somebody is.
import { randomInt, randomUUID } from 'node:crypto'
import { phones } from '../../connections/phones.ts'
import { did, one, pool } from '../../core/db.ts'
import { AppError } from '../../core/errors.ts'
import { type Body, isUuid, typed } from '../../core/input.ts'
import { limit } from '../../core/limits.ts'
import { kindOf, problem } from '../../core/log.ts'
import { codePrint, same } from '../../core/secret.ts'
import { settings } from '../../core/settings.ts'
import type { Side } from '../../http/route.ts'

export type Purpose = 'sign_in' | 'updates' | 'delete'
const TRIES = 5, MINUTES = 10

/**
 * Sends a code and gives back a number that only this page knows. The code works with that number alone, so a code somebody
 * else asked for neither replaces yours nor lets them in. `send` false: the same answer, and nothing goes out.
 * Counted for a number at one address first, so a stranger who asks for your number does not lock you out of it.
 */
export async function sendCode(phone: string, purpose: Purpose, ip: string, side: Side, send = true): Promise<string> {
  if (!/^\+91[6-9]\d{9}$/.test(phone)) throw new AppError('INDIA_ONLY')
  await limit(`code:${phone}:${ip}`, 5, 60)
  await limit(`code:${phone}`, 20, 60)
  await limit(`code-ip:${ip}`, Math.ceil(settings.codesADay / 5), 1440)      // many phones in India share one address, but none may use up the day
  if (!send) return randomUUID()
  const { staff } = (await one<{ staff: boolean }>(pool, 'select is_staff($1) staff', [phone]))!
  try { await limit(staff ? 'codes-staff' : `codes-${side}`, settings.codesADay, 1440) } catch { throw new AppError('CODES_USED_UP') }      // each code costs money
  const code = String(randomInt(1_000_000)).padStart(6, '0'), id = randomUUID()
  await pool.query('insert into sign_in_codes (id, phone, purpose, print, ends_at) values ($1, $2, $3, $4, now() + make_interval(mins => $5))',
  [id, phone, purpose, codePrint(phone, purpose, code), MINUTES])
  const sent = phones.sendCode(phone, code)
  // The desk does not wait, or the time would tell who works there.
  if (side === 'desk') sent.catch(err => problem('desk_code_failed', kindOf(err)))
  else await sent
  return id
}

/** Passes once. A wrong try is counted before we look, so two at the same time do not give extra tries. */
export async function checkCode(phone: string, purpose: Purpose, b: Body, ip: string): Promise<void> {
  await limit(`code-try:${ip}`, 200, 60)
  const id = isUuid(b.ask) ? b.ask : randomUUID()
  const open = await one<{ print: string; tries: number }>(pool, `update sign_in_codes set tries = tries + 1 where id = $1 and phone = $2 and purpose = $3 and ends_at > now() returning print, tries`, [id, phone, purpose])
  if (!open || open.tries > TRIES) throw new AppError('CODE_ENDED')
  if (!same(open.print, codePrint(phone, purpose, typed(b.code)))) throw new AppError('WRONG_CODE', { triesLeft: TRIES - open.tries })
  if (!await did(pool, 'delete from sign_in_codes where id = $1', [id])) throw new AppError('CODE_ENDED')
}

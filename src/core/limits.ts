// "Not so often." Counted in the database, so a restart forgets nothing and a second server does not double it.
import { one, pool } from './db.ts'
import { AppError } from './errors.ts'
import { settings } from './settings.ts'

/** Refuses when `most` wrong tries were counted already. For what is counted only when it was wrong. */
export async function atLimit(key: string, most: number): Promise<void> {
  if ((await one<{ full: boolean }>(pool, 'select at_limit($1, $2) "full"', [key, most * settings.limitTimes]))!.full) throw new AppError('TOO_MANY_TRIES')
}
/** Refuses after `most` times within `minutes`. Counted outside the caller's step, so a refused try stays counted. */
export async function limit(key: string, most: number, minutes: number): Promise<void> {
  const row = await one<{ wait: number | null }>(pool, 'select take_limit($1, $2, $3) wait', [key, most * settings.limitTimes, minutes])
  if (row?.wait != null) throw new AppError('TOO_MANY_TRIES', { waitMinutes: row.wait })
}

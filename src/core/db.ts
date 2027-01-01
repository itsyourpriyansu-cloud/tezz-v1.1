// The only door to PostgreSQL.
import { AsyncLocalStorage } from 'node:async_hooks'
import pg from 'pg'
import { keepProblems, problem } from './log.ts'
import { settings } from './settings.ts'

export type Db = pg.PoolClient

// Money and counts arrive as numbers. Whole numbers up to 9,007 trillion are exact, which is far above our largest sum.
pg.types.setTypeParser(pg.types.builtins.INT8, Number)
// A day stays "2027-01-09". As a Date it would move with the time zone of the computer.
pg.types.setTypeParser(pg.types.builtins.DATE, text => text)

const common = {
  connectionString: settings.databaseUrl,
  connectionTimeoutMillis: 3_000,                          // waiting for a free line
  statement_timeout: 5_000,                                // one question
  lock_timeout: 2_000,                                     // waiting for somebody else's change
  idle_in_transaction_session_timeout: 10_000,             // doing nothing in the middle of a change
}
export const pool = new pg.Pool({ ...common, max: 10, application_name: 'app' })
/** "Are you well?" has its own line, so a full house does not look like an illness. */
export const healthPool = new pg.Pool({ ...common, max: 1, application_name: 'health' })
for (const p of [pool, healthPool]) p.on('error', err => problem('database_line_lost', { code: (err as { code?: string }).code }))

/** The same problem many times in one minute is kept ten times. A thousand lines would say no more, and fill the disk. */
const kept = new Map<string, number>()
setInterval(() => kept.clear(), 60_000).unref()
const part = /worker/.test(process.argv[1] ?? '') ? 'worker' : 'server'
keepProblems((event, details) => {
  const times = (kept.get(event) ?? 0) + 1
  kept.set(event, times)
  if (times > 10) return
  // When the database itself is down, the printed line is all there is.
  pool.query('insert into problems (source, event, detail) values ($1, $2, $3)', [part, event, details]).catch(() => {})
})

/**
 * Runs work in one step: all of it is saved, or nothing. Only this shop's rows can be seen or changed.
 * With `readOnly` the database itself refuses any change.
 */
export async function inShop<T>(storeId: string, work: (db: Db) => Promise<T>, readOnly = false): Promise<T> {
  const open = joined.getStore()
  if (open?.storeId === storeId && !open.over) return work(open.db)
  return step(work, `select set_config('app.store_id', ${pg.escapeLiteral(storeId)}, true)`, readOnly)
}
const joined = new AsyncLocalStorage<{ storeId: string; db: Db; over?: true }>()
/** What `work` does for this shop with its own inShop belongs to the step that is open already. So several pages' functions are saved together, or none. */
export const together = async <T>(db: Db, storeId: string, work: () => Promise<T>): Promise<T> => {
  const step: { storeId: string; db: Db; over?: true } = { storeId, db }
  // Work that nobody waited for must not use a line that somebody else may have by then.
  try { return await joined.run(step, work) } finally { step.over = true }
}
/** One step that belongs to no shop, such as signing in. */
export const inOneStep = <T>(work: (db: Db) => Promise<T>): Promise<T> => step(work, '', false)

async function step<T>(work: (db: Db) => Promise<T>, before: string, readOnly: boolean): Promise<T> {
  const db = await pool.connect()
  // A line that breaks in the middle tells the waiting question. Without this it would also end the whole program.
  db.on('error', ignore)
  let broken: Error | undefined
  try {
    await db.query(`begin${readOnly ? ' read only' : ''}; ${before}`)      // one trip, not two
    const result = await work(db)
    await db.query('commit')
    return result
  } catch (err) {
    await db.query('rollback').catch(e => { broken = e as Error })
    throw err
  } finally {
    db.off('error', ignore)
    db.release(broken)
  }
}
const ignore = () => {}

/** The first row, or undefined. */
export const one = async <T = any>(db: Pick<Db, 'query'>, sql: string, values: unknown[] = []): Promise<T | undefined> =>
  (await db.query(sql, values)).rows[0] as T | undefined
export const many = async <T = any>(db: Pick<Db, 'query'>, sql: string, values: unknown[] = []): Promise<T[]> =>
  (await db.query(sql, values)).rows as T[]
/** True when at least one row was changed or found. */
export const did = async (db: Pick<Db, 'query'>, sql: string, values: unknown[] = []): Promise<boolean> =>
  (await db.query(sql, values)).rowCount! > 0

/**
 * Shops are separated by the database, but only for a limited user. With a wrong login that wall is silently off, so we stop.
 * It also looks for a table with a shop's number that somebody forgot to put behind the wall.
 */
export async function requireWall(db: Pick<Db, 'query'> = pool): Promise<void> {
  const open = await many<{ name: string }>(db, 'select name from tables_without_wall()')
  if (open.length) throw new Error(`SHOPS_NOT_SEPARATED: ${open.map(t => t.name).join(', ')}`)
}

/** Calls back whenever PostgreSQL announces news. Connects again by itself, then calls `caughtUp`, because news may have been missed. */
export async function listen(channel: 'news' | 'work', onNews: (payload: string) => void, caughtUp: () => void): Promise<() => Promise<void>> {
  let client: pg.Client | undefined, stopped = false, retry: NodeJS.Timeout | undefined
  const connect = async () => {
    const line = new pg.Client({ connectionString: settings.databaseUrl, connectionTimeoutMillis: 3_000, application_name: `listen ${channel}` })
    let lost = false
    const again = () => {
      if (lost || stopped) return
      lost = true
      line.end().catch(() => {})
      problem('listen_lost', { channel })
      retry = setTimeout(() => connect().then(caughtUp, () => {}), 500)
    }
    line.on('error', again)
    line.on('end', again)
    line.on('notification', n => onNews(n.payload ?? ''))
    try {
      await line.connect()
      await line.query(`listen ${channel}`)
    } catch (err) { again(); throw err }
    client = line
  }
  await connect()
  return async () => {
    stopped = true
    clearTimeout(retry)
    await client?.end().catch(() => {})
  }
}

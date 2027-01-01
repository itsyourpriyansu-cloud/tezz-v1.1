// Runs the numbered files in db/changes, each once and in order, as the owner of the database. Never as the app.
//   node ops/change-database.mjs          run what is missing
//   node ops/change-database.mjs --look   only say what would run
// A file that ran is never edited again. Its fingerprint is compared every time.
import { createHash } from 'node:crypto'
import { readdirSync, readFileSync } from 'node:fs'

const NAME = /^(\d{4})-[a-z0-9-]+\.sql$/

export function readChanges(folder) {
  const files = readdirSync(folder).filter(f => f.endsWith('.sql')).sort()
  return files.map((file, i) => {
    const number = NAME.exec(file)?.[1]
    if (!number) throw new Error(`${file}: call it like 0017-order-hour.sql`)
    if (Number(number) !== i + 1) throw new Error(`${file}: number ${String(i + 1).padStart(4, '0')} was expected`)
    // Git may change line ends on Windows. The fingerprint must not change with them.
    const sql = readFileSync(`${folder}/${file}`, 'utf8').replaceAll('\r\n', '\n')
    if (/^\s*(begin|commit|rollback)\s*;/im.test(sql.replace(/\$(\w*)\$[\s\S]*?\$\1\$/g, ''))) throw new Error(`${file}: leave out begin and commit, each file is one step already`)
    return { number, file, sql, print: createHash('sha256').update(sql).digest('hex') }
  })
}

/** Which files still have to run. Stops when the past was changed. */
export function missing(changes, done) {
  for (const d of done) {
    const c = changes.find(c => c.number === d.number)
    if (!c) throw new Error(`${d.number} ran here before, but its file is gone`)
    if (c.print !== d.print) throw new Error(`${c.file} was edited after it ran. Put it back, and write a new file`)
  }
  return changes.slice(done.length)
}

export async function changeDatabase(db, folder, look = false) {
  const changes = readChanges(folder)
  await db.query(`select pg_advisory_lock(hashtext('thezeroapp-changes'))`)     // one at a time
  try {
    const known = (await db.query(`select to_regclass('public.database_changes') t`)).rows[0].t
    const done = known ? (await db.query('select number, print from database_changes order by number')).rows : []
    const todo = missing(changes, done)
    if (look) return todo.map(c => c.file)
    if (!known) await db.query('create table database_changes (number text primary key, file text not null, print text not null, ran_at timestamptz not null default now(), ms int not null)')
    for (const c of todo) {
      const start = Date.now()
      await db.query('begin')
      try {
        await db.query(`set local lock_timeout = '3s'`)                         // a busy table stops us, not the visitors
        await db.query(c.sql)
        await db.query('insert into database_changes (number, file, print, ms) values ($1, $2, $3, $4)', [c.number, c.file, c.print, Date.now() - start])
        await db.query('commit')
      } catch (err) {
        await db.query('rollback').catch(() => {})
        throw new Error(`${c.file} did not run, nothing of it was kept: ${err.message}`)
      }
    }
    return todo.map(c => c.file)
  } finally { await db.query(`select pg_advisory_unlock(hashtext('thezeroapp-changes'))`).catch(() => {}) }
}

if (import.meta.main) {
  const { default: pg } = await import('pg')
  const look = process.argv.includes('--look'), db = new pg.Client({ connectionString: process.env.OWNER_DATABASE_URL })
  try {
    if (!process.env.OWNER_DATABASE_URL) throw new Error('OWNER_DATABASE_URL is missing')
    await db.connect()
    const ran = await changeDatabase(db, 'db/changes', look)
    console.log(ran.length ? `${look ? 'Would run' : 'Ran'}: ${ran.join(', ')}` : 'Nothing to change')
  } catch (err) { console.error(`STOP. ${err.message}`); process.exitCode = 1 } finally { await db.end().catch(() => {}) }
}

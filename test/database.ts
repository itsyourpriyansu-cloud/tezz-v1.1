// A private PostgreSQL only for the tests, in .local/pg. Your other databases are never touched.
import { execFileSync, spawnSync } from 'node:child_process'
import { existsSync, mkdirSync } from 'node:fs'
import pg from 'pg'
import { changeDatabase } from '../ops/change-database.mjs'

const BIN = process.env.PG_BIN ?? 'C:/Program Files/PostgreSQL/18/bin'
const PORT = Number(process.env.TEST_PG_PORT ?? 55433)
const DATA = '.local/pg'
const owner = (database: string) => `postgres://postgres@127.0.0.1:${PORT}/${database}`
const run = (tool: string, ...args: string[]) => execFileSync(`${BIN}/${tool}`, args, { stdio: 'ignore' })

export function startDatabase() {
  if (!existsSync(DATA)) {
    mkdirSync('.local', { recursive: true })
    // No password: only this computer can connect, and it holds made-up people.
    run('initdb', '-D', DATA, '-U', 'postgres', '-A', 'trust', '-E', 'UTF8', '--no-locale')
  }
  if (spawnSync(`${BIN}/pg_ctl`, ['-D', DATA, 'status'], { stdio: 'ignore' }).status !== 0) {
    run('pg_ctl', '-D', DATA, '-w', '-l', `${DATA}.log`, '-o', `-p ${PORT} -c listen_addresses=127.0.0.1`, 'start')
  }
}
export const stopDatabase = () => run('pg_ctl', '-D', DATA, '-m', 'fast', 'stop')

async function asOwner<T>(database: string, work: (db: pg.Client) => Promise<T>): Promise<T> {
  const db = new pg.Client(owner(database))
  await db.connect()
  try { return await work(db) } finally { await db.end() }
}

/** An empty database, made by the same files and the same program as the real one. Gives back the address for the app. */
export async function freshDatabase(name: string): Promise<string> {
  await asOwner('postgres', async db => {
    await db.query(`select pg_advisory_lock(hashtext('roles'))`)
    for (const role of ['app_user', 'watcher']) {
      if (!(await db.query('select from pg_roles where rolname = $1', [role])).rowCount) await db.query(`create role ${role} login`)
    }
    await db.query(`drop database if exists ${name} with (force)`)
    await db.query(`create database ${name}`)
  })
  await asOwner(name, db => changeDatabase(db, 'db/changes', false))
  return `postgres://app_user@127.0.0.1:${PORT}/${name}`
}
/** For a test that has to look over the wall, or to turn the clock back. */
export const ownerQuery = (name: string, sql: string, values: unknown[] = []) => asOwner(name, async db => (await db.query(sql, values)).rows)

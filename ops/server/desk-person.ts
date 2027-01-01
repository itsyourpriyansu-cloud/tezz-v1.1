// Lets one person in to our own desk, or gives them a new authenticator code. Only on the server: sudo bash ops/server/desk-person.sh +919812345678 act
import { lock } from '../../src/core/secret.ts'
import { newAppSecret } from '../../src/modules/people/app-code.ts'

/** Gives back the secret for the authenticator app. It is shown once, and saved only locked. Whoever was signed in to the desk with the old one is out. */
export async function deskPerson(db: { query: (sql: string, values: unknown[]) => Promise<{ rows: any[] }> }, phone: string, level: string): Promise<string> {
  if (!/^\+91[6-9]\d{9}$/.test(phone) || !['look', 'act'].includes(level)) throw new Error('Say a number like +919812345678, and look or act')
  const { rows: [who] } = await db.query('insert into users (phone) values ($1) on conflict (phone) do update set phone = excluded.phone returning id', [phone]), secret = newAppSecret()
  await db.query('insert into desk_people (user_id, level, app_secret) values ($1, $2, $3) on conflict (user_id) do update set level = excluded.level, app_secret = excluded.app_secret, last_step = 0', [who.id, level, lock(secret, who.id)])
  await db.query(`delete from sessions where user_id = $1 and side = 'desk'`, [who.id])
  return secret
}

if (import.meta.main) {
  const { default: pg } = await import('pg'), db = new pg.Client({ connectionString: process.env.OWNER_DATABASE_URL })
  try {
    await db.connect()
    console.log(`Type this into your authenticator app, as a key based on time. It is shown only now:\n\n  ${await deskPerson(db, process.argv[2] ?? '', process.argv[3] ?? '')}\n`)
  } catch (err) { console.error(`STOP. ${(err as Error).message}`); process.exitCode = 1 } finally { await db.end().catch(() => {}) }
}

// Makes one sign-in link for a tester we know, without a code on WhatsApp. Only on the server: sudo bash ops/server/first-link.sh seller
import { newToken, sha256 } from '../../src/core/secret.ts'
import { settings } from '../../src/core/settings.ts'

/** The secret stands behind the #. A browser never sends that part, so no log and no preview ever sees it. */
export async function firstLink(db: { query: (sql: string, values: unknown[]) => Promise<{ rows: any[] }> }, phone: string, side: string): Promise<string> {
  if (!/^\+91[6-9]\d{9}$/.test(phone) || !['seller', 'desk'].includes(side)) throw new Error('Say a number like +919812345678, and seller or desk')
  if (side === 'desk' && !(await db.query('select 1 from desk_people d join users u on u.id = d.user_id where u.phone = $1', [phone])).rows.length) throw new Error('This number is not let in to the desk yet. First run desk-person.sh')
  const { rows: [who] } = await db.query('insert into users (phone) values ($1) on conflict (phone) do update set phone = excluded.phone returning id', [phone]), token = newToken()
  await db.query(`insert into first_links (user_id, side, token_hash, ends_at) values ($1, $2, $3, now() + interval '24 hours')
    on conflict (user_id, side) do update set token_hash = excluded.token_hash, ends_at = excluded.ends_at`, [who.id, side, sha256(token)])
  return `${side === 'desk' ? settings.deskSite : settings.sellerSite}/sign-in#first=${token}`
}

if (import.meta.main) {
  const { default: pg } = await import('pg'), db = new pg.Client({ connectionString: process.env.OWNER_DATABASE_URL })
  try {
    await db.connect()
    console.log(`Send this link only to that person. It works once, for 24 hours, and is shown only now:\n\n  ${await firstLink(db, process.env.FIRST_LINK_PHONE ?? '', process.argv[2] ?? '')}\n`)
  } catch (err) { console.error(`STOP. ${(err as Error).message}`); process.exitCode = 1 } finally { await db.end().catch(() => {}) }
}

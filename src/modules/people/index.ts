// Signing in and out. Buyers, sellers and the desk have separate sign-ins, each only on its own address.
import { type Db, did, inOneStep, one, pool } from '../../core/db.ts'
import { AppError } from '../../core/errors.ts'
import { type Body, name, phone, typed } from '../../core/input.ts'
import { limit } from '../../core/limits.ts'
import { newToken, sha256, unlock } from '../../core/secret.ts'
import { anyone, type Call, desk, person, type Person, type Route, type Side, signedIn } from '../../http/route.ts'
import { stepOf } from './app-code.ts'
import { checkCode, sendCode } from './codes.ts'
import { useFirstLink } from './first-link.ts'

export { checkCode, sendCode } from './codes.ts'

const DAYS = { buyer: 90, seller: 90, desk: 0.5 } as const satisfies Record<Side, number>

export type Session = { person: Person; token: string; appCodeOk: boolean; deskLevel: 'look' | 'act' | null }
/** Who sits behind this cookie? Only on the side it was made for. */
export async function sessionOf(token: string | undefined, side: Side): Promise<Session | undefined> {
  if (!token) return undefined
  const s = await one(pool, `select u.id, u.phone, u.name, s.app_code_ok, d.level from sessions s join users u on u.id = s.user_id left join desk_people d on d.user_id = u.id and s.side = 'desk'
    where s.token_hash = $1 and s.side = $2 and s.ends_at > now()`, [sha256(token), side])
  if (!s || (side === 'desk' && !s.level)) return undefined
  return { person: { id: s.id, phone: s.phone, name: s.name }, token, appCodeOk: s.app_code_ok, deskLevel: s.level }
}

async function askCode({ body, ip, side }: Call) {
  const to = phone(body.phone)
  // The desk answers the same to everybody, so nobody can find out who works there.
  const send = side !== 'desk' || await did(pool, 'select from desk_people d join users u on u.id = d.user_id where u.phone = $1', [to])
  return { sentTo: to.slice(-4), ask: await sendCode(to, 'sign_in', ip, side, send) }
}
async function signIn({ body, side, ip }: Call) {
  const from = phone(body.phone)
  await checkCode(from, 'sign_in', body, ip)
  const u = await one<Person>(pool, `insert into users (phone) values ($1) on conflict (phone) do update set phone = excluded.phone returning id, phone, name`, [from])
  if (side === 'buyer') await pool.query('select prove_phone($1)', [from])
  return letIn(pool, u!, side)
}
async function letIn(db: Pick<Db, 'query'>, u: Person, side: Side) {
  const token = newToken()
  await db.query('insert into sessions (token_hash, user_id, side, ends_at) values ($1, $2, $3, now() + make_interval(hours => $4))',
  [sha256(token), u.id, side, DAYS[side] * 24])
  return signedIn(token, { name: u.name })
}
/** A tester with a link of ours. In one step, so a link is used up only when the sign-in is there. */
async function signInByLink({ body, side, ip }: Call) {
  await limit(`first-link:${ip}`, 20, 60)
  return inOneStep(async db => letIn(db, await useFirstLink(db, typed(body.link), side), side))
}
async function saveName(me: Person, body: Body) {
  const n = name(body.name, 'name', 60)
  await pool.query('update users set name = $2 where id = $1', [me.id, n])
  return { name: n }
}
/** The second code of the desk. Each code works once. */
async function enterAppCode(me: Person, token: string, code: unknown) {
  await limit(`app-code:${me.id}`, 5, 15)
  const d = await one<{ app_secret: string; last_step: number }>(pool, 'select app_secret, last_step from desk_people where user_id = $1', [me.id])
  const secret = d && unlock(d.app_secret, me.id), step = secret ? stepOf(secret, typed(code), d.last_step) : undefined
  if (!step || !await did(pool, 'update desk_people set last_step = $2 where user_id = $1 and last_step < $2', [me.id, step])) throw new AppError('WRONG_CODE')
  await pool.query('update sessions set app_code_ok = true where token_hash = $1', [sha256(token)])
  return { ok: true }
}

const sides = ['buyer', 'seller', 'desk'] as const
export const routes: Route[] = [
  ...sides.flatMap(side => [
    anyone(side, 'POST', '/api/sign-in/code', askCode),
    anyone(side, 'POST', '/api/sign-in', signIn),
    anyone(side, 'POST', '/api/sign-out', async c => {
      const token = cookieOf(c.headers.cookie)
      if (token) await pool.query('delete from sessions where token_hash = $1', [sha256(token)])
      return signedIn(null, { ok: true })
    }),
  ]),
  ...(['seller', 'desk'] as const).map(side => anyone(side, 'POST', '/api/sign-in/link', signInByLink)),
  ...(['buyer', 'seller'] as const).flatMap(side => [
    person(side, 'GET', '/api/me', c => ({ name: c.person.name, phoneEnds: c.person.phone.slice(-4) })),
    person(side, 'PUT', '/api/me', c => saveName(c.person, c.body)),
    person(side, 'POST', '/api/sign-out-everywhere', async c => {
      await pool.query('delete from sessions where user_id = $1', [c.person.id])
      return signedIn(null, { ok: true })
    }),
  ]),
  desk('code', 'POST', '/api/app-code', c => enterAppCode(c.person, c.token, c.body.code)),
]

/** `__Host-` makes the browser send it only to this one address, and only over https. */
export const COOKIE = '__Host-session'
export const cookieOf = (header: string | undefined) => new RegExp(`(?:^|; )${COOKIE}=([\\w-]{32})(?:;|$)`).exec(header ?? '')?.[1]
export const cookieFor = (token: string | null, side: Side) => `${COOKIE}=${token ?? ''}; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=${token ? DAYS[side] * 86_400 : 0}`

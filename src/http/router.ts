// All addresses of the app, and the one place that decides who may use them.
import { AppError } from '../core/errors.ts'
import { many, pool } from '../core/db.ts'
import { routes as ai } from '../modules/ai/index.ts'
import { routes as desk } from '../modules/desk/index.ts'
import { routes as flows } from '../modules/flows/index.ts'
import { routes as helper } from '../modules/helper/index.ts'
import { routes as instagram } from '../modules/instagram/index.ts'
import { routes as items } from '../modules/items/index.ts'
import { routes as mine } from '../modules/mine/index.ts'
import { routes as money } from '../modules/money/index.ts'
import { routes as news } from '../modules/news/index.ts'
import { routes as offers } from '../modules/offers/index.ts'
import { routes as orders } from '../modules/orders/index.ts'
import { cookieOf, routes as people, sessionOf } from '../modules/people/index.ts'
import { routes as photos } from '../modules/photos/index.ts'
import { routes as excel } from '../modules/excel/index.ts'
import { routes as plan } from '../modules/plan/index.ts'
import { routes as shops } from '../modules/shops/index.ts'
import { routes as talks } from '../modules/talks/index.ts'
import { routes as voice } from '../modules/voice/index.ts'
import { may, type Right, type Role } from '../rules/rights.ts'
import type { Ask, Member, Person, Route, Side } from './route.ts'

export const routes: readonly Route[] = [...people, ...shops, ...items, ...excel, ...photos, ...offers, ...orders, ...plan,
  ...money, ...ai, ...talks, ...instagram, ...flows, ...news, ...mine, ...helper,
  ...voice, ...desk]

type Found = { route: Route; names: string[]; pattern: RegExp }
const table = new Map<string, Found[]>()
for (const route of routes) {
  const names: string[] = [], pattern = new RegExp(`^${route.path.replace(/:(\w+)/g, (_, name) => { names.push(name); return '([^/]{1,200})' })}$`), key = `${route.side} ${route.method}`
  table.set(key, [...table.get(key) ?? [], { route, names, pattern }])
}
/** Addresses without a blank win, so "/plan/undo" is never read as the work called "undo". */
for (const list of table.values()) list.sort((a, b) => a.names.length - b.names.length)

export function findRoute(side: Side, method: string, path: string): { route: Route; params: Record<string, string> } | undefined {
  for (const { route, names, pattern } of table.get(`${side} ${method}`) ?? []) {
    const m = pattern.exec(path)
    if (!m) continue
    try { return { route, params: Object.fromEntries(names.map((name, i) => [name, decodeURIComponent(m[i + 1]!)])) } } catch { return undefined }
  }
  return undefined
}

/** Is this person at work in this shop, and may they do this? */
export async function memberOf(userId: string, handle: string | undefined, right: Right): Promise<Member> {
  const shop = (await many<{ id: string; handle: string; role: Role }>(pool, 'select id, handle, role from my_shops($1)', [userId])).find(s => s.handle === handle)
  if (!shop) throw new AppError('NOT_YOUR_SHOP')
  if (!may(shop.role, right)) throw new AppError('OWNER_ONLY')
  return { storeId: shop.id, handle: shop.handle, userId, role: shop.role }
}

/** Checks who is asking. Everything that says no does it here, before the body is read. */
export async function admit(route: Route, ask: Ask): Promise<{ person?: Person; me?: Member; token?: string }> {
  const { who } = route
  if (who.kind === 'anyone') return {}
  const s = await sessionOf(cookieOf(ask.headers.cookie), ask.side)
  if (who.kind === 'maybe_person') return { person: s?.person }
  if (!s) throw new AppError('LOGIN_NEEDED')
  if (who.kind === 'person') return { person: s.person }
  if (who.kind === 'member') return { me: await memberOf(s.person.id, ask.params.shop, who.right) }
  if (who.level !== 'code' && !s.appCodeOk) throw new AppError('APP_CODE_NEEDED')
  if (who.level === 'act' && s.deskLevel !== 'act') throw new AppError('LEVEL_TOO_LOW')
  return { person: s.person, token: s.token }
}

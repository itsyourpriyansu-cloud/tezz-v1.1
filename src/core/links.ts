// Private links. Whoever has one may see that one thing, so each is long, random, and ends after a year.
import { type Db, one, pool } from './db.ts'
import { AppError } from './errors.ts'
import { type LinkKind, privateLink, sha256 } from './secret.ts'
import { settings } from './settings.ts'

const PAGE = { order: 'o', quote: 'q', chat: 'c', driver: 'd' } as const satisfies Record<LinkKind, string>

/** The link of one thing, as a full address. Asked for again, it is the same one. */
export async function linkTo(db: Db, kind: LinkKind, id: string): Promise<string> {
  const token = privateLink(kind, id)
  await db.query(`insert into links (token_hash, store_id, kind, about_id) values ($1, current_shop(), $2, $3) on conflict (token_hash) do update set ends_at = excluded.ends_at where links.ends_at < now() + interval '11 months'`,
  [sha256(token), kind, id])
  return `${settings.buyerSite}/${PAGE[kind]}/${token}`
}

export type Opened = { storeId: string; id: string; hash: string }
export async function openLink(kind: LinkKind, token: string | undefined): Promise<Opened> {
  const hash = sha256(token ?? '')
  const l = await one(pool, 'select * from open_link($1)', [hash])
  if (!l || l.kind !== kind) throw new AppError('LINK_NOT_FOUND')
  if (l.is_over) throw new AppError('LINK_ENDED')
  return { storeId: l.store_id, id: l.about_id, hash }
}

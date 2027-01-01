// The sign-in link for a tester we know, for as long as no code can be sent. Only ops/server/first-link.ts makes one.
import { type Db, one } from '../../core/db.ts'
import { AppError } from '../../core/errors.ts'
import { sha256 } from '../../core/secret.ts'
import type { Person, Side } from '../../http/route.ts'

/** Passes once: of two taps at the same moment only one finds the line. Wrong, used and ended links all get the same words. */
export async function useFirstLink(db: Db, link: string, side: Side): Promise<Person> {
  const u = await one<Person>(db, `delete from first_links f using users u where f.token_hash = $1 and f.side = $2 and f.ends_at > now() and u.id = f.user_id
    and (f.side <> 'desk' or exists (select from desk_people where user_id = u.id)) returning u.id, u.phone, u.name`, [sha256(link), side])
  if (!u) throw new AppError('FIRST_LINK_OVER')
  return u
}

// A shop's posts on Instagram and Facebook. Only the words and the hour, so a seller finds the right one.
import type { Post } from '../../connections/meta.ts'
import { type Db, inShop, many, one } from '../../core/db.ts'
import { kindOf, problem } from '../../core/log.ts'
import { type Account, accountsOf, type Place, postSide } from './accounts.ts'

const savePosts = async (db: Db, account: string, posts: Post[]) => {
  for (const p of posts) await db.query(`insert into posts (store_id, account_id, external_id, words, made_at) values (current_shop(), $1, $2, $3, $4)
    on conflict (account_id, external_id) do update set words = excluded.words`, [account, p.id, p.words.slice(0, 500), p.at])
}
const TITLE = `coalesce(nullif(left(btrim(split_part(btrim(p.words), E'\\n', 1)), 60), ''), 'A post without words')`
export type Titled = { id: string; title: string; at: Date; place: Place }
/** The newest of both pages. */
export const postsNow = (db: Db) => many<Titled>(db, `select p.external_id "id", ${TITLE} "title", p.made_at "at", a.channel "place" from posts p join channel_accounts a on a.id = p.account_id and a.state <> 'off'
  order by p.made_at desc limit 40`)
/** Asked again after five minutes. When Meta does not answer, the ones we know are good enough. */
export async function freshPosts(storeId: string): Promise<void> {
  await Promise.all((await inShop(storeId, accountsOf, true)).map(async a => {
    const there = postSide(a.channel)
    if (!a.on || a.fresh || !there) return
    try {
      const posts = await there.posts(a.there)
      await inShop(storeId, async db => { await savePosts(db, a.id, posts); await db.query('update channel_accounts set posts_at = now() where id = $1', [a.id]) })
    } catch (err) { problem(`${a.channel}_posts_failed`, kindOf(err)) }
  }))
}
/** When this post was made. A comment does not say it. */
export async function madeAt(storeId: string, a: Account, post: string): Promise<Date> {
  const known = await inShop(storeId, db => one<{ at: Date }>(db, 'select made_at "at" from posts where account_id = $1 and external_id = $2', [a.id, post]), true)
  if (known) return known.at
  const found = await postSide(a.channel)?.post(a.there, post)
  if (found) await inShop(storeId, db => savePosts(db, a.id, [found]))
  return found?.at ?? new Date(0)                             // unknown: then it is not "the next post"
}

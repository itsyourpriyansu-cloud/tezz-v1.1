// Instagram, with the shop's own account. Written from Meta's documents and not yet tried with a real account.
import { settings } from '../core/settings.ts'
import { type Answer, changesOf, type Entry, get, type News, onlyInTests, type Post, type PostSide, send, signedEntries, signedPerson, talkNews, word } from './meta.ts'

const GRAPH = 'https://graph.instagram.com', AT = `${GRAPH}/${settings.metaVersion}`, SIGN_IN = 'https://www.instagram.com/oauth/authorize', BACK = `${settings.sellerSite}/instagram`
const RIGHTS = 'instagram_business_basic,instagram_business_manage_comments,instagram_business_manage_messages'
const endOf = (seconds: unknown) => new Date(Date.now() + Number(seconds ?? 0) * 1000), postOf = (p: Answer): Post => ({ id: String(p.id), words: String(p.caption ?? ''), at: new Date(p.timestamp) })

const meta: PostSide = {
  signInAt: state => `${SIGN_IN}?${new URLSearchParams({ client_id: settings.instagramAppId, redirect_uri: BACK, response_type: 'code', scope: RIGHTS, state })}`,
  async connect(code) {
    const app = { client_id: settings.instagramAppId, client_secret: settings.instagramSecret }
    const short = await get('POST', 'https://api.instagram.com/oauth/access_token', '', new URLSearchParams({ ...app, grant_type: 'authorization_code', redirect_uri: BACK, code }))
    const first = (short.data?.[0] ?? short).access_token as string
    const long = await get('GET', `${GRAPH}/access_token?${new URLSearchParams({ grant_type: 'ig_exchange_token', client_secret: settings.instagramSecret, access_token: first })}`, '')
    const key = long.access_token as string, me = await get('GET', `${AT}/me?fields=id,user_id,username`, key)
    await get('POST', `${AT}/me/subscribed_apps?subscribed_fields=comments,messages`, key)
    return { id: String(me.user_id), by: String(me.id), name: String(me.username), key, keyEndsAt: endOf(long.expires_in) }
  },
  async renew(a) {
    const r = await get('GET', `${GRAPH}/refresh_access_token?${new URLSearchParams({ grant_type: 'ig_refresh_token', access_token: a.key })}`, '')
    return { key: r.access_token as string, keyEndsAt: endOf(r.expires_in) }
  },
  leave: async a => { await get('DELETE', `${AT}/me/subscribed_apps`, a.key) },
  posts: async a => ((await get('GET', `${AT}/me/media?fields=id,caption,timestamp&limit=30`, a.key)).data as Answer[]).map(postOf),
  post: (a, id) => get('GET', `${AT}/${encodeURIComponent(id)}?fields=id,caption,timestamp`, a.key).then(postOf, () => undefined),
  nameOf: (a, person) => get('GET', `${AT}/${encodeURIComponent(person)}?fields=name,username`, a.key).then(p => p.name || p.username, () => undefined),
  toCommenter: (a, comment, text) => send(`${AT}/${a.id}/messages`, a.key, { recipient: { comment_id: comment }, message: { text } }),
  toPerson: (a, person, text) => send(`${AT}/${a.id}/messages`, a.key, { recipient: { id: person }, message: { text } }),
  underComment: (a, comment, text) => send(`${AT}/${encodeURIComponent(comment)}/replies`, a.key, { message: text }),
  read: (raw, headers) => signedEntries(raw, headers, settings.instagramSecret, 'instagram'),
  whoAsks: raw => signedPerson(raw, settings.instagramSecret),
}

/** What happened, out of one entry. Everything we do not know is left out. */
export const instagramNews = (entry: Entry): News[] => [
  ...changesOf(entry, 'comments').map(({ id, media, from, text }) => ({ kind: 'comment' as const, id: word(id, 100), post: word(media?.id, 100),
    from: word(from?.id, 100), name: word(from?.username, 60), text: word(text, 2200).trim() }))
    .filter(c => c.id && c.post && c.from && c.text),
  ...talkNews(entry),
]

/** Undefined until our app at Meta is ready. Then the page says that it is not connected yet. */
export let instagram: PostSide | undefined = settings.instagramAppId && settings.instagramSecret ? meta : undefined
export function replaceInstagram(by: PostSide | undefined) { onlyInTests(settings.live); instagram = by }

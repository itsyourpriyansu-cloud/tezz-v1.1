// A shop's own Facebook Page: comments under its posts, and Messenger. Written from Meta's documents and not yet tried with a real Page.
import { AppError } from '../core/errors.ts'
import { settings } from '../core/settings.ts'
import { type Answer, changesOf, type Entry, get, type News, onlyInTests, type Post, type PostSide, send, signedEntries, signedPerson, talkNews, word } from './meta.ts'

const AT = `https://graph.facebook.com/${settings.metaVersion}`, BACK = `${settings.sellerSite}/facebook`, HEARS = 'messages,message_echoes,message_edits,feed'
const postOf = (p: Answer): Post => ({ id: String(p.id), words: String(p.message ?? ''), at: new Date(p.created_time) })
const app = { client_id: settings.metaAppId, client_secret: settings.metaSecret }
/** Every message of ours answers one of theirs, inside the 24 hours. */
const write = (a: { id: string; key: string }, recipient: object, text: string) => send(`${AT}/${a.id}/messages`, a.key, { recipient, messaging_type: 'RESPONSE', message: { text } })

const meta: PostSide = {
  // Which rights are asked for stands in the login configuration of our app at Meta.
  signInAt: state => `https://www.facebook.com/${settings.metaVersion}/dialog/oauth?${new URLSearchParams({ client_id: settings.metaAppId, config_id: settings.facebookLogin, redirect_uri: BACK, response_type: 'code', state })}`,
  async connect(code) {
    const first = await get('GET', `${AT}/oauth/access_token?${new URLSearchParams({ ...app, redirect_uri: BACK, code })}`, '')
    // With a long key of the person, the key of the Page has no end.
    const key = (first.expires_in ? await get('GET', `${AT}/oauth/access_token?${new URLSearchParams({ ...app, grant_type: 'fb_exchange_token', fb_exchange_token: first.access_token })}`, '') : first).access_token as string
    const [me, pages] = await Promise.all([get('GET', `${AT}/me?fields=id`, key), get('GET', `${AT}/me/accounts?fields=id,name,access_token&limit=2`, key)]), page = pages.data?.[0]
    if (pages.data?.length !== 1) throw new AppError('ONE_PAGE')
    await get('POST', `${AT}/${page.id}/subscribed_apps?subscribed_fields=${HEARS}`, page.access_token)
    return { id: String(page.id), by: String(me.id), name: String(page.name).slice(0, 100), key: page.access_token }
  },
  leave: async a => { await get('DELETE', `${AT}/${a.id}/subscribed_apps`, a.key) },
  posts: async a => ((await get('GET', `${AT}/${a.id}/posts?fields=id,message,created_time&limit=30`, a.key)).data as Answer[]).map(postOf),
  post: (a, id) => get('GET', `${AT}/${encodeURIComponent(id)}?fields=id,message,created_time`, a.key).then(postOf, () => undefined),
  nameOf: (a, person) => get('GET', `${AT}/${encodeURIComponent(person)}?fields=first_name,last_name`, a.key).then(p => [p.first_name, p.last_name].filter(Boolean).join(' ') || undefined, () => undefined),
  toCommenter: (a, comment, text) => write(a, { comment_id: comment }, text),
  toPerson: (a, person, text) => write(a, { id: person }, text),
  underComment: (a, comment, text) => send(`${AT}/${encodeURIComponent(comment)}/comments`, a.key, { message: text }),
  read: (raw, headers) => signedEntries(raw, headers, settings.metaSecret, 'page'),
  whoAsks: raw => signedPerson(raw, settings.metaSecret),
}

/** "feed" tells everything about a Page: likes, posts, comments. Only comments count here. */
export const facebookNews = (entry: Entry): News[] => [
  ...changesOf(entry, 'feed').filter(v => v.item === 'comment' && v.comment_id).flatMap((v): News[] => {
    const id = word(v.comment_id, 100), post = word(v.post_id, 100), from = word(v.from?.id, 100), text = word(v.message, 2200).trim()
    if (v.verb === 'remove' || v.verb === 'delete') return [{ kind: 'deleted', id, comment: true }]
    if (!post || !from || !text) return []
    return v.verb === 'add' ? [{ kind: 'comment', id, post, from, name: word(v.from?.name, 60), text }] : v.verb === 'edited' || v.verb === 'edit' ? [{ kind: 'edited', id, text, comment: true }] : []
  }),
  ...talkNews(entry),
]

export let facebook: PostSide | undefined = settings.metaAppId && settings.metaSecret && settings.facebookLogin ? meta : undefined
export function replaceFacebook(by: PostSide | undefined) { onlyInTests(settings.live); facebook = by }

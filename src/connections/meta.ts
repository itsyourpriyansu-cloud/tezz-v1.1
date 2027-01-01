// What our three ways to Meta share: the shapes, one question to their servers, and the check of their signature.
import { createHmac, timingSafeEqual } from 'node:crypto'
import type { IncomingHttpHeaders } from 'node:http'

export type Channel = 'instagram' | 'facebook' | 'whatsapp'
/** `id`: Meta's number of the account. `key`: the shop's own key. `home`: on WhatsApp the business account that the number stands in. */
export type Account = { id: string; key: string; home?: string }
/** `keyEndsAt`: empty when the key has no end. `by`: who allowed it, by their number at our app. */
export type NewAccount = Account & { name: string; keyEndsAt?: Date; by?: string }
export type Post = { id: string; words: string; at: Date }
/** sent: it took it. later: surely not sent, too many right now. no: surely not sent, and trying again is useless. ended: the key is over. */
export type Sent = { result: 'sent' | 'later' | 'no' | 'ended'; id?: string; person?: string; code?: string }
export type News =
  | { kind: 'comment'; id: string; post: string; from: string; name: string; text: string }
  /** `name` and `phone`: only WhatsApp says them at once. */
  | { kind: 'message'; id: string; from: string; text: string; story: boolean; other: boolean; name?: string; phone?: string }
  /** The shop wrote in the app itself, or a greeting of the app or another program did. `at`: when, by Meta's clock. */
  | { kind: 'own'; id: string; to: string; text: string; at: number }
  /** `id`: of the message or the comment that was there before. */
  | { kind: 'edited'; id: string; text: string; comment: boolean }
  | { kind: 'deleted'; id: string; comment: boolean }
  /** Of a message that we sent. */
  | { kind: 'state'; id: string; state: 'arrived' | 'read' | 'refused'; code?: string }
  /** The same person has another number at Meta now. */
  | { kind: 'moved'; from: string; to: string; phone?: string }
  /** The seller ended the connection in the app itself. */
  | { kind: 'ended' }
export type Entry = { id: string; [more: string]: unknown }

export interface Side {
  /** Where the seller allows it, on Meta's own page. */
  signInAt(state: string): string
  connect(code: string): Promise<NewAccount>
  /** Only where a key has an end. */
  renew?(a: Account): Promise<{ key: string; keyEndsAt: Date }>
  leave(a: Account): Promise<void>
  nameOf?(a: Account, person: string): Promise<string | undefined>
  /** Throws when nobody answered: then it may have arrived. */
  toPerson(a: Account, person: string, text: string): Promise<Sent>
  /** One line for each thing that happened. Undefined when it was not signed by Meta, or is not for this channel. */
  read(raw: Buffer, headers: IncomingHttpHeaders): Entry[] | undefined
  /** Somebody asks Meta to delete what we have about them. Their number, or undefined when it was not signed by Meta. */
  whoAsks(raw: Buffer): string | undefined
}
/** Instagram and Facebook have posts with comments too. */
export interface PostSide extends Side {
  posts(a: Account): Promise<Post[]>
  post(a: Account, id: string): Promise<Post | undefined>
  /** The one private message that a comment allows. */
  toCommenter(a: Account, comment: string, text: string): Promise<Sent>
  underComment(a: Account, comment: string, text: string): Promise<Sent>
}

// ── asking ──
// 0 and 133010: WhatsApp's words for "this key" and "this number is not registered any more".
const KEY_ENDED = [190, 102, 0, 133010], TOO_MANY = [4, 17, 32, 613, 80001, 80002, 80006, 80007, 130429, 131048, 131056]
export type Answer = Record<string, any> & { error?: { code?: number; error_subcode?: number } }

async function ask(method: 'GET' | 'POST' | 'DELETE', url: string, key: string, body?: object | URLSearchParams): Promise<{ status: number; data: Answer }> {
  const json = body && !(body instanceof URLSearchParams)
  const res = await fetch(url, { method, signal: AbortSignal.timeout(15_000),
    headers: { ...(key ? { authorization: `Bearer ${key}` } : {}), ...(json ? { 'content-type': 'application/json' } : {}) }, body: json ? JSON.stringify(body) : body })
  return { status: res.status, data: await res.json().catch(() => ({})) as Answer }
}
/** For questions: an answer, or a fault with Meta's number and never the key. */
export async function get(method: 'GET' | 'POST' | 'DELETE', url: string, key: string, body?: URLSearchParams): Promise<Answer> {
  const { status, data } = await ask(method, url, key, body)
  if (status !== 200) throw Object.assign(new Error('META_SAID_NO'), { code: String(data.error?.code ?? status) })
  return data
}
export async function send(url: string, key: string, body: object): Promise<Sent> {
  const { status, data } = await ask('POST', url, key, body), code = data.error?.code ?? status
  if (status === 200) return { result: 'sent', id: data.message_id ?? data.messages?.[0]?.id ?? data.id, person: data.recipient_id }
  // Their own fault: nobody knows if it arrived, so it counts as no answer and never goes twice.
  if (status >= 500 && !TOO_MANY.includes(code)) throw Object.assign(new Error('NO_CLEAR_ANSWER'), { code: String(code) })
  return { result: KEY_ENDED.includes(code) ? 'ended' : status === 429 || TOO_MANY.includes(code) ? 'later' : 'no', code: String(code) }
}

// ── hearing ──
const list = (v: unknown) => Array.isArray(v) ? v as Record<string, any>[] : []
/** Meta signs the exact bytes with our app's secret. `object`: what the news is about, because one address hears all three. Many things in one letter become one line each. */
export function signedEntries(raw: Buffer, headers: IncomingHttpHeaders, secret: string, object: 'instagram' | 'page' | 'whatsapp_business_account'): Entry[] | undefined {
  const right = Buffer.from(`sha256=${createHmac('sha256', secret).update(raw).digest('hex')}`), given = Buffer.from(String(headers['x-hub-signature-256'] ?? ''))
  if (!secret || given.length !== right.length || !timingSafeEqual(given, right)) return undefined
  const body = JSON.parse(raw.toString()) as { object?: unknown; entry?: unknown }
  if (body.object !== object) return undefined
  return list(body.entry).filter((e): e is Entry => typeof e?.id === 'string')
    .flatMap(({ id, changes, messaging, standby }) => [...list(changes).map(c => ({ id, changes: [c] })), ...[...list(messaging), ...list(standby)].map(m => ({ id, messaging: [m] }))])
}
/** The letter that Meta sends when somebody asks for deletion: a signature, a dot, and who it is. */
export function signedPerson(raw: Buffer, secret: string): string | undefined {
  const [sign = '', said = ''] = (new URLSearchParams(raw.toString()).get('signed_request') ?? '').split('.')
  const given = Buffer.from(sign, 'base64url'), right = createHmac('sha256', secret).update(said).digest()
  if (!secret || given.length !== right.length || !timingSafeEqual(given, right)) return undefined
  try { return word(JSON.parse(Buffer.from(said, 'base64url').toString()).user_id, 100) || undefined } catch { return undefined }
}

export const word = (v: unknown, most: number) => typeof v === 'string' ? v.slice(0, most) : typeof v === 'number' ? String(v) : ''
/** What happened in talks. The same shape on Instagram and in Messenger. Everything we do not know is left out. */
export const talkNews = (entry: Entry): News[] => list(entry.messaging).flatMap((m): News[] => {
  const edit = m.message_edit
  if (edit?.mid) return word(edit.text, 2000).trim() ? [{ kind: 'edited', id: word(edit.mid, 400), text: word(edit.text, 2000).trim(), comment: false }] : []
  const { mid, text, attachments, reply_to: to, is_echo: own, is_deleted: gone } = m.message ?? {}, id = word(mid, 400), parts = list(attachments), said = word(text, 2000).trim()
  if (!id) return []
  if (gone) return [{ kind: 'deleted', id, comment: false }]
  if (own) return m.recipient?.id ? [{ kind: 'own', id, to: word(m.recipient.id, 100), text: said, at: Number(m.timestamp) || 0 }] : []
  const story = Boolean(to?.story) || parts.some(p => p.type === 'story_mention')
  return m.sender?.id ? [{ kind: 'message', id, from: word(m.sender.id, 100), text: said, story, other: parts.some(p => p.type !== 'story_mention') }] : []
})
export const changesOf = (entry: Entry, field: string) => list(entry.changes).filter(c => c.field === field).map(c => (c.value ?? {}) as Record<string, any>)
/** For tests. The real site refuses it. */
export const onlyInTests = (live: boolean) => { if (live) throw new Error('NOT_ON_THE_REAL_SITE') }

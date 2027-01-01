// An Instagram that exists only in the tests. It keeps what was sent, and it can say "too many", "no" or nothing at all.
import { createHmac } from 'node:crypto'
import type { IncomingHttpHeaders } from 'node:http'
import type * as Meta from '../../src/connections/meta.ts'
import type { Account, Post, PostSide, Sent } from '../../src/connections/meta.ts'

export const SECRET = 'only-for-tests'
export const sign = (raw: Buffer) => ({ 'content-type': 'application/json', 'x-hub-signature-256': `sha256=${createHmac('sha256', SECRET).update(raw).digest('hex')}` })
/** What Meta sends when a person asks it to delete what we have. */
export function askDeletion(person: string, secret = SECRET): Buffer {
  const said = Buffer.from(JSON.stringify({ algorithm: 'HMAC-SHA256', issued_at: 1, user_id: person })).toString('base64url')
  return Buffer.from(`signed_request=${createHmac('sha256', secret).update(said).digest('base64url')}.${said}`)
}
export type Way = 'private' | 'public' | 'talk'
export class PretendInstagram implements PostSide {
  /** The real check of Meta's signature. Given from outside, because its file may only be loaded after the settings are made. */
  readonly check: typeof Meta
  constructor(check: typeof Meta) { this.check = check }
  sent: { way: Way; to: string; text: string }[] = []
  feed: Post[] = []
  /** What the next messages get. Empty: they arrive. */
  answers: (Sent['result'] | 'silence')[] = []
  names = new Map<string, string>()
  commenters = new Map<string, string>()
  left = 0
  renewed = 0
  account = '17841400000000001'
  title = 'crumbstudio'
  object: 'instagram' | 'page' = 'instagram'
  signInAt(state: string) { return `https://${this.object}.test/allow?state=${state}` }
  async connect(code: string) { if (code === 'bad') throw Object.assign(new Error('no'), { code: '400' }); return { id: this.account, by: `by-${this.account}`, name: this.title, key: `key-of-${code}`, keyEndsAt: new Date(Date.now() + 60 * 86_400_000) } }
  async renew(): Promise<{ key: string; keyEndsAt: Date }> { this.renewed++; return { key: 'newer-key', keyEndsAt: new Date(Date.now() + 60 * 86_400_000) } }
  async leave() { this.left++ }
  async posts() { return this.feed }
  async post(_: Account, id: string) { return this.feed.find(p => p.id === id) }
  async nameOf(_: Account, person: string) { return this.names.get(person) }
  #send(way: Way, to: string, text: string): Sent {
    const now = this.answers.shift() ?? 'sent'
    if (now === 'silence') throw Object.assign(new Error('no answer'), { code: 'ETIMEDOUT' })
    if (now !== 'sent') return { result: now, code: now === 'no' ? '10' : now === 'later' ? '4' : '190' }
    this.sent.push({ way, to, text })
    return { result: 'sent', id: `mid-${this.sent.length}-${Date.now()}`, person: way === 'private' ? this.commenters.get(to) : undefined }
  }
  async toCommenter(_: Account, comment: string, text: string) { return this.#send('private', comment, text) }
  async toPerson(_: Account, person: string, text: string) { return this.#send('talk', person, text) }
  async underComment(_: Account, comment: string, text: string) { return this.#send('public', comment, text) }
  read(raw: Buffer, headers: IncomingHttpHeaders) { return this.check.signedEntries(raw, headers, SECRET, this.object) }
  whoAsks(raw: Buffer) { return this.check.signedPerson(raw, SECRET) }

  // ── what Meta would send us ──
  signed(entry: object): [Buffer, Record<string, string>] {
    const raw = Buffer.from(JSON.stringify({ object: this.object, entry: [{ id: this.account, time: Date.now(), ...entry }] }))
    return [raw, sign(raw)]
  }
  comment(id: string, post: string, from: string, text: string) {
    this.commenters.set(id, from)
    return this.signed({ changes: [{ field: 'comments', value: { id, text, media: { id: post }, from: { id: from, username: `user.${from}` } } }] })
  }
  message(id: string, from: string, text: string, more: object = {}) { return this.signed({ messaging: [{ sender: { id: from }, recipient: { id: this.account }, message: { mid: id, text, ...more } }] }) }
  own(id: string, to: string, text: string, after = 60) { return this.signed({ messaging: [{ timestamp: Date.now() + after * 1000, sender: { id: this.account }, recipient: { id: to }, message: { mid: id, text, is_echo: true } }] }) }
  deleted(id: string, from: string) { return this.signed({ messaging: [{ sender: { id: from }, recipient: { id: this.account }, message: { mid: id, is_deleted: true } }] }) }
}

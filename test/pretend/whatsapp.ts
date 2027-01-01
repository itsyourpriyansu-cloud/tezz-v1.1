// A shop's WhatsApp number that exists only in the tests. The people have a number at Meta, and most of them show their phone number too.
import type { IncomingHttpHeaders } from 'node:http'
import type * as Meta from '../../src/connections/meta.ts'
import type { Account, Entry, Sent, Side } from '../../src/connections/meta.ts'
import { SECRET, sign } from './instagram.ts'

type Person = { user: string; phone?: string; name?: string }
export class PretendWhatsapp implements Side {
  readonly check: typeof Meta
  readonly byNumber: (e: Entry) => Entry[]
  constructor(check: typeof Meta, byNumber: (e: Entry) => Entry[]) { this.check = check; this.byNumber = byNumber }
  sent: { to: string; text: string; id: string }[] = []
  answers: (Sent['result'] | 'silence' | 'one person')[] = []
  account = '200000000000001'
  home = '300000000000001'
  left = 0
  signInAt(state: string) { return `https://whatsapp.test/allow?state=${state}` }
  async connect(code: string) { if (code === 'bad') throw Object.assign(new Error('no'), { code: '100' }); return { id: this.account, home: this.home, by: 'by-whatsapp', name: '+91 00000 00001', key: `key-of-${code}` } }
  async leave() { this.left++ }
  async toPerson(_: Account, to: string, text: string): Promise<Sent> {
    const now = this.answers.shift() ?? 'sent'
    if (now === 'one person') return { result: 'later', code: '131056' }
    if (now === 'silence') throw Object.assign(new Error('no answer'), { code: 'ETIMEDOUT' })
    if (now !== 'sent') return { result: now, code: now === 'no' ? '131047' : now === 'later' ? '130429' : '190' }
    const id = `wamid.${this.sent.length + 1}.${Date.now()}`
    this.sent.push({ to, text, id })
    return { result: 'sent', id }
  }
  read(raw: Buffer, headers: IncomingHttpHeaders) { return this.check.signedEntries(raw, headers, SECRET, 'whatsapp_business_account')?.flatMap(this.byNumber) }
  whoAsks(raw: Buffer) { return this.check.signedPerson(raw, SECRET) }

  // ── what Meta would send us ──
  signed(field: string, value: object): [Buffer, Record<string, string>] {
    const raw = Buffer.from(JSON.stringify({ object: 'whatsapp_business_account', entry: [{ id: this.home, changes: [{ field, value: { messaging_product: 'whatsapp', metadata: { phone_number_id: this.account }, ...value } }] }] }))
    return [raw, sign(raw)]
  }
  /** One letter with the messages of several people, as Meta sends when much happens. */
  messages(...all: { id: string; from: Person; more: object }[]) {
    return this.signed('messages', { contacts: all.map(({ from: p }) => ({ user_id: p.user, ...(p.phone ? { wa_id: p.phone.slice(1) } : {}), profile: { name: p.name ?? '' } })),
      messages: all.map(({ id, from: p, more }) => ({ id, from_user_id: p.user, ...(p.phone ? { from: p.phone.slice(1) } : {}), ...more })) })
  }
  message(id: string, from: Person, text: string) { return this.messages({ id, from, more: { type: 'text', text: { body: text } } }) }
  state(id: string, status: string, code?: number) { return this.signed('messages', { statuses: [{ id, status, ...(code ? { errors: [{ code }] } : {}) }] }) }
  own(id: string, to: Person, text: string, after = 60, only: object = {}) { return this.signed('smb_message_echoes', { message_echoes: [{ id, timestamp: String(Math.floor(Date.now() / 1000) + after), to_user_id: to.user, to: to.phone?.slice(1), ...only, type: 'text', text: { body: text } }] }) }
  ended() { return this.signed('account_update', { metadata: undefined, event: 'PARTNER_REMOVED', waba_info: { waba_id: this.home } }) }
}

// Messages to phones, over our own WhatsApp number. Written from Meta's documents and not yet tried with a real account.
import { AppError } from '../core/errors.ts'
import { settings } from '../core/settings.ts'

/** One line with one button. The words are the blanks of a template that Meta approved. */
export type Alert = { to: string; template: string; words: string[]; text: string; button: string; link: string }
/** sent: Meta took it. later: surely not sent, try again. no: surely not sent, and trying again is useless. */
export type Sent = { result: 'sent' | 'later' | 'no'; id?: string; code?: string }
export interface Phones {
  sendCode(phone: string, code: string): Promise<void>
  sendAlert(alert: Alert): Promise<Sent>
}

const TEMPLATE_LANGUAGE = 'en'
async function toMeta(to: string, name: string, words: string[], buttonEnd: string): Promise<Sent> {
  const text = (t: string) => ({ type: 'text', text: t })
  const res = await fetch(`https://graph.facebook.com/${settings.metaVersion}/${settings.whatsappPhoneId}/messages`, {
    method: 'POST', signal: AbortSignal.timeout(10_000), headers: { authorization: `Bearer ${settings.whatsappToken}`, 'content-type': 'application/json' },
    body: JSON.stringify({
      messaging_product: 'whatsapp', to: to.slice(1), type: 'template',
      template: { name, language: { code: TEMPLATE_LANGUAGE }, components: [
      { type: 'body', parameters: words.map(text) }, { type: 'button', sub_type: 'url', index: '0', parameters: [text(buttonEnd)] }] },
    }),
  })
  const data = await res.json().catch(() => ({})) as { messages?: { id: string }[]; error?: { code?: number } }
  if (res.ok) return { result: 'sent', id: data.messages?.[0]?.id }
  return { result: res.status === 429 || res.status >= 500 ? 'later' : 'no', code: String(data.error?.code ?? res.status) }
}

const meta: Phones = {
  async sendCode(phone, code) {
    const sent = await toMeta(phone, 'sign_in_code', [code], code)
    if (sent.result !== 'sent') throw new AppError('BUSY')
  },
  sendAlert: a => toMeta(a.to, a.template, a.words, new URL(a.link).pathname.slice(1)),
}
const notConnected: Phones = {
  sendCode() { throw new AppError('NOT_CONNECTED') },
  async sendAlert() { return { result: 'no', code: 'NOT_CONNECTED' } },
}

export let phones: Phones = settings.whatsappToken && settings.whatsappPhoneId ? meta : notConnected
/** For tests. The real site refuses it. */
export function replacePhones(by: Phones) {
  if (settings.live) throw new Error('NOT_ON_THE_REAL_SITE')
  phones = by
}

// A shop's own WhatsApp number, which stays in the seller's WhatsApp Business app. Written from Meta's documents and not yet tried with a real number.
// Our own number, for codes and alerts, is another thing: phones.ts.
import { AppError } from '../core/errors.ts'
import { settings } from '../core/settings.ts'
import { type Answer, changesOf, type Entry, get, type News, onlyInTests, send, type Side, signedEntries, signedPerson, word } from './meta.ts'

const AT = `https://graph.facebook.com/${settings.metaVersion}`, BACK = `${settings.sellerSite}/whatsapp`, RIGHT = 'whatsapp_business_management'
const app = { client_id: settings.metaAppId, client_secret: settings.metaSecret }
/** "IN.1349..." is a person whose phone number we do not know. Everything else is a phone number without the plus. */
const hidden = (person: string) => /^[A-Z]{2}\./.test(person)

const meta: Side = {
  // Meta's documents open this page with a script of theirs. We open the same page by its address, so no foreign script runs on the seller's side.
  signInAt: state => `https://www.facebook.com/${settings.metaVersion}/dialog/oauth?${new URLSearchParams({ client_id: settings.metaAppId, config_id: settings.whatsappLogin, redirect_uri: BACK,
    response_type: 'code', override_default_response_type: 'true', extras: JSON.stringify({ setup: {}, featureType: 'whatsapp_business_app_onboarding', sessionInfoVersion: '3' }), state })}`,
  async connect(code) {
    const key = (await get('GET', `${AT}/oauth/access_token?${new URLSearchParams({ ...app, redirect_uri: BACK, code })}`, '')).access_token as string
    const { data: about } = await get('GET', `${AT}/debug_token?${new URLSearchParams({ input_token: key })}`, `${settings.metaAppId}|${settings.metaSecret}`)
    const homes = (about?.granular_scopes as Answer[] | undefined)?.find(s => s.scope === RIGHT)?.target_ids as string[] | undefined ?? []
    const numbers = (await Promise.all(homes.slice(0, 5).map(async home =>
      ((await get('GET', `${AT}/${home}/phone_numbers?fields=id,display_phone_number,is_on_biz_app,platform_type,last_onboarded_time`, key)).data as Answer[]).map(n => ({ ...n, home }) as Answer)))).flat()
    // The one they chose just now. It has to be usable from outside already, because we never register or move a number.
    const n = numbers.filter(n => n.is_on_biz_app || n.platform_type === 'CLOUD_API').sort((a, b) => String(b.last_onboarded_time ?? '').localeCompare(String(a.last_onboarded_time ?? '')))[0]
    if (!n) throw new AppError('NO_NUMBER')
    await get('POST', `${AT}/${n.home}/subscribed_apps`, key)
    return { id: String(n.id), home: n.home, by: word(about?.user_id, 100) || undefined, name: String(n.display_phone_number), key }
  },
  leave: async a => { await get('DELETE', `${AT}/${a.home}/subscribed_apps`, a.key) },
  toPerson: (a, person, text) => send(`${AT}/${a.id}/messages`, a.key, { messaging_product: 'whatsapp', recipient_type: 'individual', ...(hidden(person) ? { recipient: person } : { to: person }), type: 'text', text: { body: text } }),
  read: (raw, headers) => signedEntries(raw, headers, settings.metaSecret, 'whatsapp_business_account')?.flatMap(byNumber),
  whoAsks: raw => signedPerson(raw, settings.metaSecret),
}

/** One letter can hold many people. It becomes one line for each thing, with only its own person in it, under the number of the shop. */
export function byNumber(entry: Entry): Entry[] {
  const c = (entry.changes as Answer[] | undefined)?.[0], v = (c?.value ?? {}) as Answer, at = word(v.metadata?.phone_number_id, 100)
  if (c?.field === 'account_update') return [{ ...entry, id: word(v.waba_info?.waba_id, 100) || entry.id }]
  if (!at || !c) return []
  const people = (Array.isArray(v.contacts) ? v.contacts : []) as Answer[]
  return ['messages', 'message_echoes', 'statuses'].flatMap(part => ((Array.isArray(v[part]) ? v[part] : []) as Answer[]).map(one => ({ id: at, changes: [{ field: c.field, value: { [part]: [one],
    contacts: people.filter(p => (p.user_id && p.user_id === one.from_user_id) || (p.wa_id && p.wa_id === one.from)) } }] })))
}
/** The words of any message: written ones, a button, or what stands under a photo. */
const wordsOf = (m: Answer = {}) => word(m.text?.body ?? m.button?.text ?? m.interactive?.button_reply?.title ?? m.interactive?.list_reply?.title ?? m[m.type]?.caption, 2000).trim()
const STATES: Record<string, 'arrived' | 'read' | 'refused'> = { delivered: 'arrived', read: 'read', failed: 'refused' }
const WORDS_ONLY = ['text', 'button', 'interactive']

/** An edit, a deletion, or nothing of both. The same for the buyer and for the seller in the app. */
const change = (m: Answer): News[] | undefined => m.type === 'revoke' ? [{ kind: 'deleted', id: word(m.revoke?.original_message_id, 400), comment: false }]
  : m.type === 'edit' ? wordsOf(m.edit?.message) ? [{ kind: 'edited', id: word(m.edit.original_message_id, 400), text: wordsOf(m.edit.message), comment: false }] : [] : undefined

export const whatsappNews = (entry: Entry): News[] => [
  ...changesOf(entry, 'messages').flatMap(v => [
    ...((v.messages ?? []) as Answer[]).flatMap((m): News[] => {
      const from = word(m.from_user_id ?? m.from, 200), phone = /^\d{8,15}$/.test(m.from ?? '') ? `+${m.from}` : undefined, id = word(m.id, 400)
      if (m.type === 'system') return m.system?.previous_user_id && m.system.user_id ? [{ kind: 'moved', from: word(m.system.previous_user_id, 200), to: word(m.system.user_id, 200), phone: /^\d{8,15}$/.test(m.system.wa_id ?? '') ? `+${m.system.wa_id}` : undefined }] : []
      if (!id || !from || m.group_id || m.type === 'reaction') return []
      return change(m) ?? [{ kind: 'message', id, from, phone, name: word(v.contacts?.[0]?.profile?.name, 60), text: wordsOf(m), story: false, other: !WORDS_ONLY.includes(m.type) }]
    }),
    ...((v.statuses ?? []) as Answer[]).flatMap((s): News[] => STATES[s.status] && s.id
      ? [{ kind: 'state', id: word(s.id, 400), state: STATES[s.status]!, code: word(s.errors?.[0]?.code, 20) || undefined }] : []),
  ]),
  ...changesOf(entry, 'smb_message_echoes').flatMap(v => ((v.message_echoes ?? []) as Answer[]).flatMap((m): News[] => change(m)
    ?? (m.id && (m.to_user_id ?? m.to) ? [{ kind: 'own', id: word(m.id, 400), to: word(m.to_user_id ?? m.to, 200), text: wordsOf(m), at: Number(m.timestamp) * 1000 || 0 }] : []))),
  ...changesOf(entry, 'account_update').flatMap((v): News[] => v.event === 'PARTNER_REMOVED' ? [{ kind: 'ended' }] : []),
]

export let whatsapp: Side | undefined = settings.metaAppId && settings.metaSecret && settings.whatsappLogin ? meta : undefined
export function replaceWhatsapp(by: Side | undefined) { onlyInTests(settings.live); whatsapp = by }

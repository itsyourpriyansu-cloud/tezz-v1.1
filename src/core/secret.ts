// Everything that must not be guessed. Keys have numbers, so one can be changed while the old one still opens old things.
import { createCipheriv, createDecipheriv, createHash, createHmac, randomBytes, timingSafeEqual } from 'node:crypto'
import { type Key, settings } from './settings.ts'

export const sha256 = (text: string) => createHash('sha256').update(text).digest('hex')
const sign = (key: Key, kind: string, value: string) => createHmac('sha256', key.secret).update(`${kind}:${value}`).digest()

/** Compares in the same time for right and wrong, so the time tells nothing. */
export const same = (a: string, b: string) => {
  const x = Buffer.from(sha256(a)), y = Buffer.from(sha256(b))
  return timingSafeEqual(x, y)
}

/** A new secret for a link or a sign-in. Only its fingerprint is saved. */
export const newToken = () => randomBytes(24).toString('base64url')

export type LinkKind = 'order' | 'quote' | 'chat' | 'driver'
/** The private link of one thing. Always the same for the same thing, so a double tap is safe and a lost link can be sent again. */
export const privateLink = (kind: LinkKind, id: string) => sign(settings.linkKeys[0]!, kind, id).toString('base64url')

/** The fingerprint of a code sent to a phone. The code itself is never saved. */
export const codePrint = (phone: string, purpose: string, code: string) => sign(settings.codeKeys[0]!, 'code', `${purpose}:${phone}:${code}`).toString('hex')

/** The four digits the buyer reads out at the door. No seller's address ever returns them. `keyNo` stands on the order. */
export const pickupCode = (orderId: string, keyNo: number) => String(sign(keyWith(settings.codeKeys, keyNo), 'pickup', orderId).readUInt32BE(0) % 10_000).padStart(4, '0')
export const codeKeyNo = () => settings.codeKeys[0]!.no

/** Locks something we must read again. `owner` says whose it is, so a copy in another row does not open. */
export function lock(value: string, owner: string): string {
  const key = settings.lockKeys[0]!, iv = randomBytes(12)
  const cipher = createCipheriv('aes-256-gcm', sign(key, 'lock', 'v1'), iv).setAAD(Buffer.from(owner))
  const body = Buffer.concat([cipher.update(value, 'utf8'), cipher.final()])
  return `${key.no}.${Buffer.concat([iv, cipher.getAuthTag(), body]).toString('base64')}`
}
/** Undefined when it cannot be opened, for example because its key was thrown away. */
export function unlock(locked: string, owner: string): string | undefined {
  const [no = '', text = ''] = locked.split('.'), key = settings.lockKeys.find(k => k.no === Number(no)), bytes = Buffer.from(text, 'base64')
  if (!key || bytes.length < 28) return undefined
  try {
    const open = createDecipheriv('aes-256-gcm', sign(key, 'lock', 'v1'), bytes.subarray(0, 12)).setAAD(Buffer.from(owner)).setAuthTag(bytes.subarray(12, 28))
    return Buffer.concat([open.update(bytes.subarray(28)), open.final()]).toString('utf8')
  } catch { return undefined }
}

function keyWith(keys: Key[], no: number): Key {
  const key = keys.find(k => k.no === no)
  if (!key) throw new Error(`KEY_MISSING ${no}`)
  return key
}

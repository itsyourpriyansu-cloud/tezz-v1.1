// The second code for the desk, from an authenticator app. Six digits that change every 30 seconds (RFC 6238).
import { createHmac, randomBytes } from 'node:crypto'
import { same } from '../../core/secret.ts'

const LETTERS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567'
export const newAppSecret = () => [...randomBytes(32)].map(b => LETTERS[b & 31]).join('')

function bytesOf(secret: string): Buffer {
  let bits = ''
  for (const letter of secret) bits += LETTERS.indexOf(letter).toString(2).padStart(5, '0')
  return Buffer.from(bits.match(/.{8}/g)!.map(b => parseInt(b, 2)))
}
export function appCode(secret: string, step: number): string {
  const count = Buffer.alloc(8)
  count.writeBigUInt64BE(BigInt(step))
  const mac = createHmac('sha1', bytesOf(secret)).update(count).digest(), at = mac[19]! & 15
  return String((mac.readUInt32BE(at) & 0x7fffffff) % 1_000_000).padStart(6, '0')
}
/** The step of the code that fits, a little before or after now, and newer than the last one used. */
export function stepOf(secret: string, code: string, last: number, now = Date.now()): number | undefined {
  const step = Math.floor(now / 30_000)
  return [step, step - 1, step + 1].find(s => s > last && same(appCode(secret, s), code))
}

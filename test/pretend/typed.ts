// A line typed in the window of `npm run try` becomes what Meta would have sent, with a true signature. So the whole way is tried, without Meta.
import type { PretendFacebook } from './facebook.ts'
import type { PretendInstagram } from './instagram.ts'
import type { PretendWhatsapp } from './whatsapp.ts'

export type Places = { instagram: PretendInstagram; facebook: PretendFacebook; whatsapp: PretendWhatsapp }
export const HOW = `  comment kiran Price please?      a comment under the newest Instagram post
  insta kiran is it eggless?       a message on Instagram
  facebook farah Are you open?     a message on Facebook
  whatsapp lata Hello              a message on WhatsApp`
let count = 0
/** Undefined when the line is none of the four. */
export function typed(line: string, { instagram: ig, facebook: fb, whatsapp: wa }: Places): [Buffer, Record<string, string>] | undefined {
  const [, way, who, text] = /^\s*(comment|insta|facebook|whatsapp)\s+([\w.]+)\s+(\S.*?)\s*$/i.exec(line) ?? []
  if (!way || !who || !text) return undefined
  const id = `typed-${Date.now()}-${++count}`, name = who[0]!.toUpperCase() + who.slice(1)
  if (way.toLowerCase() === 'whatsapp') return wa.message(id, { user: `IN.${who.toLowerCase()}`, name }, text)
  const side = way.toLowerCase() === 'facebook' ? fb : ig, from = who.toLowerCase()
  if (!side.names.has(from)) side.names.set(from, name)
  return way.toLowerCase() === 'comment' ? ig.comment(id, ig.feed[0]!.id, from, text) : side.message(id, from, text)
}

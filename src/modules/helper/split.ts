// Several jobs in one sentence: "set brownie to 350, close on Sunday and tell Kiran the box is ready". No database here.
// A wrong cut would change a message or a name, so a piece is cut off only when it is clearly a job by itself. In doubt it stays together.
import { type Known, namesItem, PRICE, rule, standsAlone, STOCK } from './command.ts'
import { CLOSED, OPEN } from './setting.ts'
import { plainWords } from './tongues.ts'
import { numbers } from './values.ts'

const MOST = 8
// Not inside 1,200 or after "Rs.". The words for "and" stand alone between spaces.
const CUT = new RegExp(String.raw`(\s*(?:,(?!\d)|;|\n|(?<!\brs|\bno)[.!?](?=\s+\S))\s*(?:(?:and then|and also|and|then|also|aur|phir)\s+)?|\s+(?:and then|and also|and|then|also|plus|aur|phir|mariyu|marriyu|inka|matrum|mattum|mattu|pinne|ani|aani|ane|ar|ebong|te|&|और|फिर|आणि|এবং|আর|અને|ਅਤੇ|ਤੇ|మరియు|ఇంకా|மற்றும்|ಮತ್ತು|പിന്നെ|اور)\s+)`, 'iu')

/** "... and cupcake to 400": the same thing again with another item. */
function again(before: string, piece: string, known: Known): string | undefined {
  const plain = plainWords(piece, known.names), was = rule(before, known)?.tool
  if (was !== 'set_price' && was !== 'set_stock') return undefined
  if (was === 'set_price' && STOCK.test(plain) || was === 'set_stock' && PRICE.test(plain)) return undefined
  return namesItem(plain, known) && numbers(plain).length === 1 && /^(?:the\s+)?[\p{L}\p{M} ]{2,60}?\s+(?:to|at|for|ka|ko|=)?\s*(?:₹|rs\.?\s*)?\d[\d,]*\W*$/iu.test(plain)
    ? `set ${piece.replace(/^the\s+/i, '').replace(/\s+(?:to|at|for|=)?\s*((?:₹|rs\.?\s*)?\d[\d,]*)\W*$/i, `${was === 'set_stock' && !STOCK.test(plain) ? ' stock' : ''} to $1`)}` : undefined
}
/** The jobs in a sentence, in the order they were said. One sentence with one job comes back as it is. */
export function split(text: string, known: Known): string[] {
  const parts = text.split(CUT), out = [parts[0]!]
  for (let i = 1; i < parts.length; i += 2) {
    const cut = parts[i]!, piece = parts[i + 1]!, last = out.at(-1)!, was = rule(last, known)?.tool
    // Everything after "Tell Kiran:" is for Kiran, until a new line.
    const words = was === 'reply' || was === 'task_add', colon = words && /(?<!\d):\s*\S|["\u201c][^"\u201d]*$/.test(last) && !/[\n;]/.test(cut)
    if (piece.trim() && was && !colon && out.length < MOST) {
      // "... and hide it" goes on with the same item.
      if (/^(?:set_|hide_|show_)/.test(was) && /^\s*(?:hide|show|set) it\b/i.test(piece)) { out.push(piece); continue }
      const same = again(last, piece, known)
      if (same) { out.push(same); continue }
      // "Tell Priya we are closed on Sunday and open on Monday" is all for Priya.
      const talks = words && (CLOSED.test(last) || OPEN.test(last)) && (CLOSED.test(piece) || OPEN.test(piece))
      if (!talks && standsAlone(piece, known, words ? 'words' : 'job')) { out.push(piece); continue }
    }
    out[out.length - 1] = last + cut + piece
  }
  return out.map(p => p.trim()).filter(Boolean)
}

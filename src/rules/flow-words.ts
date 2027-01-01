// One sentence of the seller becomes a flow. Fixed rules, no AI: a post, an item or a price is never guessed, and a flow is never turned on from here.
import { addDays, weekday } from '../core/time.ts'
import { type Flow, isPromise, LIMITS, newFlow, reminder } from './flow.ts'

// Hindi and Telugu in English letters become the English words that the rules read.
const PLAIN: [RegExp, string][] = [
  [/\bjo bhi\b/g, 'anyone who'], [/\b(?:likhe|likhega|likhta hai|likhte hain|kare|karega)\b(?! ga)/g, 'comments'], [/\b(?:ani )?comment chesina\b/g, 'comments'],
  [/\bvallaki\b/g, 'them'], [/\b(?:bhejo|bhej do|bhejna|pampu|pampandi|pampinchu)\b/g, 'send'], [/\b(?:naye|nayi|naya|kotha|kottha)\b/g, 'new'],
  [/\b(?:agla|agli|agle|tarvata|upcoming|coming)\b/g, 'next'], [/\b(?:har|prati)\b/g, 'every'], [/\b(?:writes?|says?|types?)\b(?= \w+ (?:on|in|under|below) )/g, 'comments'],
  [/\bwords? (?=[a-z]+\b)/g, 'comments '], [/\b(?:band karo|band kar do|rok do|aapu|aapandi|aapeyyi)\b/g, 'stop'], [/\b(?:agar|okavela)\b/g, 'if'],
  [/\b(?:pooche|puche|poochhe|adigithe)\b/g, 'ask about'], [/\b(?:to|toh) bolo\b|\bbolo\b|\bcheppu\b/g, 'say'], [/\b(?:ghante|ghanta|gantala)\b/g, 'hours'],
  [/\b(?:yaad dilao|yaad dila do|gurtu cheyyi)\b/g, 'remind'], [/\b(?:itvaar|ravivar|aadivaram)\b/g, 'sunday'], [/\btak\b|\bvaraku\b/g, 'until-after'],
  [/\bsab(?:hi)? posts?\b|\banni posts?\b/g, 'all posts'], [/\b(?:kimat|daam|dhara|kitna|entha)\b/g, 'price'],
]
const plain = (text: string) => PLAIN.reduce((t, [from, to]) => t.replace(from, to), ` ${text.toLowerCase().replace(/[“”]/g, '"').replace(/[‘’]/g, "'")} `)
  .replace(/(\S+) until-after/g, 'until $1').replace(/\bif ([\p{L}\p{M} ]{1,60}?) ask about (?=say\b)/u, 'if they ask about $1 ').replace(/\s+/g, ' ').trim()

const DAYS = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'], MONTHS = 'jan feb mar apr may jun jul aug sep oct nov dec'.split(' ')
function dayIn(text: string, today: string): string | undefined {
  if (/\btoday\b/.test(text)) return today
  if (/\btomorrow\b/.test(text)) return addDays(today, 1)
  const d = DAYS.findIndex(x => text.includes(x)), month = MONTHS.join('|')
  if (d >= 0) return addDays(today, (d - weekday(today) + 7) % 7 || 7)
  const a = new RegExp(`\\b(\\d{1,2})(?:st|nd|rd|th)?\\s*(${month})`).exec(text), b = new RegExp(`\\b(${month})[a-z]*\\s+(\\d{1,2})\\b`).exec(text)
  const [number, name] = a ? [a[1]!, a[2]!] : b ? [b[2]!, b[1]!] : []
  if (!number || !name) return undefined
  const on = (year: number) => new Date(Date.UTC(year, MONTHS.indexOf(name), Number(number))).toISOString().slice(0, 10), year = Number(today.slice(0, 4))
  return on(year) < today ? on(year + 1) : on(year)
}

type Named = { id: string; title: string }
/** These count a little, like a word that several names share: when every item has it in its name, it names none. Words under four letters do not count. */
const FILLER = new Set(['item', 'video', 'photo'])
/** The one whose own words are in the sentence. Two that fit equally: none, so we ask. */
export function named<T extends Named>(text: string, rows: T[]): T | undefined {
  const split = (s: string) => (s.toLowerCase().match(/[a-z0-9]+/g) ?? []).map(w => w.length > 3 ? w.replace(/s$/, '') : w)
  const words = new Set(split(text)), shared = (w: string) => rows.filter(r => split(r.title).includes(w)).length > 1
  const score = (r: T) => split(r.title).reduce((n, w) => n + (!words.has(w) ? 0 : FILLER.has(w) || shared(w) ? 0.4 : w.length < 4 ? 0 : 1), 0)
  const best = rows.map(r => ({ r, n: score(r) })).filter(x => x.n > 0).sort((a, b) => b.n - a.n)
  return best[0] && best[0].n !== best[1]?.n ? best[0].r : undefined
}
const MEANS = new Set(['price', 'link', 'cost', 'rate', 'details', 'pp', 'order', 'info', 'interested'])
const NO_WORD = new RegExp('^(?:on|under|in|to|by|for|and|my|the|comes?|below|with|it|this|here|send|from|automatically|itself|get|then|us(?:ko|ke|ki|e)|un(?:ko|ke)|them|should|anyone|who|p[ea]r?'
  + '|mein|section|how|what|much|comments?|automation|auto|automatic|dm|word|words)$')
const NUMBERS: Record<string, number> = { a: 1, an: 1, one: 1, two: 2, three: 3, four: 4, six: 6 }
const TOO_MANY_WAYS = `There are already ${LIMITS.ways} ways. Take one away first.`

/** `line`: what may be written instead. */
export type Heard =
  | { flow: Flow; did: string[]; ask?: { what: 'post' | 'item'; say: string } }
  | { no: string; line?: string } | { off: true } | { on: true } | { unsure: true }
/** `place`: the page to take when the seller names none. */
type Known = { posts: (Named & { place?: Flow['place'] })[]; items: Named[]; today: string; place?: Flow['place'] }

/** `old`: the flow on the screen. Without it a new one begins. `posts`: the newest first. */
export function listen(said: string, old: Flow | undefined, known: Known): Heard {
  const t = plain(said), flow = structuredClone(old ?? newFlow())
  if (/\bfollow/.test(t) && /\b(?:first|only|before|must|unless|if|then|after)\b/.test(t) && !/\bfollow[- ]?up\b/.test(t)) {
    return { no: '"Follow first, then the link" is forbidden by Instagram and Facebook. It can cost you the account.', line: 'Follow us for new things' }
  }
  return question(t, said, flow, old) ?? remind(t, flow, old) ?? start(t, said, flow, old, known)
}

/** "If they ask about delivery, say yes, in the whole city": one question, one fixed answer with the seller's own words. */
function question(t: string, said: string, flow: Flow, old?: Flow): Heard | undefined {
  const ask = /\b(?:if|when) (?:\w+ ){0,2}?asks?(?: (?:about|for|if|whether))?\s+(.+?)[,:]?\s+(?:just |then )?(?:say|tell them|answer|reply)(?: with)?\s*:?\s+(.+)$/.exec(t)
  if (!ask) return undefined
  const about = ask[1]!.replace(/^(?:it is|its|it's|the)\s+/, '').replace(/[,.?"]+$/, '').trim().slice(0, LIMITS.about)
  const words = said.trim().slice(-ask[2]!.length).replace(/^["“']|["”']$/g, '').trim(), text = words.charAt(0).toUpperCase() + words.slice(1)
  if (isPromise(about) || isPromise(text)) return { no: 'Questions about allergies always come to you. A wrong answer can make somebody ill.' }
  if (!old) return { no: 'First tell me which post it is for. Then I add this answer.' }
  const same = flow.ways.find(w => w.when === 'ask' && w.about === about)
  if (!same && flow.ways.length >= LIMITS.ways) return { no: TOO_MANY_WAYS }
  if (same) same.text = text
  else flow.ways.push({ when: 'ask', about, text })
  return { flow, did: [`Asks about ${about}: "${text}"`] }
}

function remind(t: string, flow: Flow, old?: Flow): Heard | undefined {
  if (!/\bremind\b|\bfollow[- ]?up\b|\bnudge\b/.test(t)) return undefined
  if (!old) return { no: 'First tell me which post it is for. Then I add the reminder.' }
  const n = /(\d+|an?|one|two|three|four|six)\s*(hours?|hrs?|h|days?|minutes?|mins?)\b/.exec(t), many = n ? NUMBERS[n[1]!] ?? Number(n[1]) : 4
  const hours = n?.[2]!.startsWith('d') ? many * 24 : n?.[2]!.startsWith('m') ? many / 60 : many
  if (hours > LIMITS.hours) return { no: `A talk closes 24 hours after the buyer's last message. I can remind them after ${LIMITS.hours} hours at most.` }
  if (hours < 1) return { no: 'Less than an hour feels pushy. Please say one hour or more.' }
  const same = flow.ways.find(w => w.when === 'quiet')
  if (!same && flow.ways.length >= LIMITS.ways) return { no: TOO_MANY_WAYS }
  if (same?.when === 'quiet') same.hours = hours
  else flow.ways.push(reminder(hours))
  return { flow, did: [`One reminder after ${hours} ${hours === 1 ? 'hour' : 'hours'}, if they wrote and did not order`] }
}

/** Which post, which comments, which item, until when. */
function start(said0: string, said: string, flow: Flow, old: Flow | undefined, { posts: every, items, today, place = 'instagram' }: Known): Heard {
  const fb = /\b(?:facebook|fb)\b/.test(said0), insta = /\b(?:instagram|insta|ig)\b/.test(said0), t = said0.replace(/\s*\b(?:facebook|fb|instagram|insta|ig)\b/g, '')
  if (fb && insta) return { no: 'One automatic reply works on one page. Please say it once for Instagram and once for Facebook.' }
  const on = fb ? 'facebook' : insta ? 'instagram' : old?.place, at = (p: { place?: Flow['place'] }) => p.place ?? 'instagram', posts = every.filter(p => !on || at(p) === on)
  const did: string[] = [], ends = /\b(?:until|till|stop(?: it| this)? (?:on|after)|ends? on)\b/.test(t)
  const end = ends ? dayIn(t.slice(t.search(/\b(?:until|till|stop|ends?)\b/)), today) : undefined
  if (old && !end && /\b(?:stop|turn (?:it |this )?off|pause|switch off)\b/.test(t)) return { off: true }
  if (old && /^(?:please )?(?:(?:turn|switch) (?:it |this )?on|start it)(?: now| please)?\W*$/.test(t)) return { on: true }
  if (old && /\b(?:no|not|don't|do not|without)\b.*\bpublic/.test(t)) return { flow: { ...flow, lines: [] }, did: ['No line under the post'] }

  const found = postIn(t, posts, posts.filter(p => at(p) === (on ?? place))), post = posts.find(p => p.id === found?.post), now = on ?? (post ? at(post) : place)
  if (now !== flow.place) {                                  // another page has other posts
    Object.assign(flow, { place: now, post: null, posts: flow.posts === 'chosen' ? null : flow.posts })
    did.push(now === 'facebook' ? 'On Facebook' : 'On Instagram')
  }
  if (found) { [flow.posts, flow.post] = [found.posts, found.post]; did.push(found.say) }
  const words = wordsIn(t, said)
  if (/\b(?:every|any|all|each) comments?\b/.test(t)) { Object.assign(flow, { match: 'every', words: [] }); did.push('Every comment') }
  else if (words.length) {
    const meant = words.every(w => MEANS.has(w))
    Object.assign(flow, { match: meant ? 'meaning' : 'words', words })
    did.push(`Comments with ${words.map(w => `"${w}"`).join(' or ')}${meant ? ', or that mean the same' : ''}`)
  }
  if (end) { flow.until = end; did.push(`Until ${new Date(`${end}T00:00:00Z`).toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'UTC' })}`) }

  const wants = /\b(?:send|link|price|share|gives?|gets?|with|dm)\b/.test(t), rest = t.replace(/\b(?:on|under|below|in) (?:the |my )?(?:[a-z0-9]+ ){1,4}?(?:post|reel|video)s?\b/g, ' ')
  const item = (wants ? named(rest.slice(Math.max(0, rest.search(/\bsend\b/))), items) ?? named(rest, items) : undefined) ?? (post && named(post.title, items))
  if (item && flow.item !== item.id) { flow.item = item.id; did.push(`Sends price and link of ${item.title}`) }
  const makes = /\b(?:comments?|flow|automatic|auto|dm)\b/.test(t) || (found && wants)
  if (!did.length && (old || !makes)) return { unsure: true }
  if (!flow.posts) return { flow, did, ask: { what: 'post', say: 'Which post?' } }
  return flow.item ? { flow, did } : { flow, did, ask: { what: 'item', say: 'Which item do I send?' } }
}

/** `here`: "my last post" is the last one on this page. */
function postIn(t: string, posts: Named[], here: Named[]): { posts: Flow['posts']; post: string | null; say: string } | undefined {
  if (/\b(?:all|every|any|each) (?:of )?(?:my )?(?:posts?|reels?)\b/.test(t)) return { posts: 'all', post: null, say: 'On all posts' }
  if (/\b(?:next|new) (?:post|reel|video|photo)\b/.test(t)) return { posts: 'next', post: null, say: 'On your next post' }
  if (!/\b(?:posts?|reels?|video|photo)\b/.test(t)) return undefined
  const one = /\b(?:last|latest|newest|recent) (?:post|reel|video|photo)\b/.test(t) ? here[0] : named(t.replace(/\bsend\b.*$/, x => /\b(?:post|reel|video)\b/.test(x) ? x : ''), posts)
  return one && { posts: 'chosen', post: one.id, say: `On "${one.title}"` }
}
function wordsIn(t: string, said: string): string[] {
  const quoted = [...said.matchAll(/["“]([^"”]{1,40})["”]/g)].map(m => m[1]!.toLowerCase())
  const after = [...t.matchAll(/\bcomments?\s+([a-z0-9]+(?:(?:\s*,\s*|\s+or\s+)[a-z0-9]+)*)/g)].flatMap(m => m[1]!.split(/\s*,\s*|\s+or\s+/))
  const before = /\banyone who ([a-z0-9]+) comments\b/.exec(t)?.[1] ?? /\b(?:reel|post|video)(?: lo| pe| par| mein)? ([a-z0-9]+) comments\b/.exec(t)?.[1]
  return [...new Set([...quoted, ...after, ...(before ? [before] : [])])].filter(w => !NO_WORD.test(w)).slice(0, LIMITS.words)
}

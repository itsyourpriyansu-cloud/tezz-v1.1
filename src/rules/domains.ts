// A seller's own domain: what they have to type where they bought it, what we found there, and what that means.

/** front: a name in front, such as shop.crumbstudio.in. Their website and email stay as they are. whole: the domain itself. */
export type Way = 'front' | 'whole'
export type State = 'waiting' | 'proved' | 'on' | 'broken' | 'off'
/** Why it does not work yet. The page has the words for each. */
export type Problem = 'nothing' | 'elsewhere' | 'twice' | 'orange' | 'aaaa' | 'proof' | 'caa' | 'taken' | 'certificate' | 'waited'

/** What the domain's records say just now. `twice`: the same record, one domain too deep. `caa`: the certificate offices it allows, or nothing when it does not say. */
export type Seen = { cname: string[]; a: string[]; aaaa: string[]; txt: string[]; twice: string[]; caa: string[] | null }

const NAME = /^([a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]([a-z0-9-]{0,61}[a-z0-9])$/
const IN_FRONT = /^(shop|store|order|orders|buy|menu)\./
/** What somebody typed, as the domain we will use. Nothing when it is none, or when it is ours. */
export function domainFrom(typed: string, way: Way, ours: string): string | undefined {
  const host = URL.parse(/^https?:\/\//i.test(typed) ? typed : `http://${typed}`)?.hostname.replace(/\.$/, '').replace(/^www\./, '')
  if (!host || !NAME.test(host) || host === ours || host.endsWith(`.${ours}`)) return undefined
  const domain = way === 'whole' || (IN_FRONT.test(host) && host.split('.').length > 2) ? host : `shop.${host}`
  return domain.length <= 253 ? domain : undefined
}
export const rootOf = (domain: string, way: Way) => way === 'whole' ? domain : domain.slice(domain.indexOf('.') + 1)
export const targetOf = (code: string, ours: string) => `${code}.own.${ours}`

export type DnsRecord = { type: 'CNAME' | 'A' | 'TXT'; name: string; value: string }
export const recordsFor = (domain: string, way: Way, code: string, ours: string, address: string | undefined): DnsRecord[] => way === 'front'
  ? [{ type: 'CNAME', name: domain.slice(0, domain.indexOf('.')), value: targetOf(code, ours) }]
  : [{ type: 'A', name: '@', value: address ?? '' }, { type: 'CNAME', name: 'www', value: targetOf(code, ours) }, { type: 'TXT', name: '_thezeroapp', value: code }]

/** Cloudflare answers with its own addresses while the orange cloud is on. The first two numbers are enough to tell. */
const isCloudflare = (ip: string) => {
  const [a = 0, b = 0] = ip.split('.').map(Number)
  return (a === 104 && b >= 16 && b <= 31) || (a === 172 && b >= 64 && b <= 71) || (a === 188 && b === 114) || (a === 162 && b === 159)
}
const OFFICE = 'letsencrypt.org'
/** Is every record right? Otherwise the first thing to repair. */
export function judge(d: { way: Way; code: string }, seen: Seen, ours: string, address: string | undefined): Problem | undefined {
  const target = targetOf(d.code, ours), right = (names: string[]) => names.some(n => n.toLowerCase().replace(/\.$/, '') === target)
  if (d.way === 'front' && !right(seen.cname)) {
    return right(seen.twice) ? 'twice' : seen.a.some(isCloudflare) ? 'orange' : seen.cname.length || seen.a.length ? 'elsewhere' : 'nothing'
  }
  if (d.way === 'whole') {
    if (!seen.a.length) return 'nothing'
    if (seen.a.some(ip => ip !== address)) return seen.a.some(isCloudflare) ? 'orange' : 'elsewhere'
    if (!seen.txt.some(t => t.trim() === d.code)) return 'proof'
    if (seen.aaaa.length) return 'aaaa'
  }
  return seen.caa && !seen.caa.some(c => c.split(';')[0]!.trim().toLowerCase() === OFFICE) ? 'caa' : undefined
}

export type Kept = { state: State; bad: number; days: number; brokenDays: number }
export type Next = { state: State; problem: Problem | null; bad: number; minutes: number }
const DAY = 1_440, WAITS_DAYS = 7, BROKEN_DAYS = 30, BAD_IN_A_ROW = 3
/** What follows from one look. `opened`: the page answered over https, asked only when the records are right. */
export function afterLook(d: Kept, problem: Problem | undefined, opened: boolean): Next {
  if (!problem) return opened || d.state === 'on' ? { state: 'on', problem: null, bad: 0, minutes: DAY } : { state: 'proved', problem: 'certificate', bad: 0, minutes: 15 }
  if (d.state === 'on' && d.bad + 1 < BAD_IN_A_ROW) return { state: 'on', problem: null, bad: d.bad + 1, minutes: 60 }
  if (d.state === 'on') return { state: 'broken', problem, bad: d.bad + 1, minutes: 60 }
  if (d.state === 'broken') return d.brokenDays >= BROKEN_DAYS ? { state: 'off', problem, bad: d.bad, minutes: DAY } : { state: 'broken', problem, bad: d.bad + 1, minutes: 60 }
  return d.days >= WAITS_DAYS ? { state: 'off', problem: 'waited', bad: 0, minutes: DAY } : { state: 'waiting', problem, bad: 0, minutes: 5 }
}

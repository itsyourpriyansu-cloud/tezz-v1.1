// The phone book of the internet (DNS): where does a domain point? And the first visit to a seller's own domain, which fetches its certificate.
import { Resolver } from 'node:dns/promises'
import { settings } from '../core/settings.ts'
import { rootOf, type Seen, type Way } from '../rules/domains.ts'

export interface Names {
  /** Throws when nobody answered. That says nothing about the domain. */
  look(domain: string, way: Way): Promise<Seen>
  /** Does this domain answer over https? The first visit makes our front door ask for the certificate. */
  open(domain: string): Promise<boolean>
  /** The address of our own server. */
  ours(): Promise<string | undefined>
}

const dns = new Resolver({ timeout: 3_000, tries: 2 }), EMPTY = new Set(['ENODATA', 'ENOTFOUND'])
const ask = <T>(answer: Promise<T[]>): Promise<T[]> => answer.catch((err: { code?: string }) => { if (EMPTY.has(err.code ?? '')) return []; throw err })
/** The nearest name upwards that says something decides. */
async function offices(domain: string): Promise<string[] | null> {
  for (let name = domain; name.includes('.'); name = name.slice(name.indexOf('.') + 1)) {
    const issue = (await ask(dns.resolveCaa(name))).flatMap(r => r.issue === undefined ? [] : [r.issue])
    if (issue.length) return issue
  }
  return null
}
const internet: Names = {
  async look(domain, way) {
    const [cname, a, aaaa, txt, twice, caa] = await Promise.all([
      ask(dns.resolveCname(domain)), ask(dns.resolve4(domain)), ask(dns.resolve6(domain)), ask(dns.resolveTxt(`_thezeroapp.${domain}`)),
      way === 'front' ? ask(dns.resolveCname(`${domain}.${rootOf(domain, way)}`)) : [], offices(domain),
    ])
    return { cname, a, aaaa, txt: txt.map(t => t.join('')), twice, caa }
  },
  open: domain => fetch(`https://${domain}/`, { redirect: 'manual', signal: AbortSignal.timeout(45_000) }).then(async res => { await res.body?.cancel(); return true }, () => false),
  ours: () => dns.resolve4(new URL(settings.buyerSite).hostname).then(a => a[0], () => undefined),
}
export let names: Names = internet
/** For tests. The real site refuses it. */
export function replaceNames(by: Names) {
  if (settings.live) throw new Error('NOT_ON_THE_REAL_SITE')
  names = by
}

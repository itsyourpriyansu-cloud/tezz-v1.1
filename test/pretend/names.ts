// Domains that exist only in the tests.
import type { Names } from '../../src/connections/names.ts'
import type { Seen } from '../../src/rules/domains.ts'

export class PretendNames implements Names {
  seen = new Map<string, Partial<Seen>>()
  /** Domains whose page answers over https. */
  answers = new Set<string>()
  opened: string[] = []
  works = true
  async look(domain: string): Promise<Seen> {
    if (!this.works) throw Object.assign(new Error('no answer'), { code: 'ETIMEOUT' })
    return { cname: [], a: [], aaaa: [], txt: [], twice: [], caa: null, ...this.seen.get(domain) }
  }
  async open(domain: string) { this.opened.push(domain); return this.answers.has(domain) }
  async ours() { return '203.0.113.7' }
}

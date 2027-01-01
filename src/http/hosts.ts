// Which address was asked? The name in a request comes from outside, so it only chooses a side and is never used to make a link.
import { settings } from '../core/settings.ts'
import { shopOfHost } from '../modules/shops/index.ts'
import type { Side } from './route.ts'

const ours = new Map<string, Side>([[settings.buyerSite, 'buyer'], [settings.sellerSite, 'seller'], [settings.deskSite, 'desk']].map(([url, side]) => [new URL(url!).hostname, side as Side]))

export const hostName = (header: string | undefined) => (header ?? '').toLowerCase().replace(/:\d+$/, '').replace(/\.$/, '')
/** Nothing when the address is not one of our three. */
export const sideOf = (header: string | undefined): Side | undefined => ours.get(hostName(header))
export const siteOf = (side: Side) => side === 'buyer' ? settings.buyerSite : side === 'seller' ? settings.sellerSite : settings.deskSite

/** A seller's own domain, and the shop behind it. */
export type Own = { handle: string; domain: string }
const KEEP_MS = 60_000, MOST = 1_000
const known = new Map<string, { at: number; own: Own | undefined }>()
/** Nothing when no shop has this host. Then there is no page, and never a default shop. A "no" is remembered too, so strangers cannot keep the database busy. */
export async function ownDomain(header: string | undefined): Promise<Own | undefined> {
  const host = hostName(header), kept = known.get(host)
  if (kept && Date.now() - kept.at < KEEP_MS) return kept.own
  const own = host.includes('.') && host.length <= 253 ? await shopOfHost(host) : undefined
  if (known.size >= MOST) known.clear()
  known.set(host, { at: Date.now(), own })
  return own
}

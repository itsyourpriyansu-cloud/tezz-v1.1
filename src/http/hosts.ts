// Which of our addresses was asked? The name in a request comes from outside, so it only chooses a side and is never used to make a link.
import { settings } from '../core/settings.ts'
import type { Side } from './route.ts'

const ours = new Map<string, Side>([[settings.buyerSite, 'buyer'], [settings.sellerSite, 'seller'], [settings.deskSite, 'desk']].map(([url, side]) => [new URL(url!).hostname, side as Side]))

export const hostName = (header: string | undefined) => (header ?? '').toLowerCase().replace(/:\d+$/, '').replace(/\.$/, '')
/** Nothing when the address is not ours. Then there is no page, and never a default shop. */
export const sideOf = (header: string | undefined): Side | undefined => ours.get(hostName(header))
export const siteOf = (side: Side) => side === 'buyer' ? settings.buyerSite : side === 'seller' ? settings.sellerSite : settings.deskSite

// What an offer takes off. The only place where this is worked out: the bag, the order and the seller's page all ask here.

export type Kind = 'percent' | 'rupees' | 'courier'
export type Offer = { id: string; name: string; kind: Kind; value: number; leastPaise: number; items: string[] }
/** `things`: what each line of the bag costs, and which item it is. */
export type Bag = { things: { item: string; paise: number }[]; courierPaise: number }
export type Why = 'small' | 'items' | 'courier'

const LEAST_LEFT = 100
const totalOf = (bag: Bag) => bag.things.reduce((n, t) => n + t.paise, 0)
/** What is saved, in full rupees and rounded up for the buyer, or why it does not fit. An order never falls below one rupee. */
export function saves(o: Offer, bag: Bag): { paise: number; why?: Why } {
  const all = totalOf(bag), fits = bag.things.filter(t => !o.items.length || o.items.includes(t.item)).reduce((n, t) => n + t.paise, 0)
  if (!fits) return { paise: 0, why: 'items' }
  if (all < o.leastPaise) return { paise: 0, why: 'small' }
  if (o.kind === 'courier' && !bag.courierPaise) return { paise: 0, why: 'courier' }
  const off = o.kind === 'courier' ? bag.courierPaise : o.kind === 'rupees' ? Math.min(o.value, fits) : Math.ceil(fits * o.value / 10_000) * 100
  return { paise: Math.max(0, Math.min(off, all + bag.courierPaise - LEAST_LEFT)) }
}
/** One offer for an order: the one that saves more. */
export const best = <T extends Offer>(offers: T[], bag: Bag): { offer: T; paise: number } | undefined =>
  offers.map(offer => ({ offer, paise: saves(offer, bag).paise })).filter(x => x.paise > 0).sort((a, b) => b.paise - a.paise)[0]

/** What is paid first, after the saving: the same share of the smaller price, in full rupees. */
export const advanceAfter = (advancePaise: number, totalPaise: number, savedPaise: number) =>
  Math.min(totalPaise - savedPaise, Math.max(100, Math.ceil(advancePaise * (totalPaise - savedPaise) / totalPaise / 100) * 100))

// Money is counted in whole paise, and shown in rupees.

/** What is paid first: whole rupees, rounded up, never more than the total. */
export const advanceOf = (totalPaise: number, percent: number) => Math.min(totalPaise, Math.ceil(totalPaise * percent / 10_000) * 100)

/** The link that opens any UPI app with everything filled in. The money goes straight to the shop. */
export function upiLink(o: { upi: string; shop: string; paise: number; ref: string }): string {
  const q = new URLSearchParams({ pa: o.upi, pn: o.shop, am: (o.paise / 100).toFixed(2), cu: 'INR', tn: o.ref })
  return `upi://pay?${q}`.replaceAll('+', '%20')
}

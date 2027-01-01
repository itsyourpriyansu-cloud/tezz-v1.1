// A bank that exists only in the tests. The real site cannot even load it: the package leaves the folder test out.
import { createHmac, timingSafeEqual } from 'node:crypto'
import type { Bank, BankPayment } from '../../src/connections/bank.ts'

const SECRET = 'pretend-bank-secret'
export class PretendBank implements Bank {
  bills = new Map<string, { paise: number; tries: BankPayment[] }>()
  refunds = new Map<string, number>()
  refundsWork = true
  async open(b: { id: string; paise: number }) {
    if (!this.bills.has(b.id)) this.bills.set(b.id, { paise: b.paise, tries: [] })
    return { ticket: `ticket-${b.id}` }
  }
  async payments(id: string) { return this.bills.get(id)?.tries ?? [] }
  async refund(r: { id: string; paise: number }) {
    if (!this.refundsWork) return 'waiting' as const
    this.refunds.set(r.id, r.paise)
    return 'sent' as const
  }
  read(raw: Buffer, headers: Record<string, unknown>) {
    const right = this.sign(raw), given = Buffer.from(String(headers['x-sign'] ?? ''))
    return given.length === right.length && timingSafeEqual(given, Buffer.from(right)) ? JSON.parse(raw.toString()) as { id: string; billId: string } : undefined
  }
  sign = (raw: Buffer) => createHmac('sha256', SECRET).update(raw).digest('hex')
  /** The buyer pays, or tries to. */
  pay(billId: string, { paise = this.bills.get(billId)!.paise, status = 'paid' as BankPayment['status'], id = `bank-${Math.random()}` } = {}) { this.bills.get(billId)!.tries.push({ id, paise, status }); return id }
}

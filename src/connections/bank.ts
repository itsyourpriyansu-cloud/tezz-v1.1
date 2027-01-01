// The bank for payments that are confirmed by themselves. Cashfree is planned. Until its contract and test keys are there,
// nothing is connected, and every shop takes UPI straight from the buyer and checks it by hand.
import type { IncomingHttpHeaders } from 'node:http'
import { settings } from '../core/settings.ts'

export type BankPayment = { id: string; paise: number; status: 'paid' | 'failed' | 'waiting' }
export interface Bank {
  /** Tells the bank about a bill. Gives back what the page needs to open the payment window. */
  open(bill: { id: string; paise: number; ref: string; backTo: string }): Promise<{ ticket: string }>
  /** Every try to pay this bill, oldest first. */
  payments(billId: string): Promise<BankPayment[]>
  refund(r: { id: string; billId: string; bankRef: string; paise: number }): Promise<'sent' | 'waiting'>
  /** Reads a message from the bank. Nothing when it is not signed by the bank. */
  read(raw: Buffer, headers: IncomingHttpHeaders): { id: string; billId: string } | undefined
}

export let bank: Bank | undefined
/** For tests. The real site refuses it. */
export function replaceBank(by: Bank | undefined) {
  if (settings.live) throw new Error('NOT_ON_THE_REAL_SITE')
  bank = by
}

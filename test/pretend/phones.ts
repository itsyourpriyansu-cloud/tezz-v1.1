// Phones that exist only in the tests.
import type { Alert, Phones, Sent } from '../../src/connections/phones.ts'

export class PretendPhones implements Phones {
  codes = new Map<string, string>()
  alerts: Alert[] = []
  answer: () => Sent = () => ({ result: 'sent', id: 'pretend' })
  async sendCode(phone: string, code: string) { this.codes.set(phone, code) }
  async sendAlert(a: Alert) { this.alerts.push(a); return this.answer() }
}

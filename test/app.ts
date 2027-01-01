// The whole app on this computer, with a pretend bank and pretend phones, and visitors who use it like a browser would.
import { request } from 'node:http'
import { freshDatabase, ownerQuery, startDatabase } from './database.ts'
import { PretendBank } from './pretend/bank.ts'
import { PretendPhones } from './pretend/phones.ts'

export type Side = 'buyer' | 'seller' | 'desk'
export type Reply = { status: number; data: any; headers: Record<string, any>; raw: Buffer }

export async function startApp(name: string, port = 0) {
  startDatabase()
  process.env.NODE_ENV = 'test'
  process.env.LIMIT_TIMES ??= '1000'
  process.env.DATABASE_URL = await freshDatabase(name)
  // Only now, because the settings are read when the first file of the app is loaded.
  const { startServer } = await import('../src/http/server.ts'), db = await import('../src/core/db.ts')
  const bank = new PretendBank(), phones = new PretendPhones()
  const { replaceBank } = await import('../src/connections/bank.ts'), { replacePhones } = await import('../src/connections/phones.ts')
  replaceBank(bank)
  replacePhones(phones)
  const server = await startServer(port)
  const visitor = (side: Side) => new Visitor(server.port, side, phones)
  const owner = (sql: string, values: unknown[] = []) => ownerQuery(name, sql, values)
  return {
    port: server.port, bank, phones, visitor, owner, pool: db.pool, inShop: db.inShop,
    /** What the worker does, once. */
    async work() {
      const { sendNextAlert } = await import('../src/modules/news/index.ts'), { askBank, sendNextRefund } = await import('../src/modules/money/index.ts')
      await askBank()
      await (await import('../src/modules/orders/index.ts')).runTimers()
      while (await sendNextRefund());
      while (await sendNextAlert());
    },
    async stop() { await server.stop(); await Promise.all([db.pool.end(), db.healthPool.end()]) },
  }
}
export type App = Awaited<ReturnType<typeof startApp>>

export class Visitor {
  cookie = ''
  readonly port: number
  readonly side: Side
  readonly phones: PretendPhones
  constructor(port: number, side: Side, phones: PretendPhones) { this.port = port; this.side = side; this.phones = phones }

  ask(method: string, path: string, body?: unknown, headers: Record<string, string> = {}): Promise<Reply> {
    const raw = body === undefined ? undefined : Buffer.isBuffer(body) ? body : Buffer.from(JSON.stringify(body)), host = `${this.side}.localhost`
    return new Promise((done, fail) => {
      const req = request({
        host: '127.0.0.1', port: this.port, method, path,
        headers: { host, ...(raw && !Buffer.isBuffer(body) ? { 'content-type': 'application/json' } : {}), ...(raw ? { 'content-length': raw.length } : {}), ...(this.cookie ? { cookie: this.cookie } : {}), ...headers },
      }, res => {
        const parts: Buffer[] = []
        res.on('data', p => parts.push(p))
        res.on('end', () => {
          const all = Buffer.concat(parts), set = res.headers['set-cookie']?.[0]
          if (set) this.cookie = /Max-Age=0/.test(set) ? '' : set.split(';')[0]!
          let data: unknown
          try { data = JSON.parse(all.toString()) } catch { data = all.toString() }
          done({ status: res.statusCode!, data, headers: res.headers, raw: all })
        })
      })
      req.on('error', fail)
      req.end(raw)
    })
  }
  /** Gives back the data, or stops the test with what the app said. */
  async get(path: string) { return this.#good('GET', path) }
  async post(path: string, body: unknown = {}) { return this.#good('POST', path, body) }
  async put(path: string, body: unknown) { return this.#good('PUT', path, body) }
  async delete(path: string) { return this.#good('DELETE', path) }
  async #good(method: string, path: string, body?: unknown) {
    const r = await this.ask(method, path, body)
    if (r.status !== 200) throw new Error(`${method} ${path}: ${r.status} ${JSON.stringify(r.data)}`)
    return r.data
  }
  /** The code of the "no", or the status when it was fine. */
  async no(method: string, path: string, body?: unknown): Promise<string> { const r = await this.ask(method, path, body); return r.data?.error ?? String(r.status) }

  async signIn(phone: string) {
    const { ask } = await this.post('/api/sign-in/code', { phone })
    await this.post('/api/sign-in', { phone, ask, code: this.phones.codes.get(phone) })
    return this
  }
}

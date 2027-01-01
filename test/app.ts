// The whole app on this computer, with a pretend bank and pretend phones, and visitors who use it like a browser would.
import { mkdirSync } from 'node:fs'
import { request } from 'node:http'
import { freshDatabase, ownerQuery, startDatabase } from './database.ts'
import { PretendBank } from './pretend/bank.ts'
import { PretendFacebook } from './pretend/facebook.ts'
import { PretendInstagram } from './pretend/instagram.ts'
import { PretendNames } from './pretend/names.ts'
import { PretendPhones } from './pretend/phones.ts'
import { PretendWhatsapp } from './pretend/whatsapp.ts'

export type Side = 'buyer' | 'seller' | 'desk'
export type Reply = { status: number; data: any; headers: Record<string, any>; raw: Buffer }

/** `through`: a test that cuts the line to the database stands in between. */
export async function startApp(name: string, port = 0, models = false, through = async (url: string) => url) {
  startDatabase()
  process.env.NODE_ENV = 'test'
  process.env.LIMIT_TIMES ??= '1000'
  mkdirSync(process.env.PHOTO_FOLDER ?? '.local/photos', { recursive: true })      // the real server has it from its setup
  process.env.DATABASE_URL = await through(await freshDatabase(name))
  // Only now, because the settings are read when the first file of the app is loaded.
  const { startServer } = await import('../src/http/server.ts'), db = await import('../src/core/db.ts')
  const bank = new PretendBank(), phones = new PretendPhones()
  const { replaceBank } = await import('../src/connections/bank.ts'), { replacePhones } = await import('../src/connections/phones.ts')
  replaceBank(bank)
  // Without the small models, as on a bad day. What has to ring must ring then too. "npm run try" uses them when their files are here.
  if (!models) (await import('../src/connections/small-models.ts')).replaceSmallModels({ numbers: async () => { throw new Error('OFF') } })
  replacePhones(phones)
  const names = new PretendNames()
  ;(await import('../src/connections/names.ts')).replaceNames(names)
  const meta = await import('../src/connections/meta.ts'), ig = await import('../src/connections/instagram.ts'), fb = await import('../src/connections/facebook.ts'), wa = await import('../src/connections/whatsapp.ts')
  /** The real ones, for a test that answers in Meta's place. Undefined without settings. */
  const real = { facebook: fb.facebook, whatsapp: wa.whatsapp }
  const instagram = new PretendInstagram(meta), facebook = new PretendFacebook(meta), whatsapp = new PretendWhatsapp(meta, wa.byNumber)
  ig.replaceInstagram(instagram)
  fb.replaceFacebook(facebook)
  wa.replaceWhatsapp(whatsapp)
  const server = await startServer(port)
  /** `host`: a seller's own domain in place of ours. */
  const visitor = (side: Side, host?: string) => new Visitor(server.port, side, phones, host)
  const owner = (sql: string, values: unknown[] = []) => ownerQuery(name, sql, values)
  return {
    port: server.port, bank, phones, names, instagram, facebook, whatsapp, real, visitor, owner, pool: db.pool, inShop: db.inShop,
    /** What the worker does, once. */
    async work() {
      const { sendNextAlert } = await import('../src/modules/news/index.ts'), { askBank, sendNextRefund } = await import('../src/modules/money/index.ts')
      await askBank()
      while (await (await import('../src/modules/ai/index.ts')).listenToNext());
      const flows = await import('../src/modules/flows/index.ts')
      while (await flows.readNext());
      while (await flows.doNextLater());
      while (await flows.sendNext());
      await (await import('../src/modules/orders/index.ts')).runTimers()
      while (await (await import('../src/modules/shops/index.ts')).lookAtNextDomain());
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
  readonly host: string
  constructor(port: number, side: Side, phones: PretendPhones, host = `${side}.localhost`) { this.port = port; this.side = side; this.phones = phones; this.host = host }

  ask(method: string, path: string, body?: unknown, headers: Record<string, string> = {}): Promise<Reply> {
    const raw = body === undefined ? undefined : Buffer.isBuffer(body) ? body : Buffer.from(JSON.stringify(body))
    return new Promise((done, fail) => {
      const req = request({
        host: '127.0.0.1', port: this.port, method, path,
        headers: { host: this.host, ...(raw && !Buffer.isBuffer(body) ? { 'content-type': 'application/json' } : {}), ...(raw ? { 'content-length': raw.length } : {}), ...(this.cookie ? { cookie: this.cookie } : {}), ...headers },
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

// The front door: which side, how large, from where. Then the router, or a page.
import { createServer, type IncomingMessage, type Server, type ServerResponse } from 'node:http'
import type { AddressInfo } from 'node:net'
import { createReadStream } from 'node:fs'
import { pipeline } from 'node:stream/promises'
import { healthPool, one, requireWall } from '../core/db.ts'
import { AppError, expected } from '../core/errors.ts'
import type { Body } from '../core/input.ts'
import { openLink } from '../core/links.ts'
import { kindOf, problem } from '../core/log.ts'
import type { LinkKind } from '../core/secret.ts'
import { settings } from '../core/settings.ts'
import { shopHead } from '../modules/items/index.ts'
import { cookieFor, cookieOf, sessionOf } from '../modules/people/index.ts'
import { shopOfHost, siteOfDomain } from '../modules/shops/index.ts'
import { hostName, type Own, ownDomain, sideOf, siteOf } from './hosts.ts'
import { keepOpen, startLive } from './live.ts'
import { SAFE, serveFile, servePage, servePlain, serveWorker } from './pages.ts'
import { admit, findRoute, memberOf } from './router.ts'
import type { Answer, Route, Side } from './route.ts'

/** These read the exact bytes, because the sender signed them. */
const SIGNED = new Set(['/api/bank', '/api/meta', '/api/meta/delete'])
const JSON_BYTES = 64_000, PHOTO_BYTES = 8_000_000, SOUND_BYTES = 44 + 30 * 32_000, META_BYTES = 3_000_000, PHOTOS_AT_ONCE = { shop: 6, stranger: 4 }      // apart, so strangers cannot block a shop
const photosNow = { shop: 0, stranger: 0 }, sending = new Map<string, number>(), FOR_ONE = 2

/** The address of the visitor. Behind our own front door it is the last one in the list, because the others can be made up. */
function ipOf(req: IncomingMessage): string {
  const from = settings.behindProxy ? String(req.headers['x-forwarded-for'] ?? '').split(',').at(-1)!.trim() : '', ip = from || req.socket.remoteAddress || ''
  return ip.includes(':') && !ip.includes('.') ? ip.split(':').slice(0, 4).join(':') : ip       // one home has a whole block of the long kind
}

async function readBody(req: IncomingMessage, most: number): Promise<Buffer> {
  if (Number(req.headers['content-length'] ?? 0) > most) throw new AppError('TOO_BIG')
  const parts: Buffer[] = []
  let size = 0
  for await (const part of req) {
    size += part.length
    if (size > most) throw new AppError('TOO_BIG')
    parts.push(part)
  }
  return Buffer.concat(parts)
}
function readJson(raw: Buffer, type: string | undefined): Body {
  if (!raw.length) return {}
  if (!/^application\/json\b/i.test(type ?? '')) throw new AppError('JSON_ONLY')
  let body: unknown
  try { body = JSON.parse(raw.toString()) } catch { throw new AppError('BAD_JSON') }
  if (!body || typeof body !== 'object' || Array.isArray(body)) throw new AppError('BAD_JSON')
  return body as Body
}

const json = (res: ServerResponse, status: number, data: unknown, headers: Record<string, string> = {}) =>
  res.writeHead(status, { ...SAFE, 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', ...headers }).end(JSON.stringify(data ?? null))

/** Turns anything that was thrown into a "no", and writes down what is a fault of ours. */
function fault(err: unknown, where: string): AppError {
  const no = expected(err)
  if (!no || no.code === 'NO_DATABASE') problem('request_failed', { where, ...kindOf(err) })
  return no ?? new AppError('SOMETHING_BROKE')
}
function refuse(req: IncomingMessage, res: ServerResponse, err: unknown, where: string) {
  if (res.destroyed || res.closed || (req.errored as { code?: string } | null)?.code === 'ECONNRESET') return      // they left, a lift or a tunnel. No fault of ours
  const e = fault(err, where)
  if (res.headersSent) return void res.end()
  if (/^text\/html/.test(req.headers.accept ?? '')) return servePlain(e.words, res, e.status)      // somebody opened the address itself
  json(res, e.status, { error: e.code, words: e.words, ...e.more }, e.status === 503 ? { 'retry-after': '5' } : {})
}

/** On a seller's own domain: only this one shop, and nothing that needs a sign-in or a private link. */
const onOwn = (route: Route, params: Record<string, string>, own: Own) => route.path.startsWith('/api/shop/:shop') ? params.shop === own.handle
  : route.path === '/api/photos/:id' || (route.path === '/api/saved' && route.method === 'GET')

async function api(req: IncomingMessage, res: ServerResponse, side: Side, url: URL, own?: Own): Promise<void> {
  const method = req.method ?? 'GET', found = findRoute(side, method, url.pathname)
  if (!found || (own && !onOwn(found.route, found.params, own))) throw new AppError('NOT_FOUND')
  const { route, params } = found
  // A form on somebody else's page cannot act for a person who is signed in here.
  if (method !== 'GET' && req.headers.origin && req.headers.origin !== (own ? siteOfDomain(own.domain) : siteOf(side))) throw new AppError('OTHER_SITE')
  const ask = { params, query: url.searchParams, headers: req.headers, ip: ipOf(req), side }, known = await admit(route, ask)
  let raw = Buffer.alloc(0) as Buffer
  if (route.photo) {
    if (route.photo.sound && !/^audio\/wav\b/i.test(req.headers['content-type'] ?? '')) throw new AppError('NOT_A_SOUND')
    await route.photo.first?.(ask)
    const kind = known.me ? 'shop' : 'stranger', who = known.me?.userId ?? ask.ip, mine = sending.get(who) ?? 0
    if (photosNow[kind] >= PHOTOS_AT_ONCE[kind] || mine >= FOR_ONE) throw new AppError('BUSY')
    photosNow[kind]++
    sending.set(who, mine + 1)
    try { raw = await readBody(req, route.photo.sound ? SOUND_BYTES : PHOTO_BYTES) } finally {
      photosNow[kind]--
      const left = (sending.get(who) ?? 0) - 1
      left > 0 ? sending.set(who, left) : sending.delete(who)
    }
  } else if (method !== 'GET') raw = await readBody(req, url.pathname === '/api/meta' ? META_BYTES : JSON_BYTES)
  const body = route.photo || SIGNED.has(url.pathname) ? {} : readJson(raw, req.headers['content-type'])
  const out = await route.run({ ...ask, ...known, body, raw }) as Answer | undefined
  if (out && typeof out === 'object' && 'size' in out) {
    res.writeHead(200, { ...SAFE, 'content-type': out.type, 'cache-control': out.keep ?? 'no-store', 'content-length': out.size })
    return pipeline(createReadStream(out.file), res).catch(() => {})      // in pieces, so ten large photos do not fill the memory
  }
  if (out && typeof out === 'object' && 'bytes' in out) {
    return void res.writeHead(200, { ...SAFE, 'content-type': out.type, 'cache-control': 'no-store', 'content-disposition': `attachment; filename="${out.name}"` }).end(out.bytes)
  }
  if (out && typeof out === 'object' && 'signIn' in out) return void json(res, 200, out.data, { 'set-cookie': cookieFor(out.signIn, side) })
  json(res, 200, out)
}

/** The open line of a page. Who may listen is checked as for everything else. */
async function live(req: IncomingMessage, res: ServerResponse, side: Side, url: URL) {
  if (side === 'seller') {
    const s = await sessionOf(cookieOf(req.headers.cookie), side)
    if (!s) throw new AppError('LOGIN_NEEDED')
    return keepOpen(res, `${(await memberOf(s.person.id, url.searchParams.get('shop') ?? undefined, 'see_shop')).storeId}:shop`)
  }
  const kind = url.searchParams.get('kind') as LinkKind
  if (side !== 'buyer' || !['order', 'quote', 'chat', 'driver'].includes(kind)) throw new AppError('NOT_FOUND')
  const l = await openLink(kind, url.searchParams.get('link') ?? undefined)
  keepOpen(res, `${l.storeId}:${l.id}`)
}

/** Our own first words. Everything else on the buyer's side is the name of a shop. */
const OWN_PAGES = new Set(['', 'o', 'q', 'c', 'd', 'orders', 'saved', 'account', 'terms', 'privacy', 'delete-data'])
const NAMES = { buyer: 'TheZeroApp', seller: 'TheZeroApp for shops', desk: 'Desk' }
async function page(req: IncomingMessage, res: ServerResponse, side: Side, url: URL) {
  const accepts = String(req.headers['accept-encoding'] ?? ''), [, first = '', second = '', third] = url.pathname.split('/')
  if (side !== 'buyer' || OWN_PAGES.has(first)) return servePage(side, { title: NAMES[side], hidden: first !== '' || side !== 'buyer' }, accepts, res)
  try {
    const head = await shopHead(decodeURIComponent(first), second === 'item' ? third : undefined)
    if ('movedTo' in head) return void res.writeHead(301, { ...SAFE, location: `/${head.movedTo}${url.pathname.slice(first.length + 1)}`, 'cache-control': 'no-store' }).end()
    servePage(side, { ...head, hidden: second !== '' && second !== 'item' }, accepts, res)
  } catch (err) {
    const no = err instanceof URIError ? new AppError('SHOP_NOT_FOUND') : fault(err, 'GET shop page')
    // A fault of ours can be over in a moment. Then the page asks by itself, and has its button "Try again".
    servePage(side, { title: NAMES.buyer, hidden: true, first: no.status >= 500 ? undefined : { error: no.code, words: no.words, ...no.more } }, accepts, res, no.status)
  }
}

/** The pages of a shop on its own domain: the shop, an item, the bag, asking, and what this phone saved. Everything else stands on our address. */
async function ownPage(req: IncomingMessage, res: ServerResponse, own: Own, url: URL) {
  const to = (address: string) => void res.writeHead(302, { ...SAFE, location: address, 'cache-control': 'no-store' }).end(), [, first = '', item] = url.pathname.split('/')
  if (hostName(req.headers.host) !== own.domain) return to(`${siteOfDomain(own.domain)}${url.pathname}`)
  if (!['', 'item', 'bag', 'ask', 'saved'].includes(first)) return to(`${settings.buyerSite}${url.pathname}`)
  const accepts = String(req.headers['accept-encoding'] ?? '')
  try {
    const head = await shopHead(own.handle, first === 'item' ? item : undefined)
    if ('movedTo' in head) return to(`${settings.buyerSite}/${head.movedTo}`)       // for the minute until we know the new name
    servePage('buyer', { ...head, own: own.handle, hidden: first !== '' && first !== 'item' }, accepts, res)
  } catch (err) {
    const no = fault(err, 'GET own page')
    servePage('buyer', { title: NAMES.buyer, hidden: true, own: own.handle, first: no.status >= 500 ? undefined : { error: no.code, words: no.words } }, accepts, res, no.status)
  }
}

/** For the watcher and for a release: can we reach the database, and is the worker alive? It tells no number and no name. */
async function health(res: ServerResponse, worker: boolean) {
  const ok = await one<{ ok: boolean }>(healthPool, worker ? `select exists (select from beats where part = 'worker' and at > now() - interval '3 minutes') ok` : 'select true ok').then(r => r!.ok, () => false)
  json(res, ok ? 200 : 503, { ok })
}

async function handle(req: IncomingMessage, res: ServerResponse) {
  const url = URL.parse(req.url ?? '/', 'http://x')
  if (!url || /%00/.test(req.url ?? '')) throw new AppError('NOT_FOUND')
  if (url.pathname === '/health') return health(res, url.searchParams.has('worker'))
  // Our front door asks before it gets a certificate. From outside this address is closed.
  if (url.pathname === '/internal/domain' && hostName(req.headers.host) === '127.0.0.1') return json(res, await shopOfHost(hostName(url.searchParams.get('domain') ?? '')) ? 200 : 404, null)
  const ourSide = sideOf(req.headers.host), own = ourSide ? undefined : await ownDomain(req.headers.host), side = ourSide ?? (own && 'buyer')
  if (!side) throw new AppError('NOT_FOUND')
  if (url.pathname === '/api/live' && req.method === 'GET' && !own) return live(req, res, side, url)
  if (url.pathname.startsWith('/api/')) return api(req, res, side, url, own)
  if (req.method !== 'GET' && req.method !== 'HEAD') throw new AppError('NOT_FOUND')
  const accepts = String(req.headers['accept-encoding'] ?? '')
  if (url.pathname.startsWith('/files/') && serveFile(url.pathname, accepts, res)) return
  if (url.pathname === '/sw.js' && serveWorker(accepts, res)) return
  if (/\.[a-z0-9]{2,11}$/i.test(url.pathname) || url.pathname.startsWith('/files/')) throw new AppError('NOT_FOUND')
  return own ? ownPage(req, res, own, url) : page(req, res, side, url)
}

export type Running = { port: number; stop: () => Promise<void> }
export async function startServer(port = settings.port): Promise<Running> {
  await requireWall()
  const stopLive = await startLive()
  const server: Server = createServer((req, res) => {
    handle(req, res).catch(err => refuse(req, res, err, `${req.method} ${(req.url ?? '').split('?')[0]!.split('/').slice(0, 4).map(p => p.length > 20 ? ':' : p).join('/')}`))
  })
  server.headersTimeout = 10_000; server.keepAliveTimeout = 130_000      // the second longer than our front door keeps a line, so it never uses a dead one
  server.requestTimeout = 60_000                            // a photo over a slow line
  await new Promise<void>((done, fail) => { server.once('error', fail); server.listen(port, settings.behindProxy || !settings.live ? '127.0.0.1' : undefined, done) })
  return {
    port: (server.address() as AddressInfo).port,
    // First no new visitors, then the open lines, then the ones who are still here get their answer.
    stop: async () => {
      const closed = new Promise<void>(done => server.close(() => done()))
      await stopLive()
      setInterval(() => server.closeIdleConnections(), 100).unref()      // also the ones that get their last answer now. Our front door would hold them, and everybody would wait
      setTimeout(() => server.closeAllConnections(), 10_000).unref()
      await closed
    },
  }
}

// The pages themselves: three start files and what they load. Read and packed once at the start, then served from memory.
import { createHash } from 'node:crypto'
import { readdirSync, readFileSync } from 'node:fs'
import type { ServerResponse } from 'node:http'
import { brotliCompressSync, constants } from 'node:zlib'
import { settings } from '../core/settings.ts'
import type { Head, Side } from './route.ts'

const TYPES: Record<string, string> = {
  '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.svg': 'image/svg+xml', '.webp': 'image/webp', '.png': 'image/png',
  '.woff2': 'font/woff2', '.webmanifest': 'application/manifest+json', '.txt': 'text/plain; charset=utf-8',
}
type File = { type: string; body: Buffer; packed?: Buffer }
const pack = (body: Buffer) => brotliCompressSync(body, { params: { [constants.BROTLI_PARAM_QUALITY]: 9 } })

const files = new Map<string, File>()
for (const entry of readdirSync('web', { recursive: true, withFileTypes: true })) {
  const ending = /\.[a-z0-9]+$/.exec(entry.name)?.[0] ?? '', type = TYPES[ending]
  if (!entry.isFile() || !type) continue
  const body = readFileSync(`${entry.parentPath}/${entry.name}`), name = `${entry.parentPath}/${entry.name}`.replaceAll('\\', '/').slice('web/'.length)
  files.set(name, { type, body, packed: /^(text|image\/svg|application)/.test(type) ? pack(body) : undefined })
}
/** One number for all files together. A new release has a new number, so a phone never mixes old and new ones. */
export const version = createHash('sha256').update([...files].sort(([a], [b]) => a < b ? -1 : 1)
  .map(([name, f]) => name + createHash('sha256').update(f.body).digest('hex')).join()).digest('hex').slice(0, 10)
const shells = Object.fromEntries((['buyer', 'seller', 'desk'] as const).map(side => [side, readFileSync(`web/${side}.html`, 'utf8').replaceAll('{{files}}', `/files/${version}`)])) as Record<Side, string>

export const SAFE = {
  'content-security-policy': [
    "default-src 'none'", "script-src 'self'", "style-src 'self'", "img-src 'self' blob: data:", "font-src 'self'", "connect-src 'self'", "manifest-src 'self'", "worker-src 'self'",
    "form-action 'none'", "base-uri 'none'", "frame-ancestors 'none'",
  ].join('; '),
  'x-content-type-options': 'nosniff', 'referrer-policy': 'same-origin', 'permissions-policy': 'geolocation=(), payment=(), usb=(), microphone=(), camera=()',
  'cross-origin-opener-policy': 'same-origin',
  ...(settings.live ? { 'strict-transport-security': 'max-age=31536000; includeSubDomains' } : {}),
}

/** /files/<number>/look.css. Kept for a year, because the number changes with the content. A page of an older release gets nothing, so old and new never mix, and it loads itself again. */
export function serveFile(path: string, accepts: string, res: ServerResponse): boolean {
  const [, number = '', name = ''] = /^\/files\/([0-9a-f]{10})\/(.+)$/.exec(path) ?? [], file = files.get(name)
  if (!file || number !== version) return false
  send(res, file, accepts, 'public, max-age=31536000, immutable')
  return true
}
/** The service worker has to sit at the top of the address, and is asked for again each time. */
export function serveWorker(accepts: string, res: ServerResponse): boolean {
  const file = files.get('sw.js')
  if (!file) return false
  const body = Buffer.from(file.body.toString().replaceAll('{{version}}', version))
  send(res, { type: file.type, body }, accepts, 'no-cache')
  return true
}
function send(res: ServerResponse, file: File, accepts: string, keep: string) {
  const packed = file.packed && /\bbr\b/.test(accepts) ? file.packed : undefined, body = packed ?? file.body
  res.writeHead(200,
  { ...SAFE, 'content-type': file.type, 'cache-control': keep, vary: 'accept-encoding', 'content-length': body.length, ...(packed ? { 'content-encoding': 'br' } : {}) }).end(body)
}

const escape = (s: string) => s.replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`)
export function servePage(side: Side, head: Head, accepts: string, res: ServerResponse, status = 200) {
  const meta = [
    `<title>${escape(head.title)}</title>`,
    head.hidden ?? side !== 'buyer' ? '<meta name="robots" content="noindex">' : '',
    head.about ? `<meta name="description" content="${escape(head.about)}"><meta property="og:description" content="${escape(head.about)}">` : '',
    `<meta property="og:title" content="${escape(head.title)}">`,
    head.picture ? `<meta property="og:image" content="${escape(head.picture)}">` : '',
    head.address ? `<link rel="canonical" href="${escape(head.address)}"><meta property="og:url" content="${escape(head.address)}">` : '',
    head.first === undefined ? '' : `<script type="application/json" id="first">${JSON.stringify(head.first).replaceAll('<', '\\u003c')}</script>`,
  ].filter(Boolean).join('\n')
  const html = Buffer.from(shells[side].replace('{{head}}', () => meta)), br = /\bbr\b/.test(accepts)
  const body = br ? brotliCompressSync(html, { params: { [constants.BROTLI_PARAM_QUALITY]: 4 } }) : html
  res.writeHead(status,
  { ...SAFE, 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store', vary: 'accept-encoding', 'content-length': body.length, ...(br ? { 'content-encoding': 'br' } : {}) }).end(body)
}

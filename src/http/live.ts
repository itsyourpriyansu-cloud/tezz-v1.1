// Open pages hear "there is news", and nothing more. Then they ask again, with their normal check. So no name travels on a line that stays open.
import type { ServerResponse } from 'node:http'
import { listen } from '../core/db.ts'
import { AppError } from '../core/errors.ts'

const MOST = 2_000, MOST_ABOUT_ONE = 50                     // open lines on this server, and for one shop or one link
const open = new Map<string, Set<ServerResponse>>()
let count = 0

/** `about`: "<shop>:shop" for its people, or "<shop>:<order, talk or price>" for a buyer. */
export function keepOpen(res: ServerResponse, about: string): void {
  if (res.destroyed || res.closed) return                    // gone while we checked who it is. Its "close" never comes again
  if (count >= MOST || (open.get(about)?.size ?? 0) >= MOST_ABOUT_ONE) throw new AppError('BUSY')
  count++
  res.writeHead(200, { 'content-type': 'text/event-stream', 'cache-control': 'no-store', 'x-accel-buffering': 'no' })
  res.write('retry: 3000\n\ndata: open\n\n')
  const lines = open.get(about) ?? new Set()
  open.set(about, lines.add(res))
  res.on('close', () => {
    count--
    lines.delete(res)
    if (!lines.size) open.delete(about)
  })
}

/** One listener in the database for all open pages. */
export async function startLive(): Promise<() => Promise<void>> {
  const say = (lines: Iterable<ServerResponse>) => { for (const res of lines) res.write('data: news\n\n') }
  const all = function* () { for (const lines of open.values()) yield* lines }
  const stop = await listen('news', about => say(open.get(about) ?? []), () => say(all()))
  // Phones and proxies close a quiet line. A small sign of life keeps it open.
  const alive = setInterval(() => { for (const res of all()) res.write(': \n\n') }, 25_000)
  return async () => {
    clearInterval(alive)
    for (const res of all()) res.end()
    await stop()
  }
}

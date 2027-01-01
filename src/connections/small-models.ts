// Two small open models on this same computer (worker/meaning.ts). No word of a buyer ever leaves the server.
//   8090  what a sentence means, as 384 numbers      8091  which language it is in
import { problem } from '../core/log.ts'
import { settings } from '../core/settings.ts'

export const WIDTH = 384, PORTS = { meaning: 8090, language: 8091 } as const
type Name = keyof typeof PORTS
export interface SmallModels { numbers(which: Name, texts: string[]): Promise<Float32Array[]> }
const LONGEST = { meaning: 500, language: 200 }, WAIT = 2_000     // the models were taught on short messages

const onThisServer: SmallModels = {
  async numbers(which, texts) {
    const res = await fetch(`http://127.0.0.1:${PORTS[which]}/embedding`, {
      method: 'POST', redirect: 'error', headers: { 'content-type': 'application/json' }, signal: AbortSignal.timeout(WAIT),
      body: JSON.stringify({ content: texts, ...(which === 'language' ? { embd_normalize: -1 } : {}) }),
    })
    if (!res.ok) throw new Error('MODEL_ANSWERED_NO')
    const found: Float32Array[] = []
    for (const { index, embedding } of await res.json() as { index: number; embedding: number[][] }[]) found[index] = Float32Array.from(embedding[0] ?? [])
    return found
  },
}
let models = onThisServer
/** For the desk: does it answer right now? Never from what was kept. */
export const answersNow = (which: Name): Promise<boolean> => models.numbers(which, ['hello']).then(found => found.length === 1, () => false)
/** For tests. The real site refuses it. */
export function replaceSmallModels(by: SmallModels) {
  if (settings.live) throw new Error('NOT_ON_THE_REAL_SITE')
  models = by
  kept.clear()
  quiet.clear()
}

const kept = new Map<string, Float32Array>()                     // a page asks about the same waiting message again and again
const quiet = new Map<Name, { until: number; told: number }>()
/** The numbers of each text. Nothing when the model does not answer: then the words alone have to do. */
export async function numbersOf(which: Name, texts: string[]): Promise<Float32Array[] | undefined> {
  const keys = texts.map(t => `${which} ${t.slice(0, LONGEST[which])}`), missing = [...new Set(keys)].filter(k => !kept.has(k)), rest = quiet.get(which)
  if (missing.length) {
    if (rest && rest.until > Date.now()) return undefined        // it did not answer a moment ago, so nobody waits for it again
    try {
      const found = await models.numbers(which, missing.map(k => k.slice(which.length + 1)))
      if (!missing.every((_, i) => found[i]?.length === WIDTH && found[i]!.every(Number.isFinite))) throw new Error('MODEL_ANSWERED_NO')
      for (const [i, k] of missing.entries()) kept.set(k, found[i]!)
      quiet.delete(which)
    } catch {
      // On the desk at most once in ten minutes. The server's own watcher looks every minute and sends the email.
      const now = Date.now(), tell = !rest || rest.told < now - 600_000
      if (tell) problem(`${which}_model_lost`)
      quiet.set(which, { until: now + 5_000, told: tell ? now : rest.told })
      return undefined
    }
  }
  const answer = keys.map(k => kept.get(k)!)
  for (const old of kept.keys()) { if (kept.size <= 1_000) break; kept.delete(old) }
  return answer
}

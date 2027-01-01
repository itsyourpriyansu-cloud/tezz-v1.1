// The small open model that hears what a seller says, on this same computer (worker/meaning.ts). The sound never leaves the server and is never kept.
import { AppError } from '../core/errors.ts'
import { problem } from '../core/log.ts'
import { settings } from '../core/settings.ts'

export const SPEECH_PORT = 8092
/** Gets a WAV and its length, and gives back the words as they were heard. */
export interface Speech { hear(wav: Buffer, seconds: number, until: AbortSignal): Promise<string> }
/** One recording at a time and three that wait, each of another person, because each one takes the whole processor. Nobody waits longer than this, their turn included. */
const WAITING = 4, LONGEST_WAIT = 30_000

const onThisServer: Speech = {
  async hear(wav, seconds, until) {
    const form = new FormData()
    form.append('file', new Blob([new Uint8Array(wav)], { type: 'audio/wav' }), 'voice.wav')
    form.append('response_format', 'json')
    // One try. By itself it reads an unclear recording six times.
    form.append('temperature', '0')
    form.append('temperature_inc', '0')
    // It hears in 50 steps a second. Reading only as much as was said makes a short sentence three times faster.
    form.append('audio_ctx', String(Math.min(1500, Math.max(512, Math.ceil(seconds * 50) + 64))))
    const res = await fetch(`http://127.0.0.1:${SPEECH_PORT}/inference`, { method: 'POST', redirect: 'error', body: form, signal: until })
    const { text } = await res.json() as { text?: unknown }
    if (!res.ok || typeof text !== 'string') throw new Error('MODEL_ANSWERED_NO')
    return text
  },
}
let speech = onThisServer, longest = LONGEST_WAIT, line: Promise<unknown> = Promise.resolve(), told = 0
/** The newest recording of each person who waits. */
const inLine = new Map<string, AbortSignal>()
/** For tests. The real site refuses it. */
export function replaceSpeech(by: Speech, wait = LONGEST_WAIT) {
  if (settings.live) throw new Error('NOT_ON_THE_REAL_SITE')
  speech = by
  longest = wait
}

/** What was said, one seller after the other. The page sends one recording at a time, so who sends again has left the one before. */
export async function hear(wav: Buffer, seconds: number, who: string): Promise<string> {
  if (!inLine.has(who) && inLine.size >= WAITING) throw new AppError('VOICE_BUSY')
  const until = AbortSignal.timeout(longest), mine = line.then(async () => {
    // One that the model has already begun is never broken off for a newer one: the program would go on with it all the same.
    if (until.aborted || inLine.get(who) !== until) throw new AppError('VOICE_BUSY')
    const began = Date.now()
    try { return await speech.hear(wav, seconds, until) } catch {
      if (until.aborted && Date.now() - began < longest / 2) throw new AppError('VOICE_BUSY')      // the line was long, the model is well
      // On the desk at most once in ten minutes. The server's own watcher looks every minute and sends the email.
      if (told < Date.now() - 600_000) { told = Date.now(); problem('speech_model_lost') }
      throw new AppError('VOICE_OFF')
    }
  }).finally(() => { if (inLine.get(who) === until) inLine.delete(who) })
  inLine.set(who, until)
  line = mine.catch(() => {})
  return mine
}

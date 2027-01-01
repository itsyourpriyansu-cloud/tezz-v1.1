// Speaking to the shop's helper: a short recording becomes typed words. It changes nothing, and neither the sound nor the words are kept or written down.
import { hear } from '../../connections/speech.ts'
import { inShop, one } from '../../core/db.ts'
import { AppError } from '../../core/errors.ts'
import { limit } from '../../core/limits.ts'
import { type Call, type Member, member, type Route, withSound } from '../../http/route.ts'
import { fold } from '../ai/index.ts'
import { digits } from './numbers.ts'

const RATE = 16_000, SECOND = RATE * 2, HEAD = 44
/** Above the hiss of a quiet room. 16 bits go up to 32,767. */
const LOUD = 500

/** Only the plain sound that our own page makes: one channel, 16,000 steps a second, 16 bits. */
function soundOf(wav: Buffer): Buffer {
  const fits = wav.length > HEAD && wav.length % 2 === 0 && wav.toString('latin1', 0, 4) === 'RIFF' && wav.toString('latin1', 8, 16) === 'WAVEfmt ' && wav.readUInt32LE(16) === 16
    && wav.readUInt16LE(20) === 1 && wav.readUInt16LE(22) === 1 && wav.readUInt32LE(24) === RATE && wav.readUInt16LE(34) === 16
    && wav.toString('latin1', 36, 40) === 'data' && wav.readUInt32LE(40) === wav.length - HEAD
  if (!fits) throw new AppError('NOT_A_SOUND')
  return wav.subarray(HEAD)
}
/** The model invents words when nobody speaks. So silence never reaches it, and of the quiet before and after the words half a second stays. */
function spoken(sound: Buffer): Buffer {
  let loud = 0, first = 0, last = 0
  for (let i = 0; i < sound.length; i += 2) if (Math.abs(sound.readInt16LE(i)) > LOUD) { if (!loud++) first = i; last = i }
  if (loud < RATE / 50) throw new AppError('NOTHING_HEARD')
  return sound.subarray(Math.max(0, first - SECOND / 2), last + SECOND / 2)
}
function wavOf(sound: Buffer): Buffer {
  const head = Buffer.alloc(HEAD)
  head.write('RIFF', 0); head.writeUInt32LE(HEAD - 8 + sound.length, 4); head.write('WAVEfmt ', 8); head.writeUInt32LE(16, 16)
  head.writeUInt16LE(1, 20); head.writeUInt16LE(1, 22); head.writeUInt32LE(RATE, 24); head.writeUInt32LE(SECOND, 28)
  head.writeUInt16LE(2, 32); head.writeUInt16LE(16, 34); head.write('data', 36); head.writeUInt32LE(sound.length, 40)
  return Buffer.concat([head, sound])
}

/** The words of this shop's items, and the first names of its newest buyers. */
const namesOf = (me: Member) => inShop(me.storeId, async db => (await one<{ names: string[] }>(db, `select array(select title from offerings where gone_at is null)
  || array(select split_part(btrim(name), ' ', 1) from customers order by created_at desc limit 1000) names`))!.names, true)

/** Heard "Phaatima", known "Fatima": it sounds the same, so the shop's own spelling is used. When two names sound the same, nobody can say which one was meant. */
export function ownSpelling(text: string, names: string[]): string {
  const known = new Map<string, string | null>()
  for (const w of names.join(' ').match(/[A-Za-z]{4,}/g) ?? []) {
    const sound = fold(w), before = known.get(sound)
    known.set(sound, before === undefined || before?.toLowerCase() === w.toLowerCase() ? w : null)
  }
  return text.replace(/[A-Za-z]{4,}/g, w => known.get(fold(w)) ?? w)
}

async function listen(c: Call & { me: Member }) {
  await limit(`hear:${c.me.userId}`, 40, 10)
  const sound = spoken(soundOf(c.raw)), names = await namesOf(c.me)
  // "[BLANK_AUDIO]" and "(music)" are remarks of the model, and nobody said them.
  const said = (await hear(wavOf(sound), sound.length / SECOND, c.me.userId)).replace(/\[[^\]]*\]|\([^)]*\)/g, ' ').replace(/\s+/g, ' ').trim()
  if (!/[\p{L}\d]/u.test(said)) throw new AppError('NOTHING_HEARD')
  return { text: ownSpelling(digits(said), names).slice(0, 500) }
}

export const routes: readonly Route[] = [withSound(member('see_shop', 'POST', '/helper/hear', listen))]

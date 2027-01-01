// A phone writes the place inside a photo. For somebody who bakes at home that is their address.
// So only the picture itself is kept: its parts, its colours and which way is up.
import { AppError } from '../../core/errors.ts'

const MOST_PARTS = 1_000
const MOST_PIXELS = 40_000_000                              // a small file can unfold into a picture that kills a cheap phone
export type Clean = { type: 'image/jpeg' | 'image/png'; body: Buffer }

class Broken extends Error {}
const notTooLarge = (width: number, height: number) => {
  if (!width || !height) throw new Broken()
  if (width * height > MOST_PIXELS) throw new AppError('PHOTO_TOO_LARGE')
}

/** Only the "which way is up" number of the camera's notes, as a new small note. */
function turnOnly(notes: Buffer): Buffer | undefined {
  if (notes.toString('latin1', 0, 6) !== 'Exif\0\0') return undefined
  const t = notes.subarray(6), little = t.toString('latin1', 0, 2) === 'II'
  const u16 = (at: number) => little ? t.readUInt16LE(at) : t.readUInt16BE(at), start = little ? t.readUInt32LE(4) : t.readUInt32BE(4)
  for (let i = 0, count = u16(start); i < count; i++) {
    const entry = start + 2 + i * 12
    if (u16(entry) !== 0x112) continue
    const way = u16(entry + 8)
    if (way < 2 || way > 8) return undefined
    return Buffer.concat([Buffer.from([0xff, 0xe1, 0, 34]), Buffer.from('Exif\0\0MM\0*\0\0\0\x08\0\x01\x01\x12\0\x03\0\0\0\x01\0', 'latin1'), Buffer.from([way, 0, 0, 0, 0, 0, 0])])
  }
  return undefined
}

/** Kept: the picture's own parts, its colour profile (E2) and Adobe's colour mark (EE). Everything else from E0 to EF, and comments, goes. */
function keeps(kind: number, part: Buffer): boolean {
  if (kind === 0xe0 || kind === 0xee) return true
  if (kind === 0xe2) return part.toString('latin1', 4, 15) === 'ICC_PROFILE'
  return !(kind >= 0xe1 && kind <= 0xef) && kind !== 0xfe
}
const isSize = (kind: number) => kind >= 0xc0 && kind <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(kind)

function cleanJpeg(b: Buffer): Buffer {
  const kept: Buffer[] = [b.subarray(0, 2)]
  let at = 2
  for (let parts = 0; ; parts++) {
    if (parts > MOST_PARTS) throw new Broken()
    while (b[at] === 0xff && b[at + 1] === 0xff) at++
    const kind = b[at + 1]
    if (b[at] !== 0xff || kind === undefined) throw new Broken()
    // The end. A second picture hidden after it is dropped.
    if (kind === 0xd9) return Buffer.concat([...kept, Buffer.from([0xff, 0xd9])])
    let end = at + 2 + b.readUInt16BE(at + 2)
    if (end > b.length || end < at + 4) throw new Broken()
    const part = b.subarray(at, end)
    if (isSize(kind)) notTooLarge(part.readUInt16BE(7), part.readUInt16BE(5))
    if (kind === 0xe1) {
      try { const turn = turnOnly(part.subarray(4)); if (turn) kept.push(turn) } catch { /* unreadable notes are dropped */ }
    } else if (kind === 0xda) {
      // The picture's data runs until the next real mark.
      const isMark = () => b[end] === 0xff && b[end + 1] !== 0 && b[end + 1] !== 0xff && !(b[end + 1]! >= 0xd0 && b[end + 1]! <= 0xd7)
      while (end < b.length && !isMark()) end++
      if (end >= b.length) throw new Broken()
      kept.push(b.subarray(at, end))
    } else if (keeps(kind, part)) kept.push(part)
    at = end
  }
}

const PNG = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])
function cleanPng(b: Buffer): Buffer {
  notTooLarge(b.readUInt32BE(16), b.readUInt32BE(20))
  const kept: Buffer[] = [PNG]
  for (let at = 8; ;) {
    const end = at + 12 + b.readUInt32BE(at), name = b.toString('latin1', at + 4, at + 8)
    if (end > b.length) throw new Broken()
    if (/^(IHDR|PLTE|IDAT|IEND|tRNS|gAMA|cHRM|sRGB|iCCP|pHYs|sBIT|bKGD)$/.test(name)) kept.push(b.subarray(at, end))
    if (name === 'IEND') return Buffer.concat(kept)
    at = end
  }
}

export function clean(b: Buffer): Clean {
  try {
    if (b[0] === 0xff && b[1] === 0xd8) return { type: 'image/jpeg', body: cleanJpeg(b) }
    if (b.subarray(0, 8).equals(PNG)) return { type: 'image/png', body: cleanPng(b) }
  } catch (err) {
    // Reading past the end means a broken file. Anything we say on purpose goes on.
    if (!(err instanceof Broken) && !(err instanceof RangeError)) throw err
  }
  throw new AppError('NOT_A_PHOTO')
}

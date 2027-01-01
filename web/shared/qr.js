// A picture of a payment link that a phone can scan (QR code), for a buyer who sits at a computer. Nothing leaves the page for it.
// Bytes only, and the lowest of the four safety levels, because a screen has no dirt and no folds. It holds up to 1273 letters.
const CHECKS = [7, 10, 15, 20, 26, 18, 20, 24, 30, 18, 20, 24, 26, 30, 22, 24, 28, 30, 28, 28, 28, 28, 30, 30, 26]     // check bytes of each block, by version
const BLOCKS = [1, 1, 1, 1, 1, 2, 2, 2, 2, 4, 4, 4, 4, 4, 6, 6, 6, 6, 7, 8, 8, 9, 9, 10, 12]

/** How many squares are left for data, and where the small targets stand. */
const turns = v => v < 2 ? 0 : Math.floor(v / 7) + 2
function roomOf(v) {
  const n = turns(v), all = (16 * v + 128) * v + 64
  return Math.floor((n ? all - (25 * n - 10) * n + 55 - (v > 6 ? 36 : 0) : all) / 8)
}
function targets(v) {
  const n = turns(v), size = 17 + 4 * v, step = n && Math.ceil((size - 13) / (n * 2 - 2)) * 2
  return n ? [6, ...Array.from({ length: n - 1 }, (_, i) => size - 7 - (n - 2 - i) * step)] : []
}

/** Counting in the field of 256 numbers that the checks use. */
function times(x, y) {
  let z = 0
  for (let i = 7; i >= 0; i--) { z = (z << 1) ^ ((z >>> 7) * 0x11d); z ^= ((y >>> i) & 1) * x }
  return z
}
function checksOf(data, many) {
  const by = [...Array(many - 1).fill(0), 1], rest = Array(many).fill(0)
  for (let i = 0, root = 1; i < many; i++, root = times(root, 2)) for (let j = 0; j < many; j++) by[j] = times(by[j], root) ^ (by[j + 1] ?? 0)
  for (const b of data) { const f = b ^ rest.shift(); rest.push(0); by.forEach((c, i) => { rest[i] ^= times(c, f) }) }
  return rest
}
/** The bytes of the text with their checks, mixed so that a stain never hits one block alone. */
function wordsOf(bytes, v) {
  const room = roomOf(v), many = CHECKS[v - 1], blocks = BLOCKS[v - 1], data = room - many * blocks
  let bits = `0100${bytes.length.toString(2).padStart(v < 10 ? 8 : 16, '0')}${Array.from(bytes, b => b.toString(2).padStart(8, '0')).join('')}`
  bits += '0'.repeat(Math.min(4, data * 8 - bits.length))
  bits += '0'.repeat(-bits.length & 7)
  const words = bits.match(/.{8}/g).map(b => parseInt(b, 2))
  for (let pad = 0xec; words.length < data; pad ^= 0xfd) words.push(pad)
  const short = blocks - room % blocks, size = Math.floor(room / blocks) - many, parts = []
  for (let i = 0, at = 0; i < blocks; i++) parts.push(words.slice(at, at += size + (i < short ? 0 : 1)))
  const mixed = [], ends = parts.map(p => checksOf(p, many))
  for (const [list, length] of [[parts, size + 1], [ends, many]]) for (let i = 0; i < length; i++) for (const p of list) if (i < p.length) mixed.push(p[i])
  return mixed
}

/** Rows of true and false, from top left. True is black. */
export function squaresOf(text) {
  const bytes = new TextEncoder().encode(text), v = CHECKS.findIndex((many, i) => roomOf(i + 1) - many * BLOCKS[i] >= bytes.length + (i < 9 ? 2 : 3)) + 1
  if (!v) return undefined
  const size = 17 + 4 * v, all = Array.from({ length: size }, () => Array(size)), put = (x, y, on) => { if (x >= 0 && y >= 0 && x < size && y < size) all[y][x] = on }
  for (let i = 0; i < size; i++) { put(6, i, i % 2 === 0); put(i, 6, i % 2 === 0) }
  for (const [cx, cy] of [[3, 3], [size - 4, 3], [3, size - 4]]) for (let y = -4; y <= 4; y++) for (let x = -4; x <= 4; x++) {
    const far = Math.max(Math.abs(x), Math.abs(y))
    put(cx + x, cy + y, far !== 2 && far !== 4)
  }
  const spots = targets(v), last = spots.length - 1
  spots.forEach((cy, i) => spots.forEach((cx, j) => {
    if ((i === 0 && (j === 0 || j === last)) || (i === last && j === 0)) return
    for (let y = -2; y <= 2; y++) for (let x = -2; x <= 2; x++) put(cx + x, cy + y, Math.max(Math.abs(x), Math.abs(y)) !== 1)
  }))
  // What kind of picture this is: the lowest level, and pattern 0. shortcut: always pattern 0, weigh all eight when a phone ever fails to read one.
  const bit = (n, i) => ((n >>> i) & 1) === 1, kind = 0x77c4
  for (let i = 0; i < 15; i++) {
    put(8, i < 6 ? i : i < 8 ? i + 1 : size - 15 + i, bit(kind, i))
    put(i < 8 ? size - 1 - i : i < 9 ? 7 : 14 - i, 8, bit(kind, i))
  }
  put(8, size - 8, true)
  if (v > 6) {
    let rest = v
    for (let i = 0; i < 12; i++) rest = (rest << 1) ^ ((rest >>> 11) * 0x1f25)
    for (let i = 0; i < 18; i++) { const a = size - 11 + i % 3, b = Math.floor(i / 3); put(a, b, bit(v << 12 | rest, i)); put(b, a, bit(v << 12 | rest, i)) }
  }
  // The bytes run in pairs of columns, up and down, from the right.
  const words = wordsOf(bytes, v)
  for (let right = size - 1, n = 0; right > 0; right -= 2) {
    if (right === 6) right = 5
    for (let i = 0; i < size; i++) for (const x of [right, right - 1]) {
      const y = ((right + 1) & 2) === 0 ? size - 1 - i : i
      if (all[y][x] === undefined) { all[y][x] = (n < words.length * 8 && bit(words[n >>> 3], 7 - (n & 7))) !== ((x + y) % 2 === 0); n++ }
    }
  }
  return all
}
/** What an `svg` needs to draw it, with the white edge that phones look for. */
export function qr(text) {
  const all = squaresOf(text)
  return all && { size: all.length + 8, path: all.flatMap((row, y) => row.map((on, x) => on ? `M${x + 4} ${y + 4}h1v1h-1z` : '')).join('') }
}

// Reads an .xlsx file: a zip of small text files. It comes from a stranger's computer, so its size, its zip and every number in it may be wrong on purpose.
import { inflateRawSync } from 'node:zlib'
import { AppError } from './errors.ts'

/** What a box holds when Excel shows a fault in it, such as #REF! */
export const ERROR = '#ERROR'
/** Rows keep the number that Excel shows, and empty boxes are left out. */
export type Page = { name: string; rows: Map<number, Record<string, string>> }

/** All parts together may grow to this when unpacked. A small file that unpacks to gigabytes stops here. */
const MOST_BYTES = 16_000_000, MOST_BOXES = 30_000, MOST_LETTERS = 3_000_000, MOST_PAGES = 20, LONGEST = 5_000

/** The text between two marks, without a pattern that slows down on a broken file. */
function between(s: string, from: string, to: string): string {
  const a = s.indexOf(from), b = a < 0 ? -1 : s.indexOf(to, a + from.length)
  return b < 0 ? '' : s.slice(a + from.length, b)
}
const letter = (n: string) => {
  const code = /^x/i.test(n) ? parseInt(n.slice(1), 16) : Number(n)
  return code <= 0x10ffff ? String.fromCodePoint(code) : ''
}
const plain = (s: string) => s.replace(/&#(x[0-9a-f]{1,6}|[0-9]{1,7});/gi, (_, n: string) => letter(n))
  .replaceAll('&lt;', '<').replaceAll('&gt;', '>').replaceAll('&quot;', '"').replaceAll('&apos;', "'").replaceAll('&amp;', '&')
const attribute = (head: string, name: string) => plain(between(` ${head}`, ` ${name}="`, '"'))
/** Every <t> of a box. Words with several colours come in several of them. The reading help of Japanese boxes is left out. */
function words(xml: string): string {
  const own = xml.split('<rPh').map((p, i) => i ? p.slice(p.indexOf('</rPh>') + 6 || p.length) : p).join('')
  return plain(own.split(/<t(?=[ >])/).slice(1).map(p => {
    const a = p.indexOf('>'), b = p.indexOf('</t>')
    return b > a && p[a - 1] !== '/' ? p.slice(a + 1, b) : ''
  }).join('')).slice(0, LONGEST)
}

/** Gives back a way to ask for one part by its name. An unknown part is empty. */
function unzip(file: Buffer): (name: string) => string {
  const end = file.lastIndexOf('PK\x05\x06', undefined, 'latin1'), parts = new Map<string, { at: number; size: number; packed: boolean }>()
  if (end < 0) throw new AppError('NOT_EXCEL')
  let at = file.readUInt32LE(end + 16), left = MOST_BYTES
  for (let i = file.readUInt16LE(end + 10); i > 0; i--) {
    const long = file.readUInt16LE(at + 28)
    parts.set(file.toString('utf8', at + 46, at + 46 + long), { at: file.readUInt32LE(at + 42), size: file.readUInt32LE(at + 20), packed: file.readUInt16LE(at + 10) !== 0 })
    at += 46 + long + file.readUInt16LE(at + 30) + file.readUInt16LE(at + 32)
  }
  return name => {
    const part = parts.get(name)
    if (!part) return ''
    const start = part.at + 30 + file.readUInt16LE(part.at + 26) + file.readUInt16LE(part.at + 28), data = file.subarray(start, start + part.size)
    const whole = part.packed ? inflateRawSync(data, { maxOutputLength: Math.max(1, left) }) : data
    if ((left -= whole.length) < 0) throw new AppError('TOO_BIG')
    return whole.toString('utf8')
  }
}

/** What somebody sees in the box. A formula gives its result and is never run. */
function shown(head: string, inside: string, shared: string[]): string {
  const kind = attribute(head, 't'), value = plain(between(inside, '<v>', '</v>') || between(inside, '<v xml:space="preserve">', '</v>'))
  const text = kind === 's' ? shared[Number(value)] ?? '' : kind === 'inlineStr' ? words(inside) : kind === 'b' ? (value === '1' ? 'yes' : 'no') : kind === 'e' ? ERROR
    : kind === 'str' || value === '' || !Number.isFinite(Number(value)) ? value : String(Number(value))
  return text.slice(0, LONGEST).replaceAll('\r', '').replace(/[\0\u200b\ufeff]/g, '').trim()
}

/** Every page of the file, also when Google Sheets or LibreOffice saved it. */
export function readBook(file: Buffer): Page[] {
  // The old .xls, and any file with a password, begin like this.
  if (file.subarray(0, 4).toString('hex') === 'd0cf11e0') throw new AppError('FILE_LOCKED')
  if (file.toString('latin1', 0, 2) !== 'PK') throw new AppError('NOT_EXCEL')
  try { return pagesOf(unzip(file)) } catch (err) {
    if (err instanceof AppError) throw err
    throw new AppError((err as { code?: string }).code === 'ERR_BUFFER_TOO_LARGE' ? 'TOO_BIG' : 'NOT_EXCEL')
  }
}
function pagesOf(part: (name: string) => string): Page[] {
  const book = part('xl/workbook.xml')
  if (!book) throw new AppError('NOT_EXCEL')
  const where = new Map(part('xl/_rels/workbook.xml.rels').split('<Relationship ').slice(1).map(r => [attribute(r, 'Id'), attribute(r, 'Target')]))
  const shared = part('xl/sharedStrings.xml').split(/<si(?=[ >/])/).slice(1).map(words)
  let boxes = 0, letters = 0
  return book.split('<sheet ').slice(1, MOST_PAGES + 1).map(s => {
    const target = where.get(attribute(s, 'r:id')) ?? '', rows: Page['rows'] = new Map()
    for (const box of part(target.startsWith('/') ? target.slice(1) : `xl/${target}`).split('<c ').slice(1)) {
      const stop = box.indexOf('>'), head = box.slice(0, stop)
      if (stop < 0 || head.endsWith('/')) continue
      const text = shown(head, box.slice(stop + 1).split('</c>', 1)[0]!, shared), [, column, row] = /^([A-Z]{1,3})(\d{1,7})$/.exec(attribute(head, 'r')) ?? []
      if (!text || !column) continue
      if (++boxes > MOST_BOXES || (letters += text.length) > MOST_LETTERS) throw new AppError('TOO_BIG')
      const line = rows.get(Number(row)) ?? {}
      line[column] = text
      rows.set(Number(row), line)
    }
    return { name: attribute(s, 'name'), rows }
  })
}

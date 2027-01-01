// Writes an .xlsx file: a zip of small text files, so no library is needed.
import { crc32 } from 'node:zlib'

export type Box = [text: string, look?: number] | null
/** `frozen`: how many rows stay on top while scrolling. `lists`: boxes where one of a few words is picked. */
export type Sheet = { name: string; widths: number[]; rows: Box[][]; lists?: { boxes: string; from: string[] }[]; frozen?: number }
// Excel ignores line breaks in look 0, so nothing uses it.
export const TITLE = 1, HEAD = 2, KNOWN = 3, FILL_IN = 4, EXAMPLE = 5, NOTE = 6

const HEADER = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>', MAIN = 'xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"'
const REL = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships', PACKAGE = 'http://schemas.openxmlformats.org/package/2006'
const safe = (s: string) => s.replace(/[\x00-\x08\x0b\x0c\x0e-\x1f]/g, '').replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;')
const font = (more = '', size = 11) => `<font>${more}<sz val="${size}"/><name val="Arial"/></font>`
const fill = (rgb: string) => `<fill><patternFill patternType="solid"><fgColor rgb="FF${rgb}"/></patternFill></fill>`
// 49 is "text", so "10" or "=)" stays exactly as it was typed.
const xf = (f: number, bg: number, border: number) => `<xf numFmtId="49" fontId="${f}" fillId="${bg}" borderId="${border}" applyNumberFormat="1" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment vertical="top" wrapText="1"/></xf>`
const LINE = ['left', 'right', 'top', 'bottom'].map(side => `<${side} style="thin"><color rgb="FFC9C9C9"/></${side}>`).join('')
const STYLES = `${HEADER}<styleSheet ${MAIN}><fonts count="5">${font()}${font('<b/>', 16)}${font('<b/><color rgb="FFFFFFFF"/>')}${font('<b/>')}${font('<i/><color rgb="FF6B6B6B"/>')}</fonts><fills count="5"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill>${fill('1C1E1F')}${fill('F3E8FF')}${fill('FFF9C4')}</fills><borders count="2"><border><left/><right/><top/><bottom/></border><border>${LINE}</border></borders><cellStyleXfs count="1"><xf/></cellStyleXfs><cellXfs count="8">${xf(0, 0, 0)}${xf(1, 0, 0)}${xf(2, 2, 1)}${xf(3, 3, 1)}${xf(0, 4, 1)}${xf(4, 0, 1)}${xf(0, 0, 0)}${xf(0, 0, 1)}</cellXfs></styleSheet>`

/** 0 is A, 26 is AA. */
export const column = (i: number): string => (i > 25 ? column(Math.floor(i / 26) - 1) : '') + String.fromCharCode(65 + i % 26)
/** Room for every line of the longest box. It is only a start: the row still grows when somebody types more. */
function height(boxes: Box[], widths: number[]): number {
  if (boxes.some(b => b?.[1] === TITLE)) return 26
  const lines = boxes.map((b, i) => b ? b[0].split('\n').reduce((n, l) => n + Math.max(1, Math.ceil(l.length / widths[i]!)), 0) : 1)
  return 5 + 15 * Math.max(1, ...lines)
}
const top = (rows: number) => `<sheetViews><sheetView workbookViewId="0"><pane ySplit="${rows}" topLeftCell="A${rows + 1}" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews>`
const wide = (w: number, i: number) => `<col min="${i + 1}" max="${i + 1}" width="${w}" customWidth="1"/>`
const box = (b: Box, i: number, row: number) => b ? `<c r="${column(i)}${row}" s="${b[1] ?? NOTE}" t="inlineStr"><is><t xml:space="preserve">${safe(b[0])}</t></is></c>` : ''
const pick = (l: { boxes: string; from: string[] }) => `<dataValidation type="list" allowBlank="1" showErrorMessage="1" errorTitle="Please choose from the list" error="Tap the arrow and pick one." sqref="${l.boxes}">
<formula1>${safe(`"${l.from.join(',')}"`)}</formula1></dataValidation>`
const sheetXml = ({ widths, rows, lists = [], frozen }: Sheet) => [HEADER, `<worksheet ${MAIN}>`, frozen ? top(frozen) : '', `<cols>${widths.map(wide).join('')}</cols><sheetData>`,
  ...rows.map((boxes, r) => `<row r="${r + 1}" ht="${height(boxes, widths)}">${boxes.map((b, i) => box(b, i, r + 1)).join('')}</row>`), '</sheetData>',
  lists.length ? `<dataValidations count="${lists.length}">${lists.map(pick).join('')}</dataValidations>` : '', '</worksheet>'].join('')

const TYPES = 'application/vnd.openxmlformats-officedocument.spreadsheetml', part = (path: string, kind: string) => `<Override PartName="/xl/${path}.xml" ContentType="${TYPES}.${kind}+xml"/>`
export function workbook(sheets: Sheet[]): Buffer {
  const ids = sheets.map((_, i) => i + 1)
  return zip([
    ['[Content_Types].xml', `${HEADER}<Types xmlns="${PACKAGE}/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
<Default Extension="xml" ContentType="application/xml"/>${part('workbook', 'sheet.main')}${part('styles', 'styles')}${ids.map(i => part(`worksheets/sheet${i}`, 'worksheet')).join('')}</Types>`],
    ['_rels/.rels', `${HEADER}<Relationships xmlns="${PACKAGE}/relationships"><Relationship Id="rId1" Type="${REL}/officeDocument" Target="xl/workbook.xml"/></Relationships>`],
    ['xl/workbook.xml', `${HEADER}<workbook ${MAIN} xmlns:r="${REL}"><sheets>${sheets.map((s, i) => `<sheet name="${safe(s.name)}" sheetId="${i + 1}" r:id="rId${i + 1}"/>`).join('')}</sheets></workbook>`],
    ['xl/_rels/workbook.xml.rels', `${HEADER}<Relationships xmlns="${PACKAGE}/relationships">${ids.map(i => `<Relationship Id="rId${i}" Type="${REL}/worksheet" Target="worksheets/sheet${i}.xml"/>`).join('')}
<Relationship Id="rId${ids.length + 1}" Type="${REL}/styles" Target="styles.xml"/></Relationships>`],
    ['xl/styles.xml', STYLES], ...sheets.map((s, i): [string, string] => [`xl/worksheets/sheet${i + 1}.xml`, sheetXml(s)]),
  ])
}

/** The parts are stored as they are, not pressed. A file for 200 items stays under 400 KB. */
function zip(files: [string, string][]): Buffer {
  const before: Buffer[] = [], index: Buffer[] = []
  let at = 0
  for (const [name, text] of files) {
    const data = Buffer.from(text), head = Buffer.alloc(26), tail = Buffer.alloc(14)
    head.writeUInt16LE(20, 0)
    head.writeUInt16LE(0x21, 8)                              // 1 January 1980
    head.writeUInt32LE(crc32(data), 10)
    head.writeUInt32LE(data.length, 14)
    head.writeUInt32LE(data.length, 18)
    head.writeUInt16LE(name.length, 22)
    tail.writeUInt32LE(at, 10)
    before.push(Buffer.from('PK\x03\x04'), head, Buffer.from(name), data)
    index.push(Buffer.from('PK\x01\x02\x14\x00'), head, tail, Buffer.from(name))
    at += 30 + name.length + data.length
  }
  const list = Buffer.concat(index), end = Buffer.alloc(22)
  end.write('PK\x05\x06', 'latin1')
  end.writeUInt16LE(files.length, 8)
  end.writeUInt16LE(files.length, 10)
  end.writeUInt32LE(list.length, 12)
  end.writeUInt32LE(at, 16)
  return Buffer.concat([...before, list, end])
}

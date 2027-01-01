// One way to write the same word. People type baaki, baki and bakki, and all three are meant to be equal.

// Hindi and Telugu letters sit in the same order in Unicode, so one table turns both into English letters.
const VOWELS: Record<number, string> = { 5: 'a', 6: 'a', 7: 'i', 8: 'i', 9: 'u', 10: 'u', 11: 'ru', 14: 'e', 15: 'e', 16: 'ai', 17: 'o', 18: 'o', 19: 'o', 20: 'au' }
const CONSONANTS = 'k kh g gh n ch ch j jh n t th d dh n t th d dh n n p ph b bh m y r r l l l v sh sh s h'.split(' ')
const SIGNS: Record<number, string> = { 62: 'a', 63: 'i', 64: 'i', 65: 'u', 66: 'u', 67: 'ru', 69: 'e', 70: 'e', 71: 'e', 72: 'ai', 73: 'o', 74: 'o', 75: 'o', 76: 'au', 77: '' }
function romanise(text: string): string {
  let out = '', open = false                                   // open: a consonant whose built-in "a" is still possible
  for (const c of text) {
    const code = c.codePointAt(0)!, hindi = code >= 0x900 && code < 0x980, at = hindi ? code - 0x900 : code >= 0xc00 && code < 0xc80 ? code - 0xc00 : -1
    if (at === 60) continue                                    // the dot under Hindi letters
    if (open && !(at in SIGNS) && (!hindi || at >= 0)) out += 'a'
    open = at >= 21 && at <= 57
    out += at < 0 ? c : open ? CONSONANTS[at - 21] : SIGNS[at] ?? VOWELS[at] ?? (at >= 1 && at <= 3 ? 'n' : ' ')
  }
  return out + (open && /[\u0c00-\u0c7f]/.test(text) ? 'a' : '')
}
/** The model was taught with exactly these steps, so a change here needs a new model. */
export const fold = (text: string) => romanise(text.normalize('NFC')).normalize('NFKD').toLowerCase()
  .replace(/\[[a-z]+\]/g, ' ').replace(/[^a-z\s]/g, ' ')
  .replace(/ee|ie/g, 'i').replace(/oo|ou/g, 'u').replace(/ph/g, 'f').replace(/w/g, 'v').replace(/z/g, 'j').replace(/([ckgtdpbs])h/g, '$1')
  .replace(/(.)\1+/g, '$1').replace(/\s+/g, ' ').trim()
export const folded = (words: string) => new Set(words.trim().split(/\s+/).map(fold))

// Words that say nothing about WHICH item is meant.
const PLAIN = folded(`a an the of for with and or in on at to is are was do does did you your we our i my me it this that these those there one any all what which how much many when where who can could would will please pls tell know
  want need like get have has take give send share show make made cost costs price prices pricing rate rates charge
  charges fee fees card list package packages total amount full about each per only just new also here now
  sell sells selling menu item items product products available
  hi hello hey mam madam sir akka anna didi bhaiya andi ji garu na kya hai hain ka ki ke ko ko se mein me par aur ek
  kitna kitne kitni kaise batao bataiye batado bhejo rate daam paisa lete lagega padega padenge hoga karte karna liye chahiye
  entha enta enti emi ela oka oka unda undi untundi avutundi avuthundi padutundi ki ku lo tho kosam cheppandi pampandi
  kavali teesukuntaru teesukuntara chestaru chestara cheyinchali set box piece pieces
  banwana banwane banane banate karwana karwane lagwane lete leti lenge jodi pair cheyinchadaniki cheyadaniki teesukovadaniki konte kontey padthundi rupaye rupees dhara dharalu
  evlo evvalavu vilai eshtu bele ethra vila koto dam kiti kitila kimmat qeemat keemat ketla ketlo ketlu bhav kinne kinna di da aa ahe che enna`)
export const tokens = (s: string) => fold(s).split(' ').filter(w => w && !PLAIN.has(w)).map(w => w.length > 3 ? w.replace(/s$/, '') : w)
/** One wrong, missing or extra letter is forgiven in longer words. */
export function close(a: string, b: string): boolean {
  if (a === b) return true
  if (Math.min(a.length, b.length) < 5 || Math.abs(a.length - b.length) > 1) return false
  let i = 0
  while (a[i] === b[i] && i < a.length) i++
  const x = a.slice(i), y = b.slice(i)
  return x.slice(1) === y.slice(1) || x.slice(1) === y || x === y.slice(1)
}
export const alike = (a: string, b: string) => close(a, b) || (Math.min(a.length, b.length) >= 4 && (a.startsWith(b) || b.startsWith(a)))

const UNIT = '(?:mah|gb|tb|mb|kgs?|kilos?|gm|grams?|g|ml|litres?|cm|mm|inch|tiers?|photos?|minutes?|mins?|hours?|days?|pages?|pieces?|people)'
const MEASURE = new RegExp(`\\d+(?:\\.\\d+)?(?:\\s*${UNIT}\\b)?`, 'g')
/** "2.5 kg" and "20 pieces" in a text, each written in one way. */
export const measures = (text: string): string[] => (text.normalize('NFKC').toLowerCase().replace(/(?<=\d),(?=\d{3}\b)/g, '').match(MEASURE) ?? [])
  .map(v => v.replace(/\s+/g, '').replace(/(?:minutes?|mins?)$/, 'min').replace(/(?:kilos?|kgs?)$/, 'kg').replace(/(?:gm|grams?)$/, 'g'))

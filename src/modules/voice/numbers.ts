// Spoken numbers as digits, in English and in Hindi written with English letters: "aath sau pachaas" is 850, "saadhe paanch baje" is 5:30.

/** One spelling for the many ways a word is written: pachaas, pachas. It keeps every h, or "saath" (with) would be "saat" (seven). */
const plain = (w: string) => w.toLowerCase().replace(/ee|ie|ii/g, 'i').replace(/oo/g, 'u').replace(/w/g, 'v').replace(/z/g, 'j').replace(/([a-z])\1+/g, '$1')

const HINDI = `ek|do|tin|char|panch,paanch|che,chhe,chah,chhah|sat|ath|nau|das,dus
  |gyarah,gyara,igyarah|barah|terah|chaudah,chauda|pandrah,pandra|solah,sola|satrah,satra|atharah,athara,atthara|unis|bis
  |ikis|bais|teis|chaubis|pachis|chabis,chhabis|satais|athais,atthais|untis|tis
  |iktis,ikatis|batis|taintis,tetis|chauntis|paintis|chatis,chhatis|saintis|adtis,artis|untalis,unchalis|chalis
  |iktalis|bayalis|taintalis,tetalis|chavalis,chauvalis|paintalis|chiyalis|saintalis|adtalis|unchas|pachas
  |ikyavan|bavan|tirpan|chauvan|pachpan|chhapan,chapan|satavan|athavan,atthavan|unsath|sath
  |iksath|basath|tirsath|chaunsath|painsath|chiyasath|sadsath|adsath|unhatar|satar
  |ikhatar|bahatar|tihatar|chauhatar|pachhatar,pachatar|chihatar|satatar|athatar,atthatar|unasi|asi
  |ikyasi|bayasi|tirasi|chaurasi|pachasi|chiyasi|satasi|athasi,atthasi|navasi|nabe
  |ikyanave,ikyanve|banave,banve|tiranave,tiranve|chauranave,chauranve|pachanave,pachanve|chiyanave,chiyanve|satanave,satanve|athanave,atthanave,athanve|ninyanave,ninyanve`
const UNITS = 'one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen'.split(' ')
const TENS = 'twenty thirty forty fifty sixty seventy eighty ninety'.split(' ')
const DAYS = 'first second third fourth fifth sixth seventh eighth ninth tenth eleventh twelfth thirteenth fourteenth fifteenth sixteenth seventeenth eighteenth nineteenth'.split(' ')

/** `tens`: a small one may follow, as in twenty five. `day`: only a date is meant, as in twentieth January. */
type Word = { n: number; tens?: true; day?: true }
const NUMBERS = new Map<string, Word>()
for (const [i, ways] of HINDI.split('|').entries()) for (const w of ways.trim().split(',')) NUMBERS.set(plain(w), { n: i + 1 })
for (const [i, w] of UNITS.entries()) NUMBERS.set(plain(w), { n: i + 1 })
for (const [i, w] of DAYS.entries()) NUMBERS.set(plain(w), { n: i + 1, day: true })
for (const [i, w] of TENS.entries()) {
  NUMBERS.set(plain(w), { n: (i + 2) * 10, tens: true })
  NUMBERS.set(plain(w.replace(/y$/, 'ieth')), { n: (i + 2) * 10, day: true })
}
const TIMES = new Map([['sau', 100], ['hundred', 100], ['hajar', 1_000], ['thousand', 1_000], ['lakh', 100_000], ['lak', 100_000], ['lakhs', 100_000]])
/** Saadhe paanch is 5.5, sava sau is 125, paune do is 1.75. And dhai is 2.5, dedh is 1.5, without another number. */
const HALF = new Map([['sadhe', .5], ['sava', .25], ['paune', -.25]]), WITH_HALF = new Map([['dhai', 2.5], ['adhai', 2.5], ['dedh', 1.5], ['ded', 1.5]])

const MONTH = /^(?:jan|feb|far|mar(?:ch)?$|apr|may$|mai$|jun|jul|aug|sep|sit|oct|akt|nov|nav|dec|dis)/i
/** A small word such as "do" or "saath" is a number only before one of these. "Kar do" is not 2. */
const COUNTED = /^(?:%|percent\w*|per|pratishat|rup\w*|rs|baje|baj|bje|am|pm|o|din|days?|ghant\w*|hours?|minutes?|kilo\w*|kg|gram\w*|tarikh|taarikh|hafte|weeks?|mahine|months?|pieces?)$/i
const DO_AFTER = /^(?:kar|bata|bol|de|rakh|bhej|likh|band|khol|hata|badal|laga|bana|dikha|le|mita|jod|daal|dal)$/i
const SMALL = new Set(UNITS.slice(1, 9))                         // two to nine, in English, are always numbers

type Found = { value: number; end: number; /** A hundred or more was said, so it is a number for sure. */ large: boolean; half: boolean; day: boolean }
/** The next word. Nothing when something other than a space or a hyphen stands between. */
const after = (parts: string[], i: number) => i + 2 < parts.length && /^[\s-]+$/.test(parts[i + 1]!) ? i + 2 : undefined

/** Reads as many words as belong to one number, starting at `from`. */
function numberAt(parts: string[], from: number): Found | undefined {
  let total = 0, open: number | undefined, half: number | undefined, tens = false, day = false, large = false, smallest = Infinity, words = 0, end = from
  for (let at: number | undefined = from; at !== undefined; at = after(parts, at)) {
    const raw = parts[at]!, w = plain(raw), known = NUMBERS.get(w), times = TIMES.get(w), n = known?.n ?? (/^\d/.test(raw) ? Number(raw.replace(/,/g, '')) : undefined)
    if (/^(?:and|aur)$/i.test(raw)) {
      // "800 and 50" is how the model writes eight hundred and fifty. "4 and 5" are two numbers.
      if (!large && open !== undefined && open >= 100 && open % 100 === 0 && half === undefined) { total = open; open = undefined; smallest = 100; large = true }
      const next = after(parts, at)
      if (!large || open !== undefined || next === undefined || !(NUMBERS.has(plain(parts[next]!)) || /^\d{1,2}$/.test(parts[next]!))) break
      words++
      continue
    }
    if (HALF.has(w) && open === undefined && half === undefined) half = HALF.get(w)
    else if (WITH_HALF.has(w) && open === undefined && half === undefined) open = WITH_HALF.get(w)
    else if (times) {
      if (times >= smallest) break
      total += ((open ?? 1) + (half ?? 0)) * times
      open = half = undefined
      smallest = times
      large = true
    } else if (n !== undefined) {
      if (open === undefined ? n >= smallest : !(tens && known && n < 10)) break
      open = (open ?? 0) + n
      tens = Boolean(known?.tens)
      day ||= Boolean(known?.day)
    } else break
    if (known || times || HALF.has(w) || WITH_HALF.has(w)) words++
    end = at
  }
  if (!words || (half !== undefined && open === undefined)) return undefined        // digits stay as they are, and "sava" alone is no number
  return { value: total + (open ?? 0) + (half ?? 0), end, large, half: half !== undefined, day }
}

/** Is it really a number here, or an everyday word that looks like one? */
function isNumber(parts: string[], from: number, f: Found): boolean {
  const first = plain(parts[from]!), at = after(parts, f.end), next = at === undefined ? '' : parts[at]!
  if (f.value <= 0 || (first === 'do' && DO_AFTER.test(parts[from - 2] ?? ''))) return false
  if (f.day) return MONTH.test(next) || (/^of$/i.test(next) && MONTH.test(parts[at! + 2] ?? ''))
  const sure = f.large || (f.value >= 10 && !f.half && f.value % 1 === 0 && first !== 'sath')
  return sure || COUNTED.test(next) || MONTH.test(next) || SMALL.has(parts[from]!.toLowerCase())
}

/** The same words, with digits in the place of spoken numbers. */
export function digits(text: string): string {
  const parts = text.match(/[\p{L}\p{M}]+|\d[\d,]*(?:\.\d+)?|[^\p{L}\p{M}\d]+/gu) ?? [], out: string[] = []
  for (let i = 0; i < parts.length; i++) {
    const found = numberAt(parts, i)
    if (!found || !isNumber(parts, i, found)) { out.push(parts[i]!); continue }
    const { value, end } = found, clock = value % 1 && /^baj/i.test(parts[after(parts, end) ?? -1] ?? '')
    out.push(clock ? `${Math.floor(value)}:${String(value % 1 * 60).padStart(2, '0')}` : String(Math.round(value * 100) / 100))
    i = end
  }
  return out.join('')
}

// What may stand in one box of the Excel file, and how it is read. Typed by a person, so every usual way of writing is understood, and nothing is guessed.
import { MOST_PAISE } from '../../core/input.ts'
import { hidePrivate } from '../ai/index.ts'

/** A box that cannot be read. Its words are shown to the seller, beside the row. */
export class Wrong extends Error {}
const wrong = (why: string): never => { throw new Wrong(why) }

/** Two names that a person would call the same. */
export const plain = (s: string) => s.normalize('NFKC').toLowerCase().replace(/\s+/g, ' ').trim()

export const yesOrNo = (t: string) => /^(?:yes|y|true|haan|avunu)$/i.test(t) ? true : /^(?:no|n|false|nahi|ledu)$/i.test(t) ? false : wrong('Write Yes or No.')
export const rupeesFrom = (least: number) => (t: string): number => {
  const m = /^(?:₹|rs\.?|inr)?\s*(\d{1,3}(?:,\d{2,3})+|\d{1,9})(?:\.0{1,2})?\s*(?:\/-|₹|rs\.?|rupees)?$/i.exec(t)
  if (!m) return wrong(`"${t.slice(0, 30)}" is not a clear price. Write only whole rupees, like 1500.`)
  const paise = Number(m[1]!.replaceAll(',', '')) * 100
  return paise < least * 100 || paise > MOST_PAISE ? wrong(`A price here is between ₹${least} and ₹50,00,000.`) : paise
}
export const wholeFrom = (least: number, most: number) => (t: string): number => {
  const n = Number(/^(\d{1,7})(?:\s*(?:%|hours?|hrs?|pieces?|pcs|boxes))?$/i.exec(t)?.[1])
  return n >= least && n <= most ? n : wrong(`Write a number from ${least} to ${most}.`)
}
/** 10:30, 7 PM and 7.30 pm. Excel may turn a time into a part of the day, so 0.4375 is half past ten. */
export function clock(t: string): string {
  const m = /^(\d{1,2})(?:[:.](\d{2}))?(?::00)?\s*([ap])?\.?\s*m?\.?$/i.exec(t), half = m?.[3]?.toLowerCase(), h = Number(m?.[1]), late = Number(m?.[2] ?? 0)
  let minutes = -1
  if (/^0?\.\d{3,}$/.test(t) || t === '0.5') minutes = Math.round(Number(t) * 1440)
  else if (half && h >= 1 && h <= 12) minutes = (h % 12 + (half === 'p' ? 12 : 0)) * 60 + late
  else if (m?.[2] && !half) minutes = h * 60 + late
  if (minutes < 0 || minutes >= 1440 || late > 59) return wrong('Write a time like 10:00 AM.')
  return `${String(Math.floor(minutes / 60)).padStart(2, '0')}:${String(minutes % 60).padStart(2, '0')}`
}
export const WEEK = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday']
export function weekdays(t: string): number[] {
  if (/^(?:none|no|never|open every day|all days open)$/i.test(t)) return []
  const found = t.split(/\s*(?:,|&|\/|\band\b)\s*|\s+/i).filter(Boolean).map(w => {
    const n = w.length < 3 ? -1 : WEEK.findIndex(d => `${d.toLowerCase()}s`.startsWith(w.toLowerCase()))
    return n < 0 ? wrong('Write days like Sunday, Monday. Write None if you never close.') : n
  })
  return [...new Set(found)].sort()
}

/** Words a buyer may read. Nothing that gives away a person, and no blanks of our own. */
const PRIVATE: Record<string, string> = { email: 'email address', upi: 'UPI name', link: 'link', phone: 'phone number', address: 'house address', code: 'code', number: 'long number' }
export const wordsUpTo = (most: number) => (t: string): string => {
  const hidden = hidePrivate(t)
  if (/[{}]/.test(t)) return wrong('Please leave out { and }.')
  if (hidden !== t) return wrong(`Please leave out the ${PRIVATE[/\[(email|upi|link|phone|address|code|number)\]/.exec(hidden)?.[1] ?? ''] ?? 'private words'}. The app gives it to buyers when they need it.`)
  return t.length > most ? wrong(`This has ${t.length} letters. Please keep it under ${most}.`) : t
}
export const lineUpTo = (most: number) => (t: string) => wordsUpTo(most)(t.replace(/\s*\n\s*/g, ' '))
export const oneOfThese = (choices: readonly string[]) => (t: string): string => choices.find(c => plain(c) === plain(t)) ?? wrong(`Pick one of: ${choices.join(', ')}.`)
/** Words between commas, each from the list. */
export const someOf = (choices: readonly string[]) => (t: string): string[] => {
  const found = t.split(/\s*[,&/\n]\s*|\s+and\s+/i).filter(Boolean).map(w => choices.find(c => plain(c) === plain(w)) ?? wrong(`We know these words here: ${choices.join(', ')}. For anything else please write it into "About it".`))
  return choices.filter(c => found.includes(c))
}

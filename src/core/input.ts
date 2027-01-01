// Checks everything that comes from a screen. Nothing reaches a module or the database without passing one of these.
import { AppError } from './errors.ts'

export type Body = Record<string, unknown>
const bad = (field: string) => new AppError('BAD_INPUT', { field })

export function text(v: unknown, field: string, max = 200): string {
  if (typeof v !== 'string' || !v.trim() || v.trim().length > max || v.includes('\0') || !v.isWellFormed()) throw bad(field)
  return v.trim()
}
/** For words that our own sentences are built from. Curly brackets mark a blank there, so they are refused. */
export function name(v: unknown, field: string, max = 80): string {
  const t = text(v, field, max)
  if (/[{}\n\r]/.test(t)) throw bad(field)
  return t
}
export function whole(v: unknown, field: string, min: number, max: number): number {
  if (typeof v !== 'number' || !Number.isInteger(v) || v < min || v > max) throw bad(field)
  return v
}
/** What was typed, or nothing. For codes and numbers that are compared right after. */
export const typed = (v: unknown) => typeof v === 'string' ? v.trim() : ''
/** Money is counted in paise, and always whole rupees. The top is ₹50 lakh. */
export const MOST_PAISE = 500_000_000
export function paise(v: unknown, field: string, min = 100): number {
  const n = whole(v, field, min, MOST_PAISE)
  if (n % 100) throw bad(field)
  return n
}
export function yes(v: unknown, field: string): boolean {
  if (typeof v !== 'boolean') throw bad(field)
  return v
}
export function oneOf<const T extends string>(v: unknown, field: string, choices: readonly T[]): T {
  if (!choices.includes(v as T)) throw bad(field)
  return v as T
}
const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i
export const isUuid = (v: unknown): v is string => typeof v === 'string' && UUID.test(v)
export function uuid(v: unknown, field: string): string {
  if (!isUuid(v)) throw bad(field)
  return v.toLowerCase()
}
/** An Indian number may be typed in any usual way. */
export function phone(v: unknown, field = 'phone'): string {
  const n = typeof v === 'string' ? v.replace(/[\s()-]/g, '').replace(/^(?:0|91)?([6-9]\d{9})$/, '+91$1') : ''
  if (!/^\+[1-9]\d{7,14}$/.test(n)) throw bad(field)
  return n
}
export function day(v: unknown, field = 'day'): string {
  if (typeof v !== 'string' || !/^20\d\d-\d\d-\d\d$/.test(v) || new Date(`${v}T00:00:00Z`).toJSON()?.slice(0, 10) !== v) throw bad(field)
  return v
}
export function time(v: unknown, field = 'time'): string {
  if (typeof v !== 'string' || !/^([01]\d|2[0-3]):[0-5]\d$/.test(v)) throw bad(field)
  return v
}
export function list(v: unknown, field: string, max: number, min = 0): unknown[] {
  if (!Array.isArray(v) || v.length > max || v.length < min) throw bad(field)
  return v
}
export function object(v: unknown, field: string): Body {
  if (!v || typeof v !== 'object' || Array.isArray(v)) throw bad(field)
  return v as Body
}
export const objects = (v: unknown, field: string, max: number, min = 0): Body[] => list(v, field, max, min).map(x => object(x, field))
/** Empty when nothing was given. Otherwise it must pass the check. */
export const maybe = <T>(v: unknown, check: (v: unknown) => T): T | null => v == null || v === '' ? null : check(v)
/** An https address of a real site. Never code, never a sign-in inside the address, never a bare number. */
export function webAddress(v: unknown, field: string): string {
  const t = text(v, field, 500), url = URL.parse(/^[a-z][a-z0-9+.-]*:/i.test(t) ? t : `https://${t}`)
  if (url?.protocol !== 'https:' || url.username || url.password || !/\.[a-z][a-z0-9-]+$/i.test(url.hostname)) throw bad(field)
  return url.href
}
/** True when the screen sent this field. Saving changes only what was sent. */
export const has = (b: Body, field: string) => Object.hasOwn(b, field)

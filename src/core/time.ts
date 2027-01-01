// Days and hours. All shops are in India, so a "day" is a day in India, whatever the server's clock says.

const OFFSET = 5.5 * 3_600_000
export const HOUR = 3_600_000
export const DAY = 24 * HOUR

/** "2027-01-09" and "16:30" as a moment. */
export const moment = (day: string, at: string) => new Date(`${day}T${at.slice(0, 5)}:00+05:30`)
/** The day in India at this moment. */
export const dayOf = (at: Date) => new Date(at.getTime() + OFFSET).toISOString().slice(0, 10)
/** The clock in India at this moment, like "16:30". */
export const clockOf = (at: Date) => new Date(at.getTime() + OFFSET).toISOString().slice(11, 16)
export const today = () => dayOf(new Date())
export const addDays = (day: string, days: number) => new Date(Date.parse(`${day}T00:00:00Z`) + days * DAY).toISOString().slice(0, 10)
/** 0 is Sunday. */
export const weekday = (day: string) => new Date(`${day}T00:00:00Z`).getUTCDay()
/** Hour and minute as minutes since midnight, and back. */
export const minutes = (at: string) => Number(at.slice(0, 2)) * 60 + Number(at.slice(3, 5))
export const clock = (min: number) => `${String(Math.floor(min / 60)).padStart(2, '0')}:${String(min % 60).padStart(2, '0')}`

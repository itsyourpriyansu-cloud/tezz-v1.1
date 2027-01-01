// Days sellers make offers for. Festivals move every year, so each year is a list of its own.
// 2027: DoPT order F. No. 12/2/2023-JCA of 16 July 2026, read on staffnews.in. Eid and Bakrid can move by a day with the moon.
// When a year is missing here, only the fixed days are offered, and the seller types the others.

const FIXED: [name: string, monthDay: string][] = [
  ['New Year', '01-01'], ['Republic Day', '01-26'], ["Valentine's Day", '02-14'], ["Women's Day", '03-08'], ['Independence Day', '08-15'],
  ["Teachers' Day", '09-05'], ["Children's Day", '11-14'], ['Christmas', '12-25'],
]
const MOVING: [name: string, day: string][] = [
  ['Sankranti', '2027-01-14'], ['Pongal', '2027-01-15'], ['Eid', '2027-03-10'], ['Holi', '2027-03-23'], ['Easter', '2027-03-28'], ['Ugadi and Gudi Padwa', '2027-04-07'],
  ['Ram Navami', '2027-04-15'], ['Bakrid', '2027-05-17'], ['Raksha Bandhan', '2027-08-17'], ['Janmashtami', '2027-08-25'], ['Ganesh Chaturthi', '2027-09-04'],
  ['Onam', '2027-09-12'], ['Dussehra', '2027-10-09'], ['Karwa Chauth', '2027-10-18'], ['Diwali', '2027-10-29'], ['Bhai Dooj', '2027-10-31'],
]
/** What comes next, the nearest first. */
export function nextEvents(today: string, most = 8): { name: string; day: string }[] {
  const year = Number(today.slice(0, 4)), fixed = [year, year + 1].flatMap(y => FIXED.map(([name, d]) => ({ name, day: `${y}-${d}` })))
  return [...fixed, ...MOVING.map(([name, day]) => ({ name, day }))].filter(e => e.day >= today).sort((a, b) => a.day.localeCompare(b.day)).slice(0, most)
}

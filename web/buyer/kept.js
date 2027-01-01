// One row for an order or a price: its private link, what it says now, and the days on which something happens.
import { addDays, day, dayKey, hour, today, when } from '../shared/words.js'

const long = d => day(d, { near: false }), LIVE = ['pending_payment', 'confirmed', 'in_progress', 'ready', 'asked', 'sent']
const titleOf = items => items.length > 1 ? `${items[0].title} and ${items.length - 1} more` : items[0]?.title ?? 'Your order'
export const rowOfOrder = (link, o) => ({ link, shop: o.shop, title: titleOf(o.items), due: o.due, until: o.until, handover: o.handover, state: o.state, since: o.since, payUntil: o.payUntil,

    asks: (o.questions.date ?? o.questions.price ?? o.questions.design) && { until: (o.questions.date ?? o.questions.price)?.endsAt },
    check: o.can.check, again: o.state === 'confirmed' && !o.story?.some(x => x.kind === 'checked') })
export const rowOfPrice = (link, q) => ({ link, price: true, shop: q.shop, title: q.title ?? q.wish.split('\n')[0].slice(0, 60), due: q.wantedOn,
  state: q.status, endsAt: q.endsAt, since: q.endsAt ?? q.askedAt })
export const isLive = x => LIVE.includes(x.state)

/** [colour, sign, words] */
export function saysOf(x) {
  if (x.price) return { asked: ['tap', 'tag-fill', 'Waiting for the price'], sent: ['needs', 'tag-fill', 'Price is here'],
    refused: ['', 'tag-fill', 'You said no'], accepted: ['money', 'tag-fill', 'It is an order now'] }[x.state] ?? ['', 'tag-fill', 'This price has ended']
  if (x.asks && isLive(x)) return ['needs', 'bell-fill', `${x.shop.name} asks you something`]
  return { pending_payment: ['needs', 'currency-inr', 'Waiting for your payment'], confirmed: ['tap', 'receipt-fill', `Booked for ${long(x.due)}`], in_progress: ['tap', 'receipt-fill', `Being made, for ${long(x.due)}`],
    ready: ['buyer', 'bag-fill', `Ready, for ${long(x.due)}`], handed_over: ['money', 'receipt-fill', x.since ? `Done, ${long(x.since)}` : 'Done'], cancelled: ['', 'receipt-fill', 'Cancelled'] }[x.state] ?? ['', 'receipt-fill', 'It was not paid, so it ended']
}
/** Everything that is still to come, the first first. `pink`: something to collect. */
export function comingOf(rows) {
  const all = []
  for (const x of rows.filter(isLive)) {
    const say = (at, icon, words, more = {}) => all.push({ at: String(at), day: dayKey(at), title: `${long(at)}, ${hour(at)}`, icon, words, link: x.link, x, ...more })
    if (x.price) { if (x.state === 'sent') say(x.endsAt, 'tag-fill', `The price for ${x.title} ends`); continue }
    if (x.state === 'pending_payment') { say(x.payUntil, 'currency-inr', `Pay for ${x.title}`); continue }
    if (x.asks?.until) say(x.asks.until, 'bell-fill', `${x.shop.name} asks you something`)
    const look = x.check ? today() : x.again && addDays(dayKey(x.due), -2)
    if (look && look >= today()) say(look, 'bell-fill', `Look once more at ${x.title}`, { title: long(look) })
    say(x.due, x.handover === 'courier' ? 'package-fill' : 'bag-fill', x.handover === 'courier' ? `${x.title} goes to the courier, ${x.shop.name}` : `Collect ${x.title}, ${x.shop.name}`, { title: when(x).replace(/^(Today|Tomorrow)/, long(x.due)), pink: true })
  }
  return all.filter(e => e.day >= today()).sort((a, b) => a.day.localeCompare(b.day) || a.at.localeCompare(b.at))
}
/** A file that every calendar app opens. */
export function calendarFile(list) {
  const stamp = d => new Date(d).toISOString().replace(/[-:]|\.\d{3}/g, ''), clean = s => s.replace(/[\\;,]/g, c => `\\${c}`).replace(/\s+/g, ' '), plain = d => d.replaceAll('-', '')
  return ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//TheZeroApp//Orders//EN', ...list.flatMap(e => ['BEGIN:VEVENT', `UID:${plain(e.day)}-${e.link.slice(3, 19)}-${e.icon}@thezeroapp`, `DTSTAMP:${stamp(Date.now())}`,
    ...e.pink && e.x.until && e.x.handover !== 'courier' ? [`DTSTART:${stamp(e.x.due)}`, `DTEND:${stamp(e.x.until)}`] : [`DTSTART;VALUE=DATE:${plain(e.day)}`], `SUMMARY:${clean(e.words)}`, `URL:${location.origin}${e.link}`, 'END:VEVENT']), 'END:VCALENDAR', ''].join('\r\n')
}

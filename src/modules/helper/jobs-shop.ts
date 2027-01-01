// The shop's own rules, days, saved answers and the own list. Always through the same function as the page that does it.
import { type Db, many, one } from '../../core/db.ts'
import type { Member } from '../../http/route.ts'
import { tokens } from '../ai/index.ts'
import { setDay } from '../orders/index.ts'
import { addTask, changeTask, doneTask, dropTask } from '../plan/index.ts'
import { saveAnswer, saveSettingsIn, type Shop, shopRules } from '../shops/index.ts'
import { type Ask, count, dayWords, findOrder, findTask, hourWords, isReply, type Job, need, type Plan, type Reply, type Task, taskRows } from './find.ts'
import { answerParts, setting } from './setting.ts'
import { todo } from './todo.ts'
import { WEEKDAYS } from './values.ts'

const names = (days: number[]) => days.length ? [...days].sort().map(d => WEEKDAYS[d]).join(', ') : 'No day'
const long = (hours: number) => hours && hours % 24 === 0 ? count(hours / 24, 'day') : count(hours, 'hour')
const rules = async (db: Db) => { await one(db, 'select from stores where id = current_shop() for update'); return shopRules(db) }
type Fields = Partial<Pick<Shop, 'opens' | 'closes' | 'closedWeekdays' | 'dayHolds' | 'noticeHours' | 'advancePercent'>>
const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b)
const dayRows = async (db: Db, days: string[]) => {
  const found = new Map((await many<{ day: string; closed: boolean; holds: number | null; opens: string | null; closes: string | null; due: number }>(db, `select d::date "day", coalesce(s.closed, false) "closed", s.holds, to_char(s.opens, 'HH24:MI') "opens", to_char(s.closes, 'HH24:MI') "closes", (select count(*) from orders o where o.store_id = current_shop() and o.state in ('confirmed', 'in_progress', 'ready')
    and (o.due_at at time zone 'Asia/Kolkata')::date = d::date) "due" from unnest($1::date[]) d left join store_days s on s.store_id = current_shop() and s.day = d::date`, [days])).map(r => [r.day, r]))
  return days.map(d => found.get(d)!)
}

const label = (days: string[]) => days.length === 1 ? dayWords(days[0]!) : `${dayWords(days[0]!)} to ${dayWords(days.at(-1)!)}`
/** Several fields of the shop, or several days: each job says which. */
const shop: Job = {
  right: 'edit_shop',
  async plan(db, ask): Promise<Plan | Reply> {
    const s = setting(ask.plain), now = await shopRules(db), page = { to: '/settings', words: 'Open the settings' }
    const fields = (summary: string, set: Fields, words: (f: Fields) => string, note?: string, warning?: string): Plan | Reply => {
      const was = Object.fromEntries(Object.keys(set).map(k => [k, now[k as keyof Fields]])) as Fields
      return same(was, set) ? { text: `${summary}: ${words(was)}. That is how it is already.` } : { summary, show: [words(was), words(set)], input: { set }, note, ...(warning ? { warning, look: true as const } : {}) }
    }
    if (!s) return { text: 'Which rule of the shop? I can change your hours, days off, places a day, the notice and the advance.', link: page }
    if (s.what === 'advance') return s.value === undefined || s.value < 25 || s.value > 100 ? need(`How much is paid first? Between 25% and 100%. It is ${now.advancePercent}% now.`, undefined, undefined, ' to ')
      : fields('Paid first', { advancePercent: s.value }, f => `${f.advancePercent}%`, 'Only for new orders.')
    if (s.what === 'notice') return s.value === undefined ? need(`How long before must people order? It is ${long(now.noticeHours)} now.`) : fields('Notice', { noticeHours: s.value }, f => long(f.noticeHours!), 'Items with a notice of their own keep it.')
    if (s.what === 'hours' && s.weekly) return { text: 'The hours are the same for every week day. For one date you can say: open 11 to 5 on 14 February', link: page }
    if (s.what === 'hours' && s.days) {
      const was = (await dayRows(db, s.days))[0]!, opens = s.opens ?? was.opens ?? now.opens, closes = s.closes ?? was.closes ?? now.closes, at = (from: string, to: string) => `${hourWords(from)} to ${hourWords(to)}`
      return { summary: `Hours on ${label(s.days)}`, show: [at(was.opens ?? now.opens, was.closes ?? now.closes), at(opens, closes)], input: { days: s.days, hours: { opens, closes } }, note: 'Only then. Other days stay as they are.' }
    }
    if (s.what === 'hours') return !s.opens && !s.closes ? need(`From when to when? You are open ${hourWords(now.opens)} to ${hourWords(now.closes)} now.`)
      : fields('Open', { opens: s.opens ?? now.opens, closes: s.closes ?? now.closes }, f => `${hourWords(f.opens!)} to ${hourWords(f.closes!)}`, 'Orders that are booked keep their hour.')
    if (s.what === 'weekly') {
      const closed = s.closed ? [...new Set([...now.closedWeekdays, ...s.days])].sort() : now.closedWeekdays.filter(d => !s.days.includes(d))
      return fields('Closed every week', { closedWeekdays: closed }, f => names(f.closedWeekdays!), 'Orders on these days stay.', closed.length === 7 ? 'Then you are never open.' : undefined)
    }
    if (s.what === 'holds' && !s.days.length) return s.value === undefined ? need(`How many places does a day have? It is ${now.dayHolds} now.`) : fields('Places a day', { dayHolds: s.value }, f => String(f.dayHolds), 'Orders that are booked stay.', s.value === 0 ? 'Then nobody can order.' : undefined)
    const days = s.days, rows = await dayRows(db, days)
    if (!days.length) return need(s.what === 'dates' && s.closed ? 'Which day are you closed?' : 'Which day do you mean?', undefined, undefined, ' on ')
    const on = label(days), due = rows.reduce((n, r) => n + r.due, 0)
    if (s.what === 'holds') return s.value === undefined ? need(`How many places does ${on} have?`) : { summary: `Places on ${on}`, show: [String(rows[0]!.holds ?? now.dayHolds), String(s.value)], input: { days, holds: s.value }, note: due ? `${count(due, 'order')} on that day stay.` : undefined }
    if (s.what !== 'dates') return { text: 'I am not sure which rule you mean, so I changed nothing.', link: page }
    if (!s.closed && days.every((d, i) => !rows[i]!.closed && !now.closedWeekdays.includes(new Date(`${d}T00:00:00Z`).getUTCDay()))) return { text: `${on} is open already.` }
    if (!s.closed && days.some(d => now.closedWeekdays.includes(new Date(`${d}T00:00:00Z`).getUTCDay()))) return { text: `You are closed on that day every week. To open it, say: open every ${WEEKDAYS[new Date(`${days[0]}T00:00:00Z`).getUTCDay()]}`, link: page }
    if (s.closed && rows.every(r => r.closed)) return { text: `${on} is closed already.` }
    return { summary: on, show: s.closed ? ['Open', 'Closed'] : ['Closed', 'Open'], input: { days, closed: s.closed }, ...(due && s.closed ? { look: true as const, warning: `${count(due, 'order')} for then stay as they are. Please look at them.` } : {}),
      note: s.which === undefined || !s.closed ? undefined : `Only this one. For every week say: close every ${WEEKDAYS[s.which]}` }
  },
  async now(db, { set, days, closed, hours }) {
    if (set) { const r = await rules(db); return Object.keys(set).map(k => r[k as keyof Fields]) }
    await rules(db)
    return (await dayRows(db, days)).map(r => hours ? [r.opens, r.closes] : closed === undefined ? r.holds : r.closed)
  },
  put: async (db, me, { set, days, closed, holds, hours }) => { if (set) return saveSettingsIn(db, me, set); for (const d of days) await setDay(me, d,
    hours ?? (closed === undefined ? { holds } : { closed })) },
  back: async (db, me, { set, days, closed, hours }, was) => {
    if (set) return saveSettingsIn(db, me, Object.fromEntries(Object.keys(set).map((k, i) => [k, was[i]])))
    for (const [i, d] of days.entries()) await setDay(me, d, hours ? { opens: was[i][0], closes: was[i][1] } : closed === undefined ? { holds: was[i] } : { closed: was[i] })
  },
}

type Answer = { topic: string; question: string; answer: string | null }
const answers = (db: Db, topic: string | null = null) => many<Answer>(db,
  'select topic, question, answer from store_answers where store_id = current_shop() and ($1::text is null or topic = $1) order by topic', [topic])
const answer: Job = {
  right: 'edit_shop',
  async plan(db, ask): Promise<Plan | Reply> {
    const { about, answer: words } = answerParts(ask.raw), all = await answers(db), said = new Set(tokens(about ?? ask.plain)), page = { to: '/settings/answers', words: 'Open the answers' }
    const found = all.filter(a => a.topic === ask.pick.topic), fits = found.length ? found : all.filter(a => tokens(`${a.question} ${a.topic.replace(/_/g, ' ')}`).some(w => said.has(w)))
    if (fits.length > 1) return need('Which question do you mean?', fits.slice(0, 8).map(a => ({ label: a.question, pick: { topic: a.topic } })))
    const a = fits[0]
    if (!a) return { text: 'I could not find that question. You can add it on the page with your answers.', link: page }
    if (!words) return need(`What is the answer to "${a.question}"? Buyers read your words.`, undefined, { topic: a.topic }, ': ')
    return { summary: a.question, show: [a.answer ?? 'No answer yet', words], input: { topic: a.topic, question: a.question, answer: words }, pick: { topic: a.topic }, look: true }
  },
  now: async (db, { topic }) => (await answers(db, topic))[0]?.answer ?? null,
  put: (db, _, { topic, question, answer: words }) => saveAnswer(db, { topic, question, answer: words }),
  back: (db, _, { topic, question }, was) => saveAnswer(db, { topic, question, answer: was }),
}

// ── the own list ──
const when = (t: { day?: string | null; time?: string | null }) => t.day ? `${dayWords(t.day)}${t.time ? `, ${hourWords(t.time)}` : ''}` : 'No day'
const full = (t: Task) => `${t.title}, ${when(t)}`
const body = ({ id: _, done: __, ...t }: Partial<Task>) => ({ ...t, time: t.time && t.time.slice(0, 5) })
const row = async (db: Db, id: string) => { await one(db, 'select from tasks where id = $1 for update', [id]); return (await taskRows(db, id))[0] ?? null }
const now = async (db: Db, { task }: { task?: string }, made?: { id: string }) => {
  const t = made?.id || task ? await row(db, (made?.id ?? task)!) : null
  return t && { ...body(t), done: t.done }
}
/** "Pack the box for Kiran's order" belongs to that order, when there is exactly one. */
const FOR = /\bfor\s+(?:the\s+)?(?:(TZ-[A-Z0-9]+)|(?:the\s+)?order\s+(?:of\s+)?(\p{L}+)|(\p{L}+)(?:['\u2019]s|\s+ka|\s+ke)?\s+order)\b/iu
const newTask: Job = {
  right: 'see_shop',
  async plan(db, ask): Promise<Plan | Reply> {
    const t = todo(ask.raw), title = t?.title
    if (!title) return need('What should I put on your list?')
    const on = t.day ?? (t.hour ? todayOr(t.hour) : null), own = FOR.exec(ask.raw), o = own || ask.pick.order ? await findOrder(db, { ...ask, plain: own?.[0] ?? '' }) : null
    if (o && isReply(o)) return o
    return { summary: title, show: ['', when({ day: on, time: t.hour })], input: { title, day: on, time: t.hour ?? null, order: o?.id ?? null }, note: o ? `For the order of ${o.buyer}` : t.hour ? 'You are reminded at that hour.' : undefined }
  },
  now, put: (_, me, b) => addTask(me, { ...b, remindBefore: b.time ? 0 : null }),
  back: (_, me, __, ___, made) => dropTask(me, made.id, new URLSearchParams()),
}
function todayOr(hour: string): string { const at = new Date(Date.now() + 5.5 * 3_600_000).toISOString(); return hour > at.slice(11, 16) ? at.slice(0, 10)
  : new Date(Date.parse(at) + 86_400_000).toISOString().slice(0, 10) }
const onList = (look: (t: Task, ask: Ask) => Plan | Reply, done: (ask: Ask) => boolean, rest: Pick<Job, 'put' | 'back'>): Job => ({
  right: 'see_shop',
  async plan(db, ask) { const t = await findTask(db, ask, done(ask)); return isReply(t) ? t : look(t, ask) }, now, ...rest,
})
const reopens = (ask: Ask) => Boolean(todo(ask.raw)?.open)
const at = (me: Member, id: string, was: Task, done: boolean) => doneTask(me, id, { done, ...(was.repeats ? { day: was.day } : {}) })
export const shopJobs: Record<string, Job> = {
  set_shop: shop, set_answer: answer, task_add: newTask,
  task_change: onList((t, ask) => {
    const to = todo(ask.raw, [t.title], true), set = { ...(to?.title ? { title: to.title } : {}), ...(to?.day ? { day: to.day } : {}),
      ...(to?.hour ? { time: to.hour, day: to.day ?? t.day ?? todayOr(to.hour) } : {}) }, next = { ...t, ...set }
    if (!Object.keys(set).length) return need(`What should change? It says: ${full(t)}`, undefined, { task: t.id }, ' to ')
    return same(t, next) ? { text: 'It says that already.', pick: { task: t.id } } : { summary: 'Your list', show: [full(t), full(next)], input: { task: t.id, set }, pick: { task: t.id } }
  }, () => false, { put: async (db, me, { task, set }) => { await changeTask(me, task, { ...body((await row(db, task))!), ...set }) },
    back: async (_, me, { task }, was) => { await changeTask(me, task, body(was)) } }),
  task_done: onList((t, ask) => ({ summary: t.title, show: reopens(ask) ? ['Done', 'Open again'] : ['Open', 'Done'], input: { task: t.id, done: !reopens(ask) }, pick: { task: t.id } }), reopens,
    { put: async (db, me, { task, done }) => { await at(me, task, (await row(db, task))!, done) }, back: async (_, me, { task, done }, was) => { await at(me, task, was, !done) } }),
  task_delete: onList(t => ({ summary: 'Take off your list', show: [full(t), 'Gone'], input: { task: t.id }, pick: { task: t.id } }), () => false,
    { put: async (_, me, { task }) => { await dropTask(me, task, new URLSearchParams()) }, back: async (_, me, __, was) => { await addTask(me, body(was)) } }),
}

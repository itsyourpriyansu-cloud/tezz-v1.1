// Once a minute on the real server: looks, writes one line, sends an email when something is over its limit, and makes the numbers page.
// It reads counts only. Never a name, a phone, a link or a message.
import { execFileSync } from 'node:child_process'
import { appendFileSync, closeSync, existsSync, openSync, readFileSync, readSync, renameSync, statfsSync, statSync, writeFileSync } from 'node:fs'
import { cpus, freemem, totalmem } from 'node:os'
import { page } from './page.mjs'

const MINUTE = 60, HOUR = 3600, DAY = 86_400
const lastOf = (rows, n) => rows.slice(-n), sum = (rows, key) => rows.reduce((s, r) => s + (r[key] ?? 0), 0)

/** Each alarm: when is it bad (true, false, or null for "cannot say"), for how many minutes in a row, and what to do. */
export const ALARMS = [
  { id: 'open', say: 'The site does not answer', after: 2, bad: r => !r.up },
  { id: 'worker', say: 'The worker has stopped. No replies, alerts or refunds', after: 3, bad: r => r.up ? !r.worker : null },
  { id: 'slow', say: 'Pages are slow: 5 of 100 take over 1 second', after: 10, bad: r => r.visits >= 5 ? r.p95 > 1000 : null },
  // Three faults at least, so that one bad page on a quiet night wakes nobody.
  { id: 'faults', say: 'More than 2 of 100 pages fail', after: 1, bad: (r, rows) => { const five = lastOf(rows, 5); return sum(five, 'faults') >= 3 && sum(five, 'faults') > sum(five, 'visits') * .02 } },
  { id: 'cpu', say: 'The processor is busy, over 80%', after: 10, bad: r => r.cpu > 80 },
  { id: 'memory', say: 'Memory is nearly full, over 90%', after: 10, bad: r => r.memory > 90 },
  { id: 'disk', say: 'Less than 3 GB of disk is free', after: 5, bad: r => r.diskFree < 3 },
  { id: 'messages', say: 'A message or alert waits for more than 2 minutes', after: 2, bad: r => r.messageWait == null ? null : r.messageWait > 120 },
  { id: 'inbox', say: 'News from Instagram, or a message to it, waits for more than 10 minutes', after: 2, bad: r => r.newsWait == null ? null : r.newsWait > 0 },
  { id: 'replies', say: 'A ready reply takes more than 5 minutes', after: 2, bad: r => r.replyWait == null ? null : r.replyWait > 300 },
  { id: 'danger', say: 'Somebody feels ill or may be in danger, and the shop has not answered for 10 minutes. Call the shop now', after: 10, bad: r => r.danger == null ? null : r.danger > 0 },
  { id: 'problems', say: 'The app wrote down a problem that nobody has looked at. Open the desk', after: 10, bad: r => r.problems == null ? null : r.problems > 0 },
  { id: 'money', say: 'A refund did not work. Open the desk now', after: 10, bad: r => r.money == null ? null : r.money > 0 },
  { id: 'ai', say: 'A small AI model does not answer', after: 2, bad: r => r.ai == null ? null : !r.ai },
  { id: 'wrong', say: '3 or more wrong replies were reported today', after: 1, bad: r => r.wrong == null ? null : r.wrong >= 3 },
  { id: 'copy', say: 'The last night copy is older than 26 hours', after: 1, bad: r => r.copyAge == null ? null : r.copyAge > 26 * HOUR },
  { id: 'stream', say: 'The copy of every few minutes does not go out', after: 10, bad: r => r.copyStuck ?? null },
  { id: 'practise', say: 'Nobody has opened a copy for 40 days', after: 1, bad: r => r.practiseAge == null ? null : r.practiseAge > 40 * DAY },
]
const GOOD_AFTER = 5                                              // minutes without trouble, before an alarm ends

/** Goes one minute on. `open` holds the alarms that are running, `count` how many minutes in a row were bad or good. */
export function judge(rows, state) {
  const now = rows.at(-1), news = []
  for (const a of ALARMS) {
    const bad = a.bad(now, rows), c = state.count[a.id] ??= { bad: 0, good: 0 }
    if (bad === null || bad === undefined) continue               // cannot say: nothing changes
    if (bad) { c.bad++; c.good = 0 } else { c.good++; c.bad = 0 }
    if (!state.open[a.id] && c.bad >= a.after) { state.open[a.id] = now.at; news.push({ id: a.id, began: now.at, say: a.say }) }
    else if (state.open[a.id] && c.good >= GOOD_AFTER) { news.push({ id: a.id, began: state.open[a.id], ended: now.at, say: a.say }); delete state.open[a.id] }
  }
  return news
}

/** What the front door wrote since the last look. */
export function readVisits(text) {
  const took = []
  let visits = 0, faults = 0
  for (const line of text.split('\n')) {
    let v; try { v = JSON.parse(line) } catch { continue }
    if (typeof v.status !== 'number') continue
    visits++; if (v.status >= 500) faults++
    took.push(v.duration * 1000)
  }
  took.sort((a, b) => a - b)
  return { visits, faults, p95: took.length ? Math.round(took[Math.ceil(took.length * .95) - 1]) : null }
}

export const readLines = file => existsSync(file) ? readFileSync(file, 'utf8').split('\n').flatMap(l => { try { return l ? [JSON.parse(l)] : [] } catch { return [] } }) : []
const MOST = 20_000_000
function newPart(file, seen) {
  if (!existsSync(file)) return { text: '', seen }
  const { size, ino } = statSync(file), from = seen?.ino === ino && seen.at <= size ? seen.at : 0, length = Math.min(size - from, MOST)
  const part = Buffer.alloc(length), f = openSync(file, 'r')
  try { readSync(f, part, 0, length, from) } finally { closeSync(f) }
  const whole = part.lastIndexOf(10) + 1                           // the last line may be half written
  return { text: part.toString('utf8', 0, whole), seen: { ino, at: from + whole } }
}
const answers = async url => { try { return (await fetch(url, { signal: AbortSignal.timeout(5000) })).ok } catch { return false } }
export const QUESTION = `select json_build_object('now', (select json_object_agg(what, n) from system_now()), 'needs', (select json_object_agg(what, n) from needs_admin()),
  'stuck', (select coalesce(last_failed_time > coalesce(last_archived_time, '-infinity'), false) from pg_stat_archiver))`

/** The small models come with their own release. Without them there is nothing to look after. */
const AI = existsSync(new URL('../../worker/meaning.ts', import.meta.url))

async function main() {
  const DATA = process.env.ZERO_DATA ?? '/var/lib/thezeroapp', FILES = `${DATA}/numbers`, LOG = process.env.ZERO_LOG ?? '/var/log/caddy/visits.log', APP = process.env.ZERO_APP ?? 'http://127.0.0.1:8787'
  const at = Math.floor(Date.now() / 1000), save = (file, text) => { writeFileSync(`${file}.new`, text); renameSync(`${file}.new`, file) }
  const state = { count: {}, open: {}, ...readLines(`${FILES}/state.json`)[0] }
  const [up, worker, meaning, language, speech] = await Promise.all([answers(`${APP}/health`), answers(`${APP}/health?worker`), ...[8090, 8091, 8092].map(port => AI && answers(`http://127.0.0.1:${port}/health`))])
  let db
  try { db = JSON.parse(execFileSync('psql', ['-qXAt', '-d', 'thezeroapp', '-c', QUESTION], { encoding: 'utf8', timeout: 10_000 })) } catch (err) { console.error(`The database gave no numbers: ${String(err.stderr || err.message).split('\n')[0]}`) }
  const log = newPart(LOG, state.log), busy = cpus().reduce((t, c) => ({ all: t.all + Object.values(c.times).reduce((a, b) => a + b), idle: t.idle + c.times.idle }), { all: 0, idle: 0 })
  const before = state.busy, disk = statfsSync(DATA), copies = readLines(`${FILES}/copies.jsonl`), ageOf = kind => { const c = copies.findLast(c => c.kind === kind); return c ? at - c.at : null }
  const row = { at, up, worker, ...readVisits(log.text), cpu: before && busy.all > before.all ? Math.round(100 * (1 - (busy.idle - before.idle) / (busy.all - before.all))) : null,
    memory: Math.round(100 * (1 - freeMemory() / totalmem())), diskFree: Math.round(disk.bavail * disk.bsize / 1e8) / 10,
    messageWait: db?.now.oldest_job_seconds ?? null, newsWait: db?.now.news_waiting == null ? null : db.now.news_waiting + db.now.talks_not_sent, money: db?.needs.refunds_failed ?? null, danger: db?.needs.danger_open ?? null, problems: db?.needs.problems_open ?? null, wrong: db?.now.replies_wrong_today ?? null, ai: AI ? meaning && language && speech : null,
    orders: db?.now.orders_today ?? null, copyAge: ageOf('night') ?? (state.since ? at - state.since : null), copyStuck: db?.stuck ?? null, practiseAge: ageOf('practise') ?? (state.since ? at - state.since : null) }
  const minutes = [...readLines(`${FILES}/minutes.jsonl`).filter(r => r.at > at - 8 * DAY), row]
  // One new line each minute. The whole file is written again once an hour, without the old days.
  if (at % HOUR < MINUTE) save(`${FILES}/minutes.jsonl`, minutes.map(r => JSON.stringify(r) + '\n').join('')); else appendFileSync(`${FILES}/minutes.jsonl`, JSON.stringify(row) + '\n')
  const news = judge(minutes, state)
  for (const n of news) {
    if (n.ended) appendFileSync(`${FILES}/alarms.jsonl`, JSON.stringify(n) + '\n')
    try { execFileSync('aws', ['sns', 'publish', '--region', process.env.REGION ?? '', '--topic-arn', process.env.TOPIC ?? '', '--subject', `TheZeroApp: ${n.ended ? 'well again' : 'ALARM'} (${n.id})`, '--message', `${n.say}.${n.ended ? ` It took ${Math.round((n.ended - n.began) / 60)} minutes.` : ''}\n\nWhat to do: docs/5-running/4-alarms.md, "${n.id}"`], { stdio: 'ignore', timeout: 20_000 }) }
    catch { console.error(`The email about ${n.id} could not be sent`) }
  }
  if (at % (10 * MINUTE) < MINUTE && process.env.BUCKET) try { execFileSync('aws', ['s3', 'cp', '--only-show-errors', '--region', process.env.REGION, `s3://${process.env.BUCKET}/numbers/pipeline.json`, `${FILES}/pipeline.json`], { stdio: 'ignore', timeout: 20_000 }) } catch { /* not there before the first test run */ }
  save(`${FILES}/state.json`, JSON.stringify({ ...state, since: state.since ?? at, log: log.seen, busy }) + '\n')
  save(`${DATA}/page/index.html`, page({ now: at, minutes, open: state.open, alarms: readLines(`${FILES}/alarms.jsonl`), releases: readLines(`${FILES}/releases.jsonl`), copies, pipeline: readLines(`${FILES}/pipeline.json`)[0], names: Object.fromEntries(ALARMS.map(a => [a.id, a.say])) }))
}
/** Linux keeps files in free memory and gives it back when needed. That part counts as free. */
function freeMemory() { try { return Number(/MemAvailable:\s+(\d+)/.exec(readFileSync('/proc/meminfo', 'utf8'))[1]) * 1024 } catch { return freemem() } }

if (import.meta.main) await main()

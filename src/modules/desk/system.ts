// Is everything running? Asked at this moment from our own server, and never a word about a person.
import { readFile, statfs } from 'node:fs/promises'
import { answersNow } from '../../connections/small-models.ts'
import { many, pool } from '../../core/db.ts'
import { settings } from '../../core/settings.ts'

type Copy = { at: number; kind: string; seconds: number; shops?: number; orders?: number }
/** The last copy of each kind. Nothing when no program has written one down on this computer. */
async function copies(): Promise<Copy[]> {
  const text = await readFile(settings.copiesFile, 'utf8').catch(() => ''), last = new Map<string, Copy>()
  for (const line of text.split('\n')) try { const c = JSON.parse(line) as Copy; last.set(c.kind, c) } catch { /* an empty or half written line */ }
  return ['night', 'files', 'practise'].flatMap(kind => last.get(kind) ?? [])
}
const disk = () => statfs(settings.photoFolder).then(d => ({ freeBytes: d.bavail * d.bsize, wholeBytes: d.blocks * d.bsize }), () => null)

export async function system() {
  const [now, beats, switches, problems, meaning, language, copied, room] = await Promise.all([
    many<{ what: string; n: number }>(pool, 'select * from system_now()'), many(pool, `select part, at, at > now() - interval '3 minutes' "runs" from beats order by part`),
    many(pool, `select s.name, s.is_on "on", s.at, u.name "by" from switches s left join users u on u.id = s.by order by s.name`),
    many(pool, `select event, source, count(*) "times", max(at) "last", max(id) "until", (array_agg(detail order by id desc))[1] "detail" from problems where seen_at is null group by event, source order by max(at) desc limit 50`),
    answersNow('meaning'), answersNow('language'), copies(), disk(),
  ])
  return { now: Object.fromEntries(now.map(r => [r.what, r.n])), beats, switches, problems, models: { meaning, language }, copies: copied, disk: room }
}

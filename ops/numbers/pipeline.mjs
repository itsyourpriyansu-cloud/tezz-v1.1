// From GitHub's list of runs to a few numbers about the pipeline. node ops/numbers/pipeline.mjs runs.json pipeline.json
import { readFileSync, writeFileSync } from 'node:fs'

const middle = list => list.length ? list.toSorted((a, b) => a - b)[Math.floor((list.length - 1) / 2)] : null
export function count(runs, now = new Date()) {
  const of = name => {
    const done = runs.filter(r => r.name === name && ['success', 'failure', 'timed_out'].includes(r.conclusion)), green = done.filter(r => r.conclusion === 'success')
    const last = done.toSorted((a, b) => a.updatedAt < b.updatedAt ? -1 : 1).at(-1)
    return { runs: done.length, green: green.length, minutes: middle(green.map(r => Math.round((new Date(r.updatedAt) - new Date(r.startedAt)) / 6000) / 10)), last: last ? { ok: last.conclusion === 'success', at: Math.floor(new Date(last.updatedAt) / 1000) } : null }
  }
  return { at: Math.floor(now / 1000), tests: of('Tests'), releases: of('Release') }
}

if (import.meta.main) {
  const [from, to] = process.argv.slice(2), n = count(JSON.parse(readFileSync(from, 'utf8')))
  writeFileSync(to, JSON.stringify(n))
  console.log(`| Last 30 days | Runs | Green | Usual time |\n|---|---:|---:|---:|\n${[['Tests', n.tests], ['Releases', n.releases]].map(([name, x]) => `| ${name} | ${x.runs} | ${x.runs ? `${Math.round(100 * x.green / x.runs)}%` : 'none yet'} | ${x.minutes == null ? 'none yet' : `${x.minutes} min`} |`).join('\n')}`)
}

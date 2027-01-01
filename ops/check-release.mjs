// Stops a version that must never reach real people. Two looks:
//   node ops/check-release.mjs project            keys in the files, broken links in the documents
//   node ops/check-release.mjs package <folder>   demo parts, tests or private files in what goes to the server
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs'
import { dirname, join, normalize, relative, sep } from 'node:path'

const walk = folder => readdirSync(folder, { withFileTypes: true }).flatMap(f => ['node_modules', '.git', '.local'].includes(f.name) ? [] : f.isDirectory() ? walk(join(folder, f.name)) : [join(folder, f.name)])
const short = (root, file) => relative(root, file).split(sep).join('/')
const TEXT = /\.(m?[jt]s|json|ya?ml|sh|sql|md|html|css|txt|service|timer|conf)$|(^|\/)[^./]+$/

const KEYS = [[/AKIA[0-9A-Z]{16}/, 'an AWS key'], [/-----BEGIN [A-Z ]*PRIVATE KEY-----/, 'a private key'], [/\bEAA[A-Za-z0-9]{60,}/, 'a Meta key'], [/\bcfsk_ma_(prod|test)_\w+/, 'a Cashfree key'], [/\bgh[pousr]_[A-Za-z0-9]{36,}/, 'a GitHub key']]
export function findKeys(root) {
  return walk(root).filter(f => TEXT.test(short(root, f)) && statSync(f).size < 2_000_000).flatMap(f => { const text = readFileSync(f, 'utf8'); return KEYS.filter(([r]) => r.test(text)).map(([, what]) => `${short(root, f)}: looks like ${what}`) })
}

export const anchor = heading => heading.toLowerCase().replace(/\[([^\]]*)\]\([^)]*\)/g, '$1').replace(/[^\p{L}\p{N}\p{M}\s_-]/gu, '').trim().replace(/\s/g, '-')
export function brokenLinks(root) {
  const heads = new Map(), plain = text => text.replace(/^\s*```[\s\S]*?^\s*```/gm, '')
  const anchors = file => {
    if (!heads.has(file)) { const seen = new Map(); heads.set(file, new Set([...plain(readFileSync(file, 'utf8')).matchAll(/^#{1,6}\s+(.+)$/gm)].map(([, h]) => { const a = anchor(h), n = seen.get(a) ?? 0; seen.set(a, n + 1); return n ? `${a}-${n}` : a }))) }
    return heads.get(file)
  }
  return walk(root).filter(f => f.endsWith('.md')).flatMap(f => [...plain(readFileSync(f, 'utf8')).replace(/`[^`\n]*`/g, '').matchAll(/\]\(([^)\s]+)\)/g)].map(m => m[1]).filter(t => !/^[a-z]+:/.test(t)).flatMap(t => {
    const [path, hash] = t.split('#'), target = path ? normalize(join(dirname(f), decodeURIComponent(path))) : f
    if (!existsSync(target)) return [`${short(root, f)}: no file ${t}`]
    return hash && target.endsWith('.md') && !anchors(target).has(hash) ? [`${short(root, f)}: no heading ${t}`] : []
  }))
}

const NOT_HERE = /(^|\/)(demo[^/]*|test|tests|\.env[^/]*|\.local|training|videos|docs)(\/|$)/
const PRETEND = [[/process\.env\.DEMO\b/, 'the demo switch'], [/\bdemo_(bank|meta)\b/, 'the pretend bank or pretend Meta'], [/\bPRETEND_|\bpretend(Pay|Meta)\b/, 'a pretend part'], [/['"`]\/demo\b/, 'a demo page']]
export function findDemo(root) {
  return walk(root).flatMap(f => {
    const name = short(root, f)
    if (NOT_HERE.test(name)) return [`${name}: does not belong in the package`]
    if (name.startsWith('ops/') || name.startsWith('db/changes/') || !/\.(m?[jt]s|sql|html|sh)$/.test(name)) return []
    const text = readFileSync(f, 'utf8'); return PRETEND.filter(([r]) => r.test(text)).map(([, what]) => `${name}: has ${what}`)
  })
}

if (import.meta.main) {
  const [look, folder = '.'] = process.argv.slice(2)
  if (!['project', 'package'].includes(look)) { console.error('Say "project" or "package <folder>"'); process.exit(2) }
  const found = look === 'project' ? [...findKeys(folder), ...brokenLinks(folder)] : [...findDemo(folder), ...findKeys(folder)]
  if (found.length) { console.error(`STOP. ${found.length} found:\n${found.map(f => `  ${f}`).join('\n')}`); process.exitCode = 1 } else console.log(`The ${look} is clean.`)
}

// The rules of this code, checked by a program, so nobody has to remember them. The reasons are in docs/2-system/architecture.md.
import assert from 'node:assert/strict'
import { readdirSync, readFileSync } from 'node:fs'
import { test } from 'node:test'
import { dirname, posix } from 'node:path'

const list = (folder: string, ending: RegExp) => readdirSync(folder, { recursive: true, withFileTypes: true }).filter(e => e.isFile() && ending.test(e.name)).map(e => `${e.parentPath}/${e.name}`.replaceAll('\\', '/'))
const read = (f: string) => readFileSync(f, 'utf8')
const app = new Map([...list('src', /\.ts$/), ...list('worker', /\.ts$/), 'server.ts'].map(f => [f, read(f)]))
const web = new Map(list('web', /\.(js|css|html)$/).map(f => [f, read(f)])), sql = new Map(list('db/changes', /\.sql$/).map(f => [f, read(f)]))
const importsOf = (f: string, text: string) => [...text.matchAll(/^(import type|import|export)\b[^'"]*?from\s+['"]([^'"]+)['"]/gm)].map(m => ({ types: m[1] === 'import type', to: m[2]!.startsWith('.') ? posix.join(dirname(f), m[2]!) : m[2]! }))
/** All faults at once, so one run is enough to repair them. */
const none = (faults: string[], rule: string) => assert.deepEqual(faults, [], `${rule}:\n  ${faults.join('\n  ')}`)
const each = (files: Map<string, string>, find: (file: string, text: string) => string[]) => [...files].flatMap(([f, t]) => find(f, t))

test('layers: core, then rules, then modules, then the front door. Never the other way', () => {
  const level = (f: string) => f.startsWith('src/core/') ? 0 : f.startsWith('src/rules/') ? 1 : f.startsWith('src/connections/') ? 1 : f.startsWith('src/modules/') ? 2 : 3
  none(each(app, (f, text) => importsOf(f, text).filter(i => i.to.startsWith('src/')).flatMap(i => {
    // The shape of an address is known to every module. The machine behind it is not.
    if (i.to === 'src/http/route.ts') return level(f) < 2 ? [`${f} imports ${i.to}`] : []
    const own = f.split('/')[2], theirs = i.to.split('/')[2]
    if (level(i.to) > level(f)) return [`${f} imports ${i.to}`]
    return level(f) >= 2 && level(i.to) === 2 && own !== theirs && !i.to.endsWith('/index.ts') ? [`${f} reaches into ${i.to}. Use its index.ts`] : []
  })), 'Wrong direction')
  none(each(new Map([...app].filter(([f]) => f.startsWith('src/rules/'))), (f, text) => /node:|core\/(db|settings|log)/.test(text) ? [f] : []), 'Rules only think. They read no database, no file and no setting')
})

test('no two files wait for each other, except inside one module', () => {
  const faults: string[] = []
  const graph = new Map([...app].map(([f, t]) => [f, importsOf(f, t).filter(i => !i.types && i.to.startsWith('src/')).map(i => i.to)])), folder = (f: string) => dirname(f)
  const walk = (at: string, path: string[]) => {
    if (path.includes(at)) { const round = path.slice(path.indexOf(at)); if (new Set(round.map(folder)).size > 1) faults.push([...round, at].join(' > ')); return }
    if (seen.has(at)) return
    for (const next of graph.get(at) ?? []) walk(next, [...path, at])
    seen.add(at)
  }
  const seen = new Set<string>()
  for (const f of graph.keys()) walk(f, [])
  none(faults, 'A circle of modules')
})

test('only one place reads the settings, writes to the console, or talks to the outside', () => {
  none(each(app, (f, t) => f !== 'src/core/settings.ts' && /process\.env/.test(t) ? [f] : []), 'Settings are read in src/core/settings.ts')
  none(each(app, (f, t) => f !== 'src/core/log.ts' && /console\./.test(t) ? [f] : []), 'Lines are written by src/core/log.ts')
  none(each(app, (f, t) => !f.startsWith('src/connections/') && /\bfetch\(/.test(t) ? [f] : []), 'Other companies are called in src/connections')
})

test('nothing pretended can reach the real site', () => {
  none(each(new Map([...app, ...web, ...sql]), (f, t) => /\b(demo|pretend|mock|lorem)/i.test(t) ? [f] : []), 'Words of a try-out')
  none(each(app, (f, t) => /from '[^']*test\//.test(t) ? [f] : []), 'The app never loads a test')
})

test('kinds of shops are named in one file only', () => {
  none(each(app, (f, t) => f !== 'src/rules/kinds.ts' && /['"`](bakery|gifts|cake)['"`]/.test(t) ? [f] : []), 'Ask kindOfShop() what a shop can do, not what it is called')
  none(each(web, (f, t) => /['"`](bakery|gifts)['"`]/.test(t) ? [f] : []), 'The server says what a shop can do')
})

test('every "no" has words, and every word is used', () => {
  const block = /export const ERRORS = \{([\s\S]*?)\n\} as const/.exec(app.get('src/core/errors.ts')!)![1]!, known = new Set([...block.matchAll(/^ {2}([A-Z_]+):/gm)].map(m => m[1]!))
  const inCode = new Set(each(app, (_, t) => [...t.matchAll(/AppError\('([A-Z_]+)'/g)].map(m => m[1]!))), everywhere = [...app.values()].join('\n').replace(block, '')
  const inSql = new Set(each(sql, (_, t) => [...t.matchAll(/raise exception '([A-Z_]+)/g)].map(m => m[1]!)))
  none([...inCode, ...inSql].filter(c => !known.has(c)), 'Missing in src/core/errors.ts')
  none([...known].filter(c => !inCode.has(c) && !inSql.has(c) && !new RegExp(`'${c}'`).test(everywhere)), 'Nobody says this')
})

test('files stay small enough to read, and lines too', () => {
  const size = (most: number, width: number) => (f: string, t: string) => {
    const lines = t.split('\n'), long = lines.findIndex(l => l.length > width && !/^\s*(select|from|where|join|left join|order by|coalesce|\(select|and|--|insert|update)/i.test(l.trim()) && !/`|url\("data:/.test(l))
    return [...lines.length > most ? [`${f} has ${lines.length} lines, at most ${most}`] : [], ...long >= 0 ? [`${f}:${long + 1} has ${lines[long]!.length} letters, at most ${width}`] : []]
  }
  none([...each(app, size(200, 200)), ...each(new Map([...web].filter(([f]) => !f.endsWith('.css'))), size(320, 200)), ...each(sql, size(300, 320))], 'Too long')
  none(each(app, (f, t) => /^\/\/|^\/\*\*/.test(t) ? [] : [f]), 'A file begins with one line that says what it is for')
})

test('a page never writes true or false into an attribute by itself: it would come out empty', () => {
  for (const f of list('web', /\.js$/)) assert.doesNotMatch(readFileSync(f, 'utf8'), /="\$\{(?!String\()[^}?`]*(===|!==| > | < |>=|<=)[^}?&`]*\}"/, f)
})
test('a button with a tap of its own says type="button", or Enter in a field would press it', () => {
  for (const f of list('web', /\.js$/)) for (const [b] of readFileSync(f, 'utf8').matchAll(/<button (?=[^<]*?data-do=)[^<]*?(?=>|\$\{html)/g)) assert.match(b, /type="button"/, f)
})
test('words on the screens are plain', () => {
  none(each(new Map([...app, ...web]), (f, t) => t.split('\n').flatMap((l, i) => /[\u2013\u2014]/.test(l) ? [`${f}:${i + 1}`] : [])), 'No long dashes')
})

test('the database: money is a whole number, and functions with more rights say where they look', () => {
  none(each(sql, (f, t) => [...t.matchAll(/(\w*paise\w*)\s+(numeric|real|float\w*|double)/gi)].map(m => `${f}: ${m[1]}`)), 'Paise are whole')
  none(each(sql, (f, t) => [...t.matchAll(/security definer(?! set search_path = public, pg_temp)/g)].map(() => f)), 'Security definer needs a search_path')
  none(each(app, (f, t) => [...t.matchAll(/query\([^)]*\+ ?(b|c|body|params|query)\b/g)].map(m => `${f}: ${m[0]}`)), 'Values go in as $1, never glued into the text')
})

import assert from 'node:assert/strict'
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { readFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { test } from 'node:test'
import { changeDatabase, missing, readChanges } from '../change-database.mjs'
import { anchor, brokenLinks, findDemo, findKeys } from '../check-release.mjs'
import { toFile } from '../server/settings.mjs'

const folder = (t, files) => { const dir = mkdtempSync(join(tmpdir(), 'zero-')); t.after(() => rmSync(dir, { recursive: true })); for (const [name, text] of Object.entries(files)) { mkdirSync(dirname(join(dir, name)), { recursive: true }); writeFileSync(join(dir, name), text) } return dir }

test('changes: numbers without a gap, right names, no own begin', t => {
  assert.deepEqual(readChanges(folder(t, { '0001-start.sql': 'select 1', '0002-hour.sql': 'select 2', 'README.md': '' })).map(c => c.number), ['0001', '0002'])
  assert.throws(() => readChanges(folder(t, { '0001-a.sql': '', '0003-b.sql': '' })), /0002 was expected/)
  assert.throws(() => readChanges(folder(t, { 'start.sql': '' })), /call it like/)
  assert.throws(() => readChanges(folder(t, { '0001-a.sql': 'begin;\nselect 1;\ncommit;' })), /leave out begin/)
  assert.equal(readChanges(folder(t, { '0001-a.sql': 'create function f() returns int language plpgsql as $$\nbegin\n  return 1;\nend $$;' })).length, 1)
})
test('changes: line ends of Windows give the same fingerprint', t => {
  assert.equal(readChanges(folder(t, { '0001-a.sql': 'a\r\nb' }))[0].print, readChanges(folder(t, { '0001-a.sql': 'a\nb' }))[0].print)
})
test('changes: the past may not be edited or lost', () => {
  const c = [{ number: '0001', file: 'a', print: 'x' }, { number: '0002', file: 'b', print: 'y' }]
  assert.deepEqual(missing(c, [{ number: '0001', print: 'x' }]).map(m => m.file), ['b'])
  assert.throws(() => missing(c, [{ number: '0001', print: 'other' }]), /edited after it ran/)
  assert.throws(() => missing(c.slice(0, 1), [{ number: '0001', print: 'x' }, { number: '0002', print: 'y' }]), /file is gone/)
})
test('changes: a failing file is rolled back, and the lock is given back', async t => {
  const said = [], db = { query: async q => { said.push(q.split('\n')[0]); if (q.includes('bad')) throw new Error('no such table'); return { rows: [{ t: null }] } } }
  await assert.rejects(changeDatabase(db, folder(t, { '0001-a.sql': 'select good', '0002-b.sql': 'select bad' })), /0002-b\.sql did not run, nothing of it was kept: no such table/)
  assert.equal(said.filter(q => q === 'commit').length, 1); assert.equal(said.filter(q => q === 'rollback').length, 1); assert.match(said.at(-1), /unlock/)
})

test('check: finds keys', t => {
  assert.deepEqual(findKeys(folder(t, { 'a.ts': `const k = '${'AKIA' + 'ABCDEFGHIJKLMNOP'}'`, 'b.md': 'nothing' })), ['a.ts: looks like an AWS key'])
})
test('check: finds broken links and headings, and leaves code alone', t => {
  const dir = folder(t, { 'a.md': '# One two\n[ok](b.md#3-what-if) [no](c.md) [bad](b.md#nine) `[x](nowhere.md)`\n```\n[y](z.md)\n```\n[web](https://x.y)', 'b.md': '## 3. What if?\n' })
  assert.deepEqual(brokenLinks(dir), ['a.md: no file c.md', 'a.md: no heading b.md#nine'])
  assert.equal(anchor('4.5 Ready, and handed over'), '45-ready-and-handed-over')
})
test('check: a package with demo parts is stopped', t => {
  assert.deepEqual(findDemo(folder(t, { 'server.ts': 'ok', 'src/a.ts': 'ok', 'db/changes/0001-start.sql': 'ok' })), [])
  const bad = findDemo(folder(t, { 'demo.ts': '', 'src/bank.ts': "insert into demo_bank", 'test/a.ts': '', '.env': '' }))
  assert.equal(bad.length, 4)
})

test('settings: only known ones, and never a value in the message', () => {
  const key = `1:${'k'.repeat(32)}`, names = ['KEY_LINKS', 'KEY_CODES', 'KEY_LOCKS'], list = (...more) => [...names.map(n => ({ Name: `/thezeroapp/production/${n}`, Value: key })), ...more]
  assert.equal(toFile(list(), 'shop.test'), `${names.map(n => `${n}='${key}'\n`).join('')}SITE_URL='https://shop.test'\nSELLER_URL='https://seller.shop.test'\nDESK_URL='https://desk.shop.test'\n`)
  for (const [name, value, why] of [['DEMO', '1', /DEMO: not known/], ['NODE_ENV', 'x', /not known/], ['META_WHATSAPP_TOKEN', "abc'; rm -rf / #aaaaaa", /quote/], ['META_WHATSAPP_TOKEN', 'tiny1', /too short/]])
    assert.throws(() => toFile(list({ Name: `/p/${name}`, Value: value }), 'x'), err => why.test(err.message) && !err.message.includes(value === '1' ? '"1"' : value === 'x' ? '"x"' : value))
  assert.throws(() => toFile([], 'x'), /KEY_LINKS: missing/)
})

test('every setting of the app is known to the release, or made by the server itself', async () => {
  const code = await readFile(new URL('../../src/core/settings.ts', import.meta.url), 'utf8'), made = ['NODE_ENV', 'PORT', 'DATABASE_URL', 'BEHIND_PROXY', 'PHOTO_FOLDER', 'SITE_URL', 'SELLER_URL', 'DESK_URL', 'COPIES_FILE', 'LIMIT_TIMES', 'TIMER_MS',
    'LLAMA_SERVER', 'MEANING_FILE', 'LANGUAGE_FILE', 'WHISPER_SERVER', 'SPEECH_FILE']
  const keys = ['KEY_LINKS', 'KEY_CODES', 'KEY_LOCKS'], names = [...new Set([...code.matchAll(/env\.([A-Z_]+)|(?:text|number|address|keys)\('([A-Z_]+)'/g)].map(m => m[1] ?? m[2]))].filter(n => !made.includes(n))
  assert.ok(names.length > 10)
  toFile([...new Set([...keys, ...names])].map(n => ({ Name: `/p/${n}`, Value: 'x'.repeat(40) })), 'shop.test')
})

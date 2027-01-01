// Runs every test. `npm test`, or `npm test -- orders` for one file.
import { spawnSync } from 'node:child_process'
import { readdirSync } from 'node:fs'
import { startDatabase } from './database.ts'

const only = process.argv[2]
startDatabase()
const files = [...readdirSync('test').filter(f => f.endsWith('.test.ts')).map(f => `test/${f}`), ...readdirSync('ops/test').filter(f => f.endsWith('.test.mjs')).map(f => `ops/test/${f}`)].filter(f => !only || f.includes(only))
if (!files.length) throw new Error(`No test is called ${only}`)
// Two files at once: each has its own database, and a small computer stays usable.
const { status } = spawnSync(process.execPath, ['--test', '--test-concurrency=2', ...files], { stdio: 'inherit', env: { ...process.env, NODE_ENV: 'test', TZ: 'UTC' } })
process.exit(status ?? 1)

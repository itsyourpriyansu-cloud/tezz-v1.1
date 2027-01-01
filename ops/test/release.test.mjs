// Plays a whole release on this computer: real scripts and folders, pretend AWS, systemd and database.
import assert from 'node:assert/strict'
import { execFile, execFileSync } from 'node:child_process'
import { chmodSync, cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { describe, test } from 'node:test'

const BASH = process.platform === 'win32' ? 'C:/Program Files/Git/bin/bash.exe' : 'bash', slash = p => p.replaceAll('\\', '/')
const OPTIONS = { encoding: 'utf8', timeout: 60_000 }
const run = (args, env) => new Promise(done => execFile(BASH, args, { ...OPTIONS, env }, (err, stdout, stderr) => done({ status: err ? err.code ?? err.signal : 0, stdout, stderr })))

function server(t) {
  const dir = mkdtempSync(join(tmpdir(), 'zero-')), at = (...p) => join(dir, ...p)
  t.after(() => rmSync(dir, { recursive: true, force: true, maxRetries: 3 }))
  for (const d of ['bin', 'base/releases', 'conf', 'numbers']) mkdirSync(at(d), { recursive: true })
  writeFileSync(at('conf/server.env'), 'REGION=ap-south-1\nBUCKET=b\nTOPIC=t\nDOMAIN=shop.test\n')
  const put = (name, text) => { writeFileSync(at('bin', name), `#!/bin/bash\n${text}\n`); chmodSync(at('bin', name), 0o755) }
  put('aws', `if [ "$1" = ssm ]; then echo '{"Parameters":[${['LINKS', 'CODES', 'LOCKS'].map(k => `{"Name":"/p/KEY_${k}","Value":"1:${'k'.repeat(32)}"}`).join()}]}'; else echo "mail: $6" >> "$ZERO_DIR/said"; fi`)
  put('systemctl', 'echo "systemctl $*" >> "$ZERO_DIR/said"'); put('flock', 'true')
  put('df', 'echo Avail; echo "${ZERO_FREE:-9000000}"')
  put('psql', 'true')
  // The change program itself is tested alone. Here it only says what the case needs.
  put('runuser', 'shift 3; case "$*" in *--look*) [ -z "$ZERO_LOOKBAD" ] || exit 1; echo "${ZERO_TODO:-Nothing to change}";; *change-database*) [ -z "$ZERO_CHANGEBAD" ];; *) true;; esac')
  // Which version runs decides if the site is well.
  put('curl', 'v=$(basename "$(readlink -f "$ZERO_BASE/current")"); case " $ZERO_SICK " in *" $v "*) exit 22;; esac')
  writeFileSync(at('base/copies.sh'), '#!/bin/bash\necho "copy $1" >> "$ZERO_DIR/said"\n[ -z "$ZERO_COPYBAD" ]\n'); chmodSync(at('base/copies.sh'), 0o755)
  const pack = (version, kind = 'planned') => { const p = at('pack'); rmSync(p, { recursive: true, force: true }); mkdirSync(join(p, 'ops'), { recursive: true }); cpSync(join(import.meta.dirname, '../server'), join(p, 'ops/server'), { recursive: true }); writeFileSync(join(p, 'release.json'), JSON.stringify({ version, kind, commit: 'abcdef1', committedAt: 1 })); return p }
  const go = (what, env = {}) => run(['-c', 'export PATH="$(cd "$ZERO_DIR/bin" && pwd):$PATH"; exec bash "$0" "$1"', slash(existsSync(at('pack')) ? at('pack/ops/server/release.sh') : ''), what], { ...process.env, MSYS: 'winsymlinks:sys', ZERO_DIR: slash(dir), ZERO_BASE: slash(at('base')), ZERO_CONF: slash(at('conf')), ZERO_NUMBERS: slash(at('numbers')), ZERO_WAIT: '2', ZERO_LOOK: '2', ZERO_PAUSE: '0.3', ...env })
  const live = () => execFileSync(BASH, ['-c', 'basename "$(readlink -f "$0")"', slash(at('base/current'))], OPTIONS).trim()
  const last = () => JSON.parse(readFileSync(at('numbers/releases.jsonl'), 'utf8').trim().split('\n').at(-1))
  return { at, pack, go, live, last, said: () => existsSync(at('said')) ? readFileSync(at('said'), 'utf8') : '' }
}

// Side by side: each case has its own folder, and most of the time is waiting.
describe('a release', { concurrency: true }, () => {
  test('first release, second release, and going back by hand', async t => {
    const s = server(t)
    s.pack('v1.0.0'); let r = await s.go('go'); assert.equal(r.status, 0, r.stderr + r.stdout); assert.equal(s.live(), 'v1.0.0')
    assert.match(readFileSync(s.at('conf/app.env'), 'utf8'), /SELLER_URL='https:\/\/seller\.shop\.test'/)
    s.pack('v1.1.0'); r = await s.go('go', { ZERO_TODO: 'Would run: 0002-x.sql' }); assert.equal(r.status, 0, r.stderr); assert.equal(s.live(), 'v1.1.0'); assert.match(s.said(), /copy before/)
    r = await s.go('back'); assert.equal(r.status, 0, r.stderr); assert.equal(s.live(), 'v1.0.0'); assert.equal(s.last().kind, 'repair')
  })
  test('a sick version is taken back by itself', async t => {
    const s = server(t); s.pack('v1.0.0'); await s.go('go'); s.pack('v1.1.0')
    const r = await s.go('go', { ZERO_SICK: 'v1.1.0' })
    assert.equal(r.status, 1); assert.equal(s.live(), 'v1.0.0'); assert.equal(s.last().result, 'back'); assert.ok(s.last().brokenSeconds >= 1); assert.match(s.said(), /mail: TheZeroApp v1\.1\.0: back/)
  })
  test('a failed database change, a missing copy, a full disk: nothing is switched', async t => {
    const s = server(t); s.pack('v1.0.0'); await s.go('go')
    for (const [env, why] of [[{ ZERO_TODO: 'Would run: x', ZERO_CHANGEBAD: '1' }, /database change/], [{ ZERO_TODO: 'Would run: x', ZERO_COPYBAD: '1' }, /safety copy/], [{ ZERO_FREE: '1000' }, /3 GB/], [{ ZERO_LOOKBAD: '1' }, /list of database changes/]]) {
      s.pack('v1.1.0'); const r = await s.go('go', env)
      assert.equal(r.status, 1); assert.equal(s.live(), 'v1.0.0'); assert.equal(s.last().result, 'stopped'); assert.match(s.last().why, why); assert.ok(!existsSync(s.at('base/releases/v1.1.0')))
    }
  })
  test('the same number twice, and a first version that is sick', async t => {
    const s = server(t); s.pack('v1.0.0'); const r = await s.go('go', { ZERO_SICK: 'v1.0.0' })
    assert.equal(r.status, 1); assert.equal(s.last().result, 'stopped'); assert.match(s.said(), /systemctl stop/)
    assert.equal((await s.go('go')).status, 1); assert.match(s.last().why, /new number/)
    assert.equal((await s.go('back')).status, 1)
  })
})

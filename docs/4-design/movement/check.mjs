// Run: node check.mjs   Compares spring() with the same spring worked out step by step.
import assert from 'node:assert/strict'
import { spring, SPRINGS } from './movement.js'
for (const [name, [k, c, m]] of Object.entries(SPRINGS)) for (const v of [0, 8, -4]) {
  const s = spring(k, c, m, v), h = 1e-5
  let x = 0, u = v, worst = 0, top = 0
  for (let i = 1; i <= s.ms / 1000 / h; i++) { u += (-k * (x - 1) - c * u) / m * h; x += u * h; top = Math.max(top, x); if (i % 100 === 0) worst = Math.max(worst, Math.abs(x - s.at(i * h))) }
  assert(worst < .002, `${name}: ${worst} away from the step by step answer`)
  assert(Math.abs(s.at(s.ms / 1000) - 1) < .006, `${name} has not settled`)
  assert(Math.abs(top - s.top) < .01, `${name}: top ${top} or ${s.top}`)
  if (!v) console.log(`${name.padEnd(7)} ${s.ms} ms, goes ${((s.top - 1) * 100).toFixed(1)}% too far, ${s.easing.length} letters`)
}
console.log('ok')

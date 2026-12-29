import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  aggregate,
  chartTriangle,
  surfaces,
  measure,
  spread,
  distances,
} from '../tools/diagnostics/way.mjs'
const data = JSON.parse(readFileSync('tests/fixtures/englandrpg.json', 'utf8'))
const { points: p, uv, faces: f } = data
function close(a, b) {
  assert.equal(a.length, b.length)
  for (let i = 0; i < a.length; i++)
    assert(Math.abs(a[i] - b[i]) < 1e-8, 'mismatch ' + a[i] + ' vs ' + b[i])
}
test('connected UV islands, physical repeat periods and spans agree with EnglandRPG', () => {
  const parts = surfaces(p.flat(), uv.flat(), f.flat())
  assert.equal(parts.length, 2)
  for (const [i, a] of parts.entries()) close([a.area, a.period, a.span], data.components[i])
  assert.equal(aggregate(parts).review, true)
  assert.equal(aggregate(parts.slice(1)).review, false)
})
test('per-face anisotropy, reach and area agree with charts.py', () => {
  for (const [i, face] of f.entries()) {
    const t = chartTriangle(...face.map((j) => p[j]), ...face.map((j) => uv[j]))
    close([t.ratio, t.reach, t.area], data.stretch[i])
  }
  const zero = chartTriangle(p[0], p[1], p[2], uv[0], uv[0], uv[0])
  assert(zero.collapsed)
})
test('face inclines and shared-edge folds agree with heat.py after axis rotation', () => {
  const steep = [],
    fold = []
  const report = measure(
    p.flat(),
    f.flat(),
    (x, z, v) => steep.push(v),
    (x, z, v) => fold.push(v),
  )
  close(steep, data.steep)
  close(
    fold.sort((a, b) => a - b),
    data.fold.slice().sort((a, b) => a - b),
  )
  assert.deepEqual(report, { triangles: 4, pairs: 2, boundary: 8, degenerate: 0 })
})
test('triangle footprints and all 1,024 Euclidean distances agree with bare.py and SciPy', () => {
  const mask = new Uint8Array(32 * 32)
  for (const t of f)
    spread(...t.map((i) => [p[i][0], p[i][2]]), 0.4, (x, z) => {
      mask[Math.floor((x + 0.037) * 2) + 32 * Math.floor((z + 0.037) * 2)] = 1
    })
  assert.deepEqual(
    [...mask.keys()].filter((i) => mask[i]),
    data.mask,
  )
  close(distances(mask, 32), data.distances)
})

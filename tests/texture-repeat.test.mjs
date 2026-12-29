import { test } from 'node:test'
import assert from 'node:assert/strict'
import { chartMap, raster, albedoSampler, repeatCell, shiftAt } from '../tools/lib/texture-repeat.mjs'
const grid = raster({ x0: -2, z0: 11, x1: 6, z1: 15, cell: 0.5 })
function sheet() {
  const position = [],
    index = [],
    uv = [],
    weights = []
  const uvAt = (x, z) => [x, z]
  for (let j = 0; j <= 8; j++)
    for (let i = 0; i <= 16; i++) {
      const x = -2 + i / 2,
        z = 11 + j / 2,
        k = i + 17 * j
      position.push(x, 0, z)
      uv.push(...uvAt(x, z))
      weights.push(1)
      if (i && j) index.push(k - 18, k - 1, k - 17, k - 17, k - 1, k)
    }
  return { ...chartMap(grid, { name: 'checker', position, index, uv, weights, threshold: 0.25 }), uvAt }
}
test('known 8 × 4 m chart produces the correct physical period at a nonzero origin', () => {
  const a = sheet()
  assert.equal(a.summary.period, 1)
  assert.equal(a.summary.area, 32)
  assert.equal(a.summary.span, 8)
  assert.equal(a.summary.review, true)
  assert.deepEqual(grid.point(grid.index(-1.75, 11.25)), [-1.75, 11.25])
  assert.equal(grid.index(6, 11), -1)
  assert.equal(grid.index(0, 10.99), -1)
})
test('texture repeats are detected on a synthetic surface and disappear with independent samples', () => {
  const layer = sheet()
  const field = (repeated, flat = false) => {
    const image = new Uint8ClampedArray(256 * 128 * 4)
    for (let y = 0; y < 128; y++)
      for (let x = 0; x < 256; x++) {
        const i = x + 256 * y,
          k = repeated ? (x % 32) + 32 * (y % 32) : i
        const tone = flat ? 127 : Math.round(127 + 96 * Math.sin(k ** 2 * 0.69243))
        image.set([tone, tone, tone, 255], i * 4)
      }
    return albedoSampler(grid, image, 256, 128)
  }
  const every = (selector) =>
    Array.from({ length: grid.length }, (_, i) => repeatCell(grid, selector, layer, i))
  assert(every(field(true)).every((v) => v && v.value > 0.65))
  assert(every(field(false)).every((v) => !v || v.value < 0.52))
  assert(every(field(true, true)).every((v) => v === null))
})
test('warp solver tracks one physical texture period and rejects a singular chart', () => {
  const f = (x, z) => [x * 0.5 + 0.14 * Math.sin(z + x), -z + 0.06 * Math.sin(x)]
  const [a, b] = shiftAt(f, 1, -2, 0, 1),
    uv = f(1 + a, -2 + b),
    ref = f(1, -2)
  assert(Math.abs(uv[0] - ref[0] - 1) < 1e-5 && Math.abs(uv[1] - ref[1]) < 1e-5)
  assert.equal(
    shiftAt(() => [0, 0], 0, 0, 1, 1),
    null,
  )
})

// A surface audit independent of TreeGen, Three.js and the example forest.
// Supply indexed triangles with chart vertices split at seams. Coordinates
// are metres (X east, Y up, Z south). UVs are in final texture cycles.
import { surfaces, aggregate, criteria } from '../diagnostics/way.mjs'
export function raster({ x0, z0, x1, z1, cell }) {
  const cols = Math.round((x1 - x0) / cell),
    rows = Math.round((z1 - z0) / cell)
  if (
    !(cols > 0 && rows > 0 && cell > 0) ||
    Math.abs(cols * cell - x1 + x0) > 1e-6 ||
    Math.abs(rows * cell - z1 + z0) > 1e-6
  )
    throw Error('Set a positive cell size dividing both extents')
  return {
    x0,
    z0,
    x1,
    z1,
    cell,
    cols,
    rows,
    length: cols * rows,
    index(x, z) {
      return x < x0 || x >= x1 || z < z0 || z >= z1
        ? -1
        : Math.floor((x - x0) / cell) + cols * Math.floor((z - z0) / cell)
    },
    point(i) {
      return [x0 + ((i % cols) + 0.5) * cell, z0 + (Math.floor(i / cols) + 0.5) * cell]
    },
  }
}
export function chartMap(
  grid,
  { name, position, index, uv, weights = null, threshold = 0, mainPeriod = null },
) {
  const refs = new Int32Array(grid.length).fill(-1),
    coverage = new Float32Array(grid.length),
    stretch = new Float32Array(grid.length)
  const faces = new Uint32Array(grid.length)
  const at = (i) => [position[i * 3], position[i * 3 + 1], position[i * 3 + 2]],
    chart = (i) => [uv[i * 2], uv[i * 2 + 1]]
  const xz = (a, b, c) => [
    (position[3 * a] + position[3 * b] + position[3 * c]) / 3,
    (position[3 * a + 2] + position[3 * b + 2] + position[3 * c + 2]) / 3,
  ]
  const cell = (a, b, c) => grid.index(...xz(a, b, c))
  const weight = (a, b, c) => (weights ? (weights[a] + weights[b] + weights[c]) / 3 : 1)
  const components = surfaces(position, uv, index, {
    at,
    chart,
    keep: (a, b, c) => cell(a, b, c) >= 0 && weight(a, b, c) >= threshold,
    onFace: (i, root, s) => {
      const a = index[3 * i],
        b = index[3 * i + 1],
        c = index[3 * i + 2],
        k = cell(a, b, c),
        value = weight(a, b, c)
      if (value > coverage[k]) {
        refs[k] = root
        coverage[k] = value
      }
      if (s.reach > criteria.stripe) stretch[k] = Math.max(stretch[k], s.ratio)
      faces[k]++
    },
  })
  const table = new Map(components.map((a) => [a.component, a]))
  const summary = aggregate(components)
  return {
    name,
    summary,
    components,
    mainPeriod,
    coverage,
    stretch,
    faces,
    at: (i) => table.get(refs[i]),
    active: (i) => refs[i] >= 0,
  }
}
// Photometric cross-check. Compare texture-scale variation in the actual
// blended albedo, independently of normals, shadows, AO and exposure.
// No tiling wrap at scene boundaries. Incomplete samples stay unmeasured.
export function albedoSampler(grid, rgba, width, height) {
  const sx = width / (grid.x1 - grid.x0),
    sz = height / (grid.z1 - grid.z0)
  if (rgba.length !== width * height * 4) throw Error('Expected RGBA8')
  const a = new Float32Array(width * height),
    band = new Float32Array(a.length)
  for (let i = 0; i < a.length; i++)
    a[i] = 0.2126 * rgba[i * 4] + 0.7152 * rgba[i * 4 + 1] + 0.0722 * rgba[i * 4 + 2]
  for (let y = 2; y < height - 2; y++)
    for (let x = 2; x < width - 2; x++) {
      const i = x + y * width
      band[i] = a[i] - (a[i - 2] + a[i + 2] + a[i - 2 * width] + a[i + 2 * width]) * 0.25
    }
  const halfX = Math.max(2, Math.round(sx * grid.cell * 0.5)),
    halfY = Math.max(2, Math.round(sz * grid.cell * 0.5))
  const stride = Math.max(1, Math.ceil(Math.max(halfX, halfY) / 12))
  return (x, z, dx, dz) => {
    const i = Math.round((x - grid.x0) * sx),
      j = Math.round((z - grid.z0) * sz)
    const ix = Math.floor(dx * sx),
      iz = Math.floor(dz * sz),
      u = dx * sx - ix,
      v = dz * sz - iz
    const offset = ix + width * iz
    let n = 0,
      sa = 0,
      sb = 0,
      aa = 0,
      bb = 0,
      ab = 0
    const left = Math.max(2, 2 - ix, i - halfX),
      right = Math.min(width - 2, width - 3 - ix, i + halfX)
    const top = Math.max(2, 2 - iz, j - halfY),
      bottom = Math.min(height - 2, height - 3 - iz, j + halfY)
    for (let row = top; row < bottom; row += stride)
      for (let col = left; col < right; col += stride) {
        const p = col + row * width,
          q = p + offset
        const s = band[p],
          t =
            (band[q] * (1 - u) + band[q + 1] * u) * (1 - v) +
            (band[q + width] * (1 - u) + band[q + width + 1] * u) * v
        sa += s
        sb += t
        aa += s * s
        bb += t * t
        ab += s * t
        n++
      }
    if (n < 32) return null
    const denom = Math.sqrt((n * aa - sa * sa) * (n * bb - sb * sb))
    if (!(denom > n * n * 0.35)) return null
    return Math.max(-1, Math.min(1, (n * ab - sa * sb) / denom))
  }
}
// Estimate the nearest single-cycle displacement in a continuous warped UV
// chart. Centre alignment is fixed for the entire physical patch. Sample a
// control offset on the same axis in the same chart, outside the repeat.
export function shiftAt(fn, x, z, axis, cycles) {
  const a = fn(x, z)
  let dx = 0,
    dz = 0
  for (let k = 0; k < 5; k++) {
    const b = fn(x + dx, z + dz),
      u = fn(x + dx + 0.001, z + dz),
      v = fn(x + dx, z + dz + 0.001)
    const ex = a[0] + (axis === 0 ? cycles : 0) - b[0],
      ez = a[1] + (axis === 1 ? cycles : 0) - b[1]
    if (Math.abs(ex) + Math.abs(ez) < 1e-5) return [dx, dz]
    const xx = (u[0] - b[0]) * 1000,
      xz = (v[0] - b[0]) * 1000,
      zx = (u[1] - b[1]) * 1000,
      zz = (v[1] - b[1]) * 1000
    const det = xx * zz - xz * zx
    if (Math.abs(det) < 1e-9) return null
    dx += (ex * zz - ez * xz) / det
    dz += (xx * ez - zx * ex) / det
  }
  return null
}
export function repeatCell(grid, sample, layer, i) {
  const part = layer.at(i)
  if (!part || part.span <= criteria.span) return null
  const [x, z] = grid.point(i)
  let best = null
  for (const axis of [0, 1])
    for (const sign of [-1, 1]) {
      const offset = shiftAt(layer.uvAt, x, z, axis, sign)
      if (!offset) continue
      const j = grid.index(x + offset[0], z + offset[1])
      if (j < 0 || layer.at(j) !== part) continue
      const control = shiftAt(layer.uvAt, x, z, axis, 1.37 * sign)
      if (!control) continue
      const r = sample(x, z, ...offset),
        ref = sample(x, z, ...control)
      if (r === null || ref === null) continue
      // A negative control must never amplify a weak positive into a finding.
      const value = Math.max(0, r - Math.max(0, ref))
      if (!best || value > best.value) best = { value, r, control: ref, axis, sign, offset, sample: j }
    }
  return best
}

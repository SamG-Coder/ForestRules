// JavaScript port of the measurement kernels in EnglandRPG tools/way/{repeats,
// charts,heat}.py and tools/city/bare.py. See docs/englandrpg.md and LICENSE.
// Coordinates are metres, Y up, (u,v) already expressed in texture cycles.
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2]
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]]
const length = (a) => Math.sqrt(dot(a, a))
const unit = (a, m = length(a)) => a.map((x) => x / Math.max(m, 1e-15))
const degrees = (c) => (Math.acos(Math.min(1, Math.max(-1, c))) * 180) / Math.PI
export const criteria = { span: 2, period: 2, area: 6, anisotropy: 1.5, stripe: 0.05, steep: 42, fold: 35 }
export function chartTriangle(p, q, r, a, b, c) {
  const u = sub(q, p),
    v = sub(r, p),
    n = cross(u, v),
    twice = length(n)
  const x = b[0] - a[0],
    y = b[1] - a[1],
    s = c[0] - a[0],
    t = c[1] - a[1],
    det = x * t - y * s
  const area = 0.5 * twice,
    lie = 0.5 * Math.abs(det)
  if (Math.abs(det) <= 1e-12 || area <= 1e-9) return { area, lie, ratio: 1, reach: 0, collapsed: true }
  // Columns of the Jacobian in the plane of the triangle.
  const L = length(u),
    U = dot(u, v) / L,
    V = twice / L
  const A = (L * t - U * y) / det,
    B = (U * x - L * s) / det,
    C = (-V * y) / det,
    D = (V * x) / det
  const e = 0.5 * (A + D),
    h = 0.5 * (C - B),
    g = 0.5 * (A - D),
    k = 0.5 * (C + B)
  const m = Math.hypot(e, h),
    w = Math.hypot(g, k)
  const turn = 0.5 * (Math.atan2(h, e) + Math.atan2(k, g))
  const a1 = Math.cos(turn) * L,
    a2 = Math.cos(turn) * U + Math.sin(turn) * V
  return {
    area,
    lie,
    ratio: (m + w) / Math.max(Math.abs(m - w), 1e-9),
    reach: Math.max(0, a1, a2) - Math.min(0, a1, a2),
    collapsed: false,
  }
}
// Join only faces sharing chart vertices. Separate instances never create
// spurious repeat spans merely because their bounding boxes overlap.
export function surfaces(
  position,
  uv,
  index,
  {
    keep = () => true,
    onFace = null,
    at = (i) => position.slice(3 * i, 3 * i + 3),
    chart = (i) => uv.slice(2 * i, 2 * i + 2),
  } = {},
) {
  const parent = new Int32Array(position.length / 3).fill(-1)
  const find = (i) => {
    if (parent[i] === -1) parent[i] = i
    while (i !== parent[i]) {
      parent[i] = parent[parent[i]]
      i = parent[i]
    }
    return i
  }
  const join = (a, b) => {
    a = find(a)
    b = find(b)
    if (a !== b) parent[Math.max(a, b)] = Math.min(a, b)
  }
  const included = new Uint8Array(index.length / 3)
  for (let i = 0; i < index.length; i += 3) {
    const a = index[i],
      b = index[i + 1],
      c = index[i + 2]
    if (!keep(a, b, c, i / 3)) continue
    included[i / 3] = 1
    join(a, b)
    join(b, c)
  }
  const sets = new Map()
  for (let i = 0; i < parent.length; i++)
    if (parent[i] !== -1) {
      const root = find(i)
      if (!sets.has(root))
        sets.set(root, {
          area: 0,
          lie: 0,
          low: [Infinity, Infinity],
          high: [-Infinity, -Infinity],
          faces: 0,
          stretched: 0,
          collapsed: 0,
          worst: 1,
          anchor: Array.from(at(i)),
        })
      const part = sets.get(root),
        q = chart(i)
      for (let d = 0; d < 2; d++) {
        part.low[d] = Math.min(part.low[d], q[d])
        part.high[d] = Math.max(part.high[d], q[d])
      }
    }
  for (let i = 0; i < index.length; i += 3)
    if (included[i / 3]) {
      const a = index[i],
        b = index[i + 1],
        c = index[i + 2],
        part = sets.get(find(a))
      const s = chartTriangle(at(a), at(b), at(c), chart(a), chart(b), chart(c))
      if (onFace) onFace(i / 3, find(a), s)
      part.faces++
      part.area += s.area
      part.lie += s.lie
      if (s.collapsed) part.collapsed++
      if (s.reach > criteria.stripe) {
        if (s.ratio > criteria.anisotropy) part.stretched += s.area
        if (s.area > 1e-6) part.worst = Math.max(part.worst, s.ratio)
      }
    }
  return [...sets].map(([component, { low, high, ...s }]) => ({
    component,
    ...s,
    period: Math.sqrt(s.area / Math.max(1e-12, s.lie)),
    span: Math.max(high[0] - low[0], high[1] - low[1]),
  }))
}
export function aggregate(pieces) {
  let area = 0,
    total = 0,
    weighted = 0,
    span = 0,
    stretched = 0,
    worst = 1,
    faces = 0,
    collapsed = 0,
    over = 0
  for (const s of pieces) {
    total += s.area
    stretched += s.stretched
    worst = Math.max(worst, s.worst)
    faces += s.faces
    collapsed += s.collapsed
    if (s.span <= criteria.span) continue
    over++
    area += s.area
    weighted += s.area * s.period
    span = Math.max(span, s.span)
  }
  const period = area ? weighted / area : null
  return {
    parts: pieces.length,
    over,
    faces,
    total,
    area,
    period,
    span,
    stretched,
    worst,
    collapsed,
    review: area > criteria.area && period < criteria.period,
  }
}
// Independent edge walk to cross-check the fast height-field path. Keep the
// location of the actual face or paired edge, including tile boundaries.
export function measure(position, index, face = () => {}, edge = () => {}) {
  const point = (i) => [position[i * 3], position[i * 3 + 1], position[i * 3 + 2]],
    size = position.length / 3
  const edges = new Map()
  let boundary = 0,
    pairs = 0,
    degenerate = 0,
    triangles = 0
  for (let i = 0; i < index.length; i += 3) {
    const a = index[i],
      b = index[i + 1],
      c = index[i + 2],
      p = point(a),
      q = point(b),
      r = point(c)
    const n = cross(sub(q, p), sub(r, p))
    if (length(n) < 1e-12) {
      degenerate++
      continue
    }
    const normal = unit(n)
    triangles++
    face((p[0] + q[0] + r[0]) / 3, (p[2] + q[2] + r[2]) / 3, degrees(normal[1]), normal, i / 3)
    for (let j = 0; j < 3; j++) {
      const u = index[i + j],
        v = index[i + ((j + 1) % 3)],
        key = Math.min(u, v) * size + Math.max(u, v)
      const other = edges.get(key)
      if (!other) {
        edges.set(key, normal)
        continue
      }
      edges.delete(key)
      pairs++
      edge(
        (position[3 * u] + position[3 * v]) * 0.5,
        (position[3 * u + 2] + position[3 * v + 2]) * 0.5,
        degrees(dot(normal, other)),
        u,
        v,
      )
    }
  }
  boundary = edges.size
  return { triangles, pairs, boundary, degenerate }
}
// Sample a projected triangular footprint at no more than the requested step.
export function spread(a, b, c, step, add) {
  const len = (x, y) => Math.hypot(x[0] - y[0], x[1] - y[1])
  const n = Math.min(400, Math.max(1, Math.ceil(Math.max(len(a, b), len(a, c), len(b, c)) / step)))
  for (let i = 0; i <= n; i++)
    for (let j = 0; j <= n - i; j++)
      add(
        a[0] + ((b[0] - a[0]) * i) / n + ((c[0] - a[0]) * j) / n,
        a[1] + ((b[1] - a[1]) * i) / n + ((c[1] - a[1]) * j) / n,
      )
}
// Exact separable squared Euclidean distance transform, including empty rows.
export function distances(mask, width, cell = 0.5) {
  const h = mask.length / width,
    field = new Float64Array(mask.length)
  if (!Number.isInteger(h)) throw Error('Ragged occupancy field')
  const max = width * width + h * h + 1
  for (let i = 0; i < mask.length; i++) field[i] = mask[i] ? 0 : max
  function pass(offset, stride, n) {
    const sites = new Int32Array(n),
      starts = new Float64Array(n + 1),
      v = new Float64Array(n)
    for (let i = 0; i < n; i++) v[i] = field[offset + i * stride]
    let k = 0
    starts[0] = -Infinity
    starts[1] = Infinity
    for (let q = 1; q < n; q++) {
      let s
      while (true) {
        const p = sites[k]
        s = (v[q] + q * q - v[p] - p * p) / (2 * (q - p))
        if (s > starts[k]) break
        k--
      }
      k++
      sites[k] = q
      starts[k] = s
      starts[k + 1] = Infinity
    }
    k = 0
    for (let q = 0; q < n; q++) {
      while (starts[k + 1] < q) k++
      const p = sites[k]
      field[offset + q * stride] = v[p] + (q - p) ** 2
    }
  }
  for (let j = 0; j < h; j++) pass(j * width, 1, width)
  for (let i = 0; i < width; i++) pass(i, width, h)
  return field.map((v) => (v >= max ? Infinity : Math.sqrt(v) * cell))
}

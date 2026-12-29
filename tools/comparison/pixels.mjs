const round = (n, d = 3) => Number(n.toFixed(d))
const mean = (a) => a.reduce((x, y) => x + y, 0) / Math.max(1, a.length)
export const Y = (d, k) => 0.2126 * d[k] + 0.7152 * d[k + 1] + 0.0722 * d[k + 2]
export function measures({ data: d, w, h }, bottom = 0) {
  const rgb = [0, 0, 0],
    hist = new Uint32Array(256)
  let sum = 0,
    n = 0,
    light = 0,
    dark = 0,
    green = 0,
    warm = 0,
    texture = 0
  for (let i = 3 * w * Math.floor(h * bottom); i < d.length; i += 3) {
    const y = Y(d, i)
    n++
    sum += y
    hist[Math.round(y)]++
    for (let c = 0; c < 3; c++) rgb[c] += d[i + c]
    if (y < 16) dark++
    if (y > 245) light++
    if (d[i + 1] > d[i] * 1.065 && d[i + 1] > d[i + 2] * 1.07 && y > 15) green++
    if (d[i] > d[i + 1] * 1.14 && y > 16) warm++
    if (i % (w * 3)) texture += Math.abs(Y(d, i - 3) - y)
  }
  const quantile = (q) => {
    let s = 0
    return hist.findIndex((v) => (s += v) >= q * n)
  }
  return {
    luma: round(sum / n, 2),
    p05: quantile(0.05),
    p95: quantile(0.95),
    rgb: rgb.map((c) => round(c / n, 1)),
    dark: round(dark / n, 5),
    clipped: round(light / n, 5),
    green: round(green / n, 4),
    warm: round(warm / n, 4),
    edge: round(texture / n, 3),
  }
}
export function change(a, b) {
  if (a.w !== b.w || a.h !== b.h) throw Error('Cannot compare different raster sizes')
  let sum = 0,
    above = 0,
    n = 0
  for (let i = 0; i < a.data.length; i += 3) {
    const delta =
      (Math.abs(a.data[i] - b.data[i]) +
        Math.abs(a.data[i + 1] - b.data[i + 1]) +
        Math.abs(a.data[i + 2] - b.data[i + 2])) /
      3
    sum += delta
    if (delta > 10) above++
    n++
  }
  return { mae: round(sum / n, 3), changed: round(above / n, 4) }
}
export function probeLight(normal, ambient, open, materials, rough, { palette, ground, obstacle }) {
  for (const f of [normal, ambient, open, materials, rough])
    if (f.w !== normal.w || f.h !== normal.h || f.data.length !== f.w * f.h * 3)
      throw Error('Expected aligned RGB buffers')
  const idTable = new Map(palette.map((v, i) => [parseInt(v.slice(1), 16), i]))
  const mid = (d, k) => idTable.get((d[k] << 16) + (d[k + 1] << 8) + d[k + 2])
  const d = normal.data,
    ids = materials.data,
    w = normal.w,
    r = rough.data
  let total = 0,
    sun = 0,
    sum = 0,
    sky = 0,
    pairs = 0,
    contact = 0,
    excess = 0,
    visible = 0,
    roughOdd = 0,
    colourJump = 0,
    flat = 0,
    count = 0
  const groundLuma = []
  for (let k = 0; k < d.length; k += 3) {
    const id = mid(ids, k)
    if (id === undefined) throw Error('Unexpected material palette value at byte ' + k)
    if (!id) continue
    const base = Y(d, k),
      bounce = Y(ambient.data, k),
      unshadowed = Y(open.data, k)
    sum += base
    sky += bounce
    total++
    if (base - bounce > 8) sun++
    if (!ground(id)) continue
    groundLuma.push(base)
    const u = (k / 3) % w,
      v = Math.floor(k / (3 * w))
    if (u < 3 || u >= w - 3 || v < 3 || v >= normal.h - 3) continue
    visible++
    if (unshadowed - base > 15) excess++
    if ([k - 9, k + 9, k + 9 * w, k - 9 * w].some((n) => obstacle(mid(ids, n)))) {
      pairs++
      contact += Math.max(0, unshadowed - base)
    }
    if (mid(ids, k - 3) === id) {
      count++
      if (Math.abs(r[k] - r[k - 3]) > 65) roughOdd++
      if (Math.abs(d[k] - d[k - 3]) + Math.abs(d[k + 1] - d[k - 2]) + Math.abs(d[k + 2] - d[k - 1]) > 286)
        colourJump++
      if (Math.abs(base - Y(d, k - 3)) < 0.75) flat++
    }
  }
  return {
    litFraction: round(sun / Math.max(1, total), 4),
    meanAmbient: round(sky / Math.max(1, total)),
    meanWithSun: round(sum / Math.max(1, total)),
    floorShadowFraction: visible ? round(excess / visible, 4) : null,
    contactPixels: pairs,
    contactShadowDelta: pairs ? round(contact / pairs, 2) : null,
    groundLuma: groundLuma.length ? round(mean(groundLuma)) : null,
    neighbourPairs: count,
    roughnessJumps: roughOdd,
    colourJumps: colourJump,
    flatPairs: flat,
  }
}

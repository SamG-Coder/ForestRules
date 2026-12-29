const round = (n, d = 3) => Number(n.toFixed(d))
const directions = ['north', 'east', 'south', 'west']
export function scoreViews({
  tiles,
  station,
  trees,
  modelKey = (o) => o.model,
  range = [1.3, 23],
  slope = 0.96,
}) {
  const mid = (key) => {
    const v = tiles.map((t) => t[key])
    return (Math.min(...v) + Math.max(...v)) / 2
  }
  const mx = mid('cx'),
    mz = mid('cz')
  if (trees.some((t) => modelKey(t) == null)) throw Error('A tree has no model identity')
  const rows = []
  for (const t of tiles)
    for (const direction of directions) {
      const pose = station(t.id, direction)
      const az = (pose.yaw * Math.PI) / 180,
        dx = Math.sin(az),
        dz = -Math.cos(az)
      const visible = []
      for (const o of trees) {
        const x = o.x - pose.x,
          z = o.z - pose.z,
          d = x * dx + z * dz,
          across = x * dz - z * dx
        if (d < range[0] || d > range[1] || Math.abs(across) > d * slope) continue
        const angle = across / d
        visible.push({
          id: o.id,
          tile: o.tile,
          species: o.species,
          x: round(o.x),
          z: round(o.z),
          model: modelKey(o),
          d: round(d),
          angle: round(angle),
          height: round(o.height),
          width: round(o.width),
          yaw: o.yaw,
        })
      }
      let repeat = 0,
        near = 0,
        first = null,
        peak = 0,
        pairs = 0
      for (const [i, a] of visible.entries()) {
        near += Math.min(0.7, (a.width / a.d) * 0.14) * (1 - 0.42 * Math.abs(a.angle))
        for (const b of visible.slice(i + 1)) {
          if (a.model !== b.model || Math.abs(a.angle - b.angle) < 0.07) continue
          pairs++
          const ratio = (a.height * b.d) / (b.height * a.d)
          const score =
            (10 / (3 + Math.max(a.d, b.d))) *
            (0.65 + 0.35 * Math.cos(a.yaw - b.yaw)) *
            (0.45 + 0.55 * Math.min(ratio, 1 / ratio))
          repeat += score
          if (score > peak) {
            peak = score
            first = [a, b]
          }
        }
      }
      rows.push({
        camera: t.id + '-' + direction,
        tile: t.id,
        quadrant: (t.cx < mx ? 'W' : 'E') + (t.cz < mz ? 'N' : 'S'),
        pairs,
        repeat: round(repeat),
        detail: round(near),
        trees: visible.length,
        first,
      })
    }
  return rows
}
export function selectViews(rows, used, { tiles, count = 4, metric = 'repeat', separation = 0 }) {
  const coords = new Map(tiles.map((t) => [t.id, t]))
  const tile = (k) => coords.get(k)
  if (
    !Number.isSafeInteger(count) ||
    count < 1 ||
    separation < 0 ||
    rows.some((v) => !coords.has(v.tile) || !Number.isFinite(v[metric]))
  )
    throw Error('Invalid ranking input for ' + metric)
  const tilesUsed = new Set(used.map((s) => s.split('-')[0]))
  const directionsUsed = new Set(),
    picks = []
  const ranked = rows
    .filter((row) => !tilesUsed.has(row.tile))
    .sort((a, b) => b[metric] - a[metric] || a.camera.localeCompare(b.camera, 'en'))
  for (let pass = 0; pass < 3 && picks.length < count; pass++)
    for (const row of ranked) {
      const dir = row.camera.slice(row.tile.length + 1)
      if (tilesUsed.has(row.tile) || (pass === 0 && directionsUsed.has(dir))) continue
      const a = tile(row.tile)
      if (
        pass < 2 &&
        picks.some((v) => {
          const b = tile(v.tile)
          return Math.hypot(a.cx - b.cx, a.cz - b.cz) < separation
        })
      )
        continue
      picks.push(row)
      directionsUsed.add(dir)
      tilesUsed.add(row.tile)
      if (picks.length === count) break
    }
  return picks
}

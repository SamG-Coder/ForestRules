const round = (n, d = 3) => Number(n.toFixed(d))
export function visiblePairs(stems, pixels = stems.reduce((s, t) => s + t.n, 0)) {
  const active = stems.length,
    groups = new Map()
  for (const row of stems) {
    if (!row.model || !(row.n > 0)) throw Error('Invalid visible instance')
    if (!groups.has(row.model)) groups.set(row.model, [])
    groups.get(row.model).push(row)
  }
  let repeat = 0,
    pairs = 0,
    peak = 0,
    first = null,
    area = 0,
    checks = 0
  for (const a of stems)
    for (const b of stems)
      if (a.id < b.id) {
        checks++
        if (a.model !== b.model) continue
        pairs++
        const size = Math.min(a.n, b.n) / Math.max(a.n, b.n)
        const score =
          Math.sqrt(Math.min(a.n, b.n)) * (0.5 + 0.5 * size) * (0.68 + 0.32 * Math.cos(a.yaw - b.yaw))
        repeat += score
        if (score > peak) {
          peak = score
          first = [a, b]
        }
      }
  for (const group of groups.values()) {
    const sorted = group.sort((a, b) => b.n - a.n)
    for (const v of sorted.slice(1)) area += v.n
  }
  return { active, pixels, pairs, checks, repeat: round(repeat), area, first, stems }
}

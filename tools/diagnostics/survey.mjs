import { measure, distances, criteria, spread } from './way.mjs'
import { chartMap, albedoSampler, repeatCell } from '../lib/texture-repeat.mjs'
import { surveyGrid } from '../capture/grid.mjs'

export function checkMesh({ position, index, uv, weights }, charts = false) {
  if (!position?.length || position.length % 3 || !index?.length || index.length % 3)
    throw Error('Expected indexed triangles')
  const vertices = position.length / 3
  if (
    position.some((v) => !Number.isFinite(v)) ||
    index.some((i) => !Number.isInteger(i) || i < 0 || i >= vertices)
  )
    throw Error('Invalid vertex or index')
  if (
    charts &&
    (uv?.length !== vertices * 2 ||
      uv.some((v) => !Number.isFinite(v)) ||
      (weights && (weights.length !== vertices || weights.some((v) => !Number.isFinite(v)))))
  )
    throw Error('UV or weight count mismatch')
}
export function measureTerrain(grid, terrain) {
  checkMesh(terrain)
  const slope = new Float32Array(grid.length).fill(NaN),
    fold = slope.slice()
  const peak = (field) => (x, z, value) => {
    const k = grid.index(x, z)
    if (k >= 0) field[k] = Number.isFinite(field[k]) ? Math.max(value, field[k]) : value
  }
  const faces = measure(terrain.position, terrain.index, peak(slope), peak(fold))
  return { faces, slope, fold }
}
export function projectTriangles(position, index, consume, step) {
  const at = (k) => {
    const i = index ? index[k] : k
    return [position[3 * i], position[3 * i + 2]]
  }
  if (!Number.isFinite(step) || step <= 0) throw Error('Invalid footprint sample size')
  for (let i = 0; i < (index ? index.length : position.length / 3); i += 3)
    spread(at(i), at(i + 1), at(i + 2), step, consume)
}
export function textureEvidence(grid, layers, albedo, { limit = 0.52 } = {}) {
  const score = new Float32Array(grid.length).fill(NaN),
    stretch = score.slice(),
    period = score.slice(),
    copies = score.slice()
  const sample = albedo && albedoSampler(grid, albedo.data, albedo.width, albedo.height)
  const best = new Array(grid.length),
    materials = []
  for (const layer of layers) {
    checkMesh(layer, true)
    if (sample && typeof layer.uvAt !== 'function')
      throw Error('Supply uvAt(x,z) in texture cycles for the albedo comparison')
    const chart = chartMap(grid, layer)
    chart.uvAt = layer.uvAt
    let measured = 0,
      flagged = 0
    for (let i = 0; i < grid.length; i++) {
      const part = chart.at(i)
      if (!part) continue
      stretch[i] = Math.max(stretch[i] || 0, chart.stretch[i])
      if (part.span <= criteria.span) continue
      period[i] = Math.min(period[i] || Infinity, part.period)
      copies[i] = Math.max(copies[i] || 0, part.span)
      const hit = sample && repeatCell(grid, sample, chart, i)
      if (!hit) continue
      measured++
      if (hit.value > limit) flagged++
      if (best[i] && best[i].value >= hit.value) continue
      const [x, z] = grid.point(i)
      score[i] = hit.value
      best[i] = {
        tile: grid.tileAt(x, z),
        x,
        z,
        layer: layer.name,
        match: [x + hit.offset[0], z + hit.offset[1]],
        value: hit.value,
        correlation: hit.r,
        control: hit.control,
      }
    }
    materials.push({ name: layer.name, summary: chart.summary, measured, flagged })
  }
  const samples = best.filter(Boolean).sort((a, b) => b.value - a.value)
  return {
    score,
    stretch,
    period,
    copies,
    materials,
    limit,
    measured: samples.length,
    unmeasured: grid.length - samples.length,
    hotspots: samples.filter((s) => s.value > limit).length,
    samples,
  }
}
export function rankField(grid, values, threshold, exempt = null) {
  if (values.length !== grid.length || (exempt && exempt.length !== grid.length))
    throw Error('Incorrect cell count')
  const ranked = new Map(
    grid.tiles.map((t) => [t.id, { tile: t.id, measured: 0, flagged: 0, exempt: 0, peak: null }]),
  )
  for (let i = 0; i < values.length; i++) {
    const value = values[i]
    if (!Number.isFinite(value)) continue
    const [x, z] = grid.point(i),
      row = ranked.get(grid.tileAt(x, z))
    if (exempt?.[i]) {
      row.exempt++
      continue
    }
    row.measured++
    if (value > threshold) row.flagged++
    if (!row.peak || value > row.peak.value) row.peak = { x, z, value }
  }
  return [...ranked.values()].sort(
    (a, b) =>
      b.flagged - a.flagged ||
      (b.peak?.value ?? -1) - (a.peak?.value ?? -1) ||
      a.tile.localeCompare(b.tile),
  )
}
export function inspect({ bounds, terrain, occupied, exempt, layers, albedo, thresholds = {} }) {
  const grid = surveyGrid(bounds),
    fields = {},
    limits = {},
    report = { bounds, tiles: grid.tiles.length, cells: grid.length, ranking: {} }
  if (terrain) {
    const { faces, slope, fold } = measureTerrain(grid, terrain)
    Object.assign(fields, { slope, fold })
    Object.assign(limits, {
      slope: thresholds.slope ?? criteria.steep,
      fold: thresholds.fold ?? criteria.fold,
    })
    report.faces = faces
  }
  if (occupied) {
    if (occupied.length !== grid.length) throw Error('Occupancy mask length mismatch')
    fields.distance = distances(occupied, grid.cols, grid.cell)
    limits.distance = thresholds.distance ?? 1.2
    report.occupied = Array.from(occupied).filter(Boolean).length
    if (!report.occupied)
      throw Error('No occupied samples. Check footprint coordinates before ranking gaps.')
  }
  if (layers?.length) {
    const { score, stretch, period, copies, samples, ...details } = textureEvidence(grid, layers, albedo, {
      limit: thresholds.texture ?? 0.52,
    })
    report.texture = { ...details, peaks: samples.slice(0, 20) }
    Object.assign(fields, { stretch, copies, period })
    Object.assign(limits, { stretch: criteria.anisotropy, copies: criteria.span })
    if (albedo) {
      fields.texture = score
      limits.texture = details.limit
    }
  }
  if (!Object.keys(fields).length) throw Error('Provide terrain, occupancy or texture layers')
  for (const [field, limit] of Object.entries(limits))
    report.ranking[field] = {
      limit,
      tiles: rankField(grid, fields[field], limit, field === 'distance' ? exempt : null),
    }
  return { grid, fields, report }
}

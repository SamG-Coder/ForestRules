import test from 'node:test'
import assert from 'node:assert/strict'
import {
  surveyGrid,
  cameras,
  controls,
  scoreViews,
  selectViews,
  visiblePairs,
  countObjectIds,
  inspect,
  surfaceFromMesh,
  change,
} from '../tools/index.mjs'
import { rasterPNG, heatmap } from '../tools/reporting/heatmap.mjs'
import { inflateSync } from 'node:zlib'
import { checkRound, budget } from '../tools/rounds/evidence.mjs'
import { matchCaptures } from '../tools/comparison/pair.mjs'

test('grid and station selection work outside a square hectare', () => {
  const grid = surveyGrid({ x0: -3, z0: 20, x1: 51, z1: 24, tileSize: 2, cell: 0.25 })
  assert.equal(grid.tiles.length, 54)
  assert.equal(grid.tileAt(50, 23), 'AA02')
  assert.equal(grid.tileAt(51, 23), null)
  const station = (id, view) => ({
    x: 0,
    y: 1,
    z: 0,
    pitch: 0,
    yaw: ['north', 'east', 'south', 'west'].indexOf(view) * 90,
    fov: 60,
    exposure: 1,
  })
  assert.equal([...cameras(grid.tiles, station)].length, 54 * 14)
  const rows = scoreViews({ tiles: grid.tiles, station, trees: [] })
  const selected = selectViews(rows, ['AA02-south', 'A01-ground'], {
    tiles: grid.tiles,
    count: 52,
    separation: 3,
  })
  assert.equal(new Set(selected.map((v) => v.tile)).size, 52)
  assert(!selected.some((v) => ['AA02', 'A01'].includes(v.tile)))
  assert.deepEqual(controls(grid.tiles, 'AA02-west').slice(0, 2), ['AA02-west', 'AA02-east'])
  assert.throws(() => surveyGrid({ x0: -3, z0: 0, x1: 3, z1: 2, cell: 0.7, tileSize: 2 }))
})
test('terrain slope and coverage remain separate from intentional openings', () => {
  const bounds = { x0: -1, z0: 4, x1: 1, z1: 6, tileSize: 1, cell: 1 }
  const terrain = { position: [-1, 0, 4, -1, 0, 6, 1, 0, 4, 1, 2, 6], index: [0, 1, 2, 1, 3, 2] }
  const { grid, fields, report } = inspect({
    bounds,
    terrain,
    occupied: [1, 0, 0, 0],
    exempt: [0, 0, 0, 1],
  })
  assert.equal(report.faces.triangles, 2)
  assert.equal(report.faces.pairs, 1)
  assert(fields.slope[3] > 45 && fields.slope[3] < 60)
  assert(Number.isNaN(fields.fold[0]))
  assert(Math.abs(fields.distance[3] - Math.SQRT2) < 1e-9)
  assert.equal(
    report.ranking.distance.tiles.reduce((a, b) => a + b.flagged, 0),
    0,
  )
  const image = rasterPNG(grid, fields.fold, 65)
  assert.equal(image.readUInt32BE(16), 2)
  const len = image.readUInt32BE(33),
    raw = inflateSync(image.subarray(41, 41 + len))
  assert.deepEqual([...raw.subarray(1, 4)], [73, 79, 84])
  assert.match(heatmap(grid, fields.fold, 'fold'), /X east -1 to 1/)
  assert.throws(() => inspect({ bounds, occupied: [0, 0, 0, 0] }))
  assert.throws(() => inspect({ bounds, terrain: { ...terrain, index: [0, 1, 99] } }))
})
test('visible and projected duplicates use model identity even after rotation', () => {
  const stems = [
    { id: 1, n: 200, model: 'a', yaw: 0 },
    { id: 2, n: 180, model: 'a', yaw: 1 },
    { id: 3, n: 200, model: 'b', yaw: 1 },
  ]
  const r = visiblePairs(stems)
  assert.deepEqual([r.pairs, r.checks, r.area], [1, 3, 180])
  assert.deepEqual(
    [...countObjectIds([0, 0, 0, 0, 1, 0, 0, 1, 1, 0, 0, 1, 0, 1, 0, 255])],
    [
      [0, 2],
      [255, 1],
    ],
  )
})
test('mesh helper applies transforms without mutating attributes', () => {
  const attr = (rows) => ({
    count: rows.length,
    getX: (i) => rows[i][0],
    getY: (i) => rows[i][1],
    getZ: (i) => rows[i][2],
  })
  const mesh = {
    matrixWorld: { elements: [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 2, 3, 4, 1], determinant: () => 1 },
    updateWorldMatrix() {},
    geometry: {
      getAttribute: (k) =>
        k === 'position'
          ? attr([
              [0, 0, 0],
              [1, 0, 0],
              [0, 1, 0],
            ])
          : attr([
              [0, 0],
              [1, 0],
              [0, 1],
            ]),
    },
  }
  const { position, index } = surfaceFromMesh(mesh)
  assert.deepEqual([...position], [2, 3, 4, 3, 3, 4, 2, 4, 4])
  assert.deepEqual([...index], [0, 1, 2])
  assert.throws(() => surfaceFromMesh({ ...mesh, isInstancedMesh: true }))
})
test('round rejection covers duplicate cameras, stale images, missing tiles, failed checks and drift', () => {
  const key = 'Z27-west',
    views = { [key]: { pose: { yaw: 270 } }, 'Z27-east': { pose: { yaw: 90 } } }
  const input = {
    plan: { round: 3, camera: key, point: { tile: 'Z27' } },
    before: { key, views },
    after: { key, views: structuredClone(views) },
    decision: { round: 3, choice: 'keep' },
    tileIds: ['Z27'],
    report: {
      key,
      round: 3,
      reference: { sha256: 'd'.repeat(64) },
      checks: [{ passed: true }],
      warnings: [],
      eligible: true,
      tiles: [{ tile: 'Z27' }],
    },
  }
  assert.equal(checkRound(input).key, key)
  for (const alter of [
    (a) => (a.previous = [{ key: 'Z27-north' }]),
    (a) => (a.previous = [{ key: 'A12-east', reference: input.report.reference }]),
    (a) => a.tileIds.push('Y27'),
    (a) => (a.report.checks[0].passed = false),
    (a) => a.after.views[key].pose.yaw++,
    (a) => a.report.warnings.push('drift'),
  ]) {
    const x = structuredClone(input)
    alter(x)
    assert.throws(() => checkRound(x))
  }
  assert(budget({ limit: 6, decisions: [{ choice: 'revert' }, { choice: 'revert' }] }).stop)
})
test('capture comparison catches exposure drift and missing samples', () => {
  const pose = { exposure: 1 },
    tiles = [{ id: 'A01' }],
    required = ['east'],
    station = () => pose
  const make = (scene) => ({
    scene,
    seed: 61,
    level: 'high',
    grid: 'm',
    runtime: { backend: 'webgpu' },
    sizes: { perspective: [1, 1] },
    entries: [
      {
        file: 'A01/east.png',
        view: 'east',
        tile: 'A01',
        pose: { ...pose },
        width: 1,
        height: 1,
        scene,
        backend: 'webgpu',
        level: 'high',
        seed: 61,
      },
    ],
  })
  const a = make('original'),
    b = make('candidate')
  assert.equal(matchCaptures(a, b, { tiles, required, station }).length, 1)
  b.entries[0].pose.exposure = 0.5
  assert.throws(() => matchCaptures(a, b, { tiles, required, station }))
  b.entries = []
  assert.throws(() => matchCaptures(a, b, { tiles, required, station }))
  assert.deepEqual(change({ w: 1, h: 1, data: [0, 3, 5] }, { w: 1, h: 1, data: [60, 3, 5] }), {
    mae: 20,
    changed: 1,
  })
})

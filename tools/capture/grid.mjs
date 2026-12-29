import { raster } from '../lib/texture-repeat.mjs'
export const passes = [
  'overhead',
  'north',
  'east',
  'south',
  'west',
  'ground',
  'depth',
  'normals',
  'materials',
  'vegetation',
  'elevation',
  'ambient',
  'unshadowed',
  'roughness',
]
export function letters(i) {
  let s = ''
  for (let k = i + 1; k > 0; k = Math.floor((k - 1) / 26)) s = String.fromCharCode(65 + ((k - 1) % 26)) + s
  return s
}
export function surveyGrid({ x0, z0, x1, z1, cell, tileSize }) {
  if (
    ![x0, z0, x1, z1, cell, tileSize].every(Number.isFinite) ||
    !(tileSize > 0) ||
    !(cell > 0) ||
    Math.abs(tileSize / cell - Math.round(tileSize / cell)) > 1e-7
  )
    throw Error('Use finite bounds and a tile size divisible by the cell size')
  const grid = raster({ x0, z0, x1, z1, cell }),
    layout = raster({ x0, z0, x1, z1, cell: tileSize })
  if (!Number.isSafeInteger(grid.length) || grid.length > 16777216)
    throw Error('Split the survey into smaller grids')
  const tiles = Array.from({ length: layout.length }, (_, i) => {
    const [cx, cz] = layout.point(i),
      col = i % layout.cols,
      row = Math.floor(i / layout.cols)
    return {
      id: letters(col) + String(row + 1).padStart(2, '0'),
      col,
      row,
      x: x0 + col * tileSize,
      z: z0 + row * tileSize,
      cx,
      cz,
    }
  })
  return { ...grid, tiles, tileSize, tileAt: (x, z) => tiles[layout.index(x, z)]?.id ?? null }
}
export function* cameras(tiles, station, views = passes) {
  for (const tile of tiles)
    for (const view of views) {
      const pose = station(tile.id, view)
      if (
        ![pose.x, pose.y, pose.z, pose.yaw, pose.pitch, pose.exposure].every(Number.isFinite) ||
        !(pose.span > 0 || pose.fov > 0)
      )
        throw Error('Incomplete camera pose for ' + tile.id + '-' + view)
      yield { tile: tile.id, view, pose }
    }
}
export function controls(tiles, view, previous = []) {
  const [key, heading, ...extra] = view.split('-')
  const t = tiles.find((v) => v.id === key)
  const reverse = { north: 'south', south: 'north', west: 'east', east: 'west', ground: 'south' }
  if (!t || !Object.hasOwn(reverse, heading) || extra.length) throw Error('Invalid station ' + view)
  const neighbours = tiles.filter(
    (n) => n.id !== key && Math.abs(t.col - n.col) <= 1 && Math.abs(t.row - n.row) <= 1,
  )
  const nearby = neighbours.map((n) => {
    const x = t.cx - n.cx,
      z = t.cz - n.cz
    return n.id + '-' + (Math.abs(x) > Math.abs(z) ? (x > 0 ? 'east' : 'west') : z > 0 ? 'south' : 'north')
  })
  return [...new Set([view, key + '-' + reverse[heading], ...nearby, ...previous])]
}

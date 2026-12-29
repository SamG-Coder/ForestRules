import { deepStrictEqual as equal, ok } from 'node:assert'
export function matchCaptures(a, b, { tiles, required, station }) {
  ok(tiles.length && required.length, 'Empty survey')
  const index = (manifest) => {
    const entries = new Map(manifest.entries.map((e) => [e.file, e]))
    equal(entries.size, manifest.entries.length, 'Duplicate image path')
    equal(entries.size, tiles.length * required.length, 'Missing images')
    return entries
  }
  ok(a.scene && b.scene && a.scene !== b.scene, 'Supply distinct scene revisions')
  equal(a.seed, b.seed)
  equal(a.grid, b.grid)
  equal(a.level, b.level)
  for (const k of ['backend', 'adapter', 'userAgent'])
    equal(a.runtime[k], b.runtime[k], 'Different renderer environment ' + k)
  equal(a.sizes, b.sizes)
  equal(a.palette, b.palette)
  equal(a.encoding, b.encoding)
  const A = index(a),
    B = index(b),
    paired = []
  for (const t of tiles)
    for (const view of required) {
      const key = t.id + '/' + view + '.png'
      const before = A.get(key),
        after = B.get(key)
      ok(before && after, 'Missing ' + key)
      const pose = station(t.id, view)
      const [width, height] = a.sizes[pose.span ? 'orthographic' : 'perspective']
      for (const [record, manifest] of [
        [before, a],
        [after, b],
      ]) {
        for (const [property, value] of Object.entries({
          tile: t.id,
          view,
          pose,
          width,
          height,
          scene: manifest.scene,
          backend: manifest.runtime.backend,
          level: a.level,
          seed: a.seed,
        })) {
          equal(record[property], value, key + ' mismatch in ' + property)
        }
      }
      paired.push({ before, after })
    }
  return paired
}

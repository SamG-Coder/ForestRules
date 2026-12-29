// Render an unfiltered raster inside an SVG with world coordinates. No canvas dependency.
import { deflateSync, crc32 } from 'node:zlib'
const word = (n) => {
  const b = Buffer.alloc(4)
  b.writeUInt32BE(n)
  return b
}
function chunk(key, data) {
  const body = Buffer.concat([Buffer.from(key), data])
  return Buffer.concat([word(data.length), body, word(crc32(body))])
}
const colours = [
  [22, 53, 81],
  [23, 117, 128],
  [100, 191, 144],
  [236, 220, 106],
  [244, 128, 54],
  [195, 40, 41],
]
export function rasterPNG(grid, values, scale) {
  if (!(scale > 0) || !Number.isFinite(scale) || values.length !== grid.length)
    throw Error('Invalid heatmap scale or cell count')
  const data = Buffer.alloc(grid.length * 3 + grid.rows)
  for (let k = 0; k < values.length; k++) {
    const offset = k * 3 + 1 + Math.floor(k / grid.cols)
    if (!Number.isFinite(values[k])) {
      data.set([73, 79, 84], offset)
      continue
    }
    const f = Math.max(0, Math.min(1, values[k] / scale)) * (colours.length - 1),
      c = Math.min(colours.length - 2, Math.floor(f))
    for (let j = 0; j < 3; j++)
      data[offset + j] = Math.round(colours[c][j] + (f - c) * (colours[c + 1][j] - colours[c][j]))
  }
  return Buffer.concat([
    Buffer.from('89504e470d0a1a0a', 'hex'),
    chunk('IHDR', Buffer.concat([word(grid.cols), word(grid.rows), Buffer.from([8, 2, 0, 0, 0])])),
    chunk('IDAT', deflateSync(data)),
    chunk('IEND', Buffer.alloc(0)),
  ])
}
const scales = {
  distance: [2, 'm'],
  slope: [75, '°'],
  fold: [65, '°'],
  period: [3, 'm'],
  texture: [1, ''],
  copies: [12, '×'],
  stretch: [2, '×'],
}
export function heatmap(grid, values, name) {
  if (!Object.hasOwn(scales, name)) throw Error('Unknown measurement')
  const [high, unit] = scales[name],
    png = rasterPNG(grid, values, high)
  const zoom = 900 / Math.max(grid.cols, grid.rows),
    w = grid.cols * zoom,
    h = grid.rows * zoom
  const width = Math.max(700, Math.ceil(w) + 160)
  const block = (grid.tileSize / grid.cell) * zoom
  const lines = [...new Set(grid.tiles.map((t) => t.col))].map(
    (col) => '<path d="M' + col * block + ' 0v' + h + '"/>',
  )
  for (const row of new Set(grid.tiles.map((t) => t.row)))
    lines.push('<path d="M0 ' + row * block + 'h' + w + '"/>')
  return (
    [
      '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ' +
        width +
        ' ' +
        (h + 195) +
        '" font-family="sans-serif" font-size="16" fill="#ddecea">',
      '<rect width="100%" height="100%" fill="#101f26"/>',
      '<text x="68" y="38" font-size="24" font-weight="bold">' +
        name +
        '   /   ' +
        grid.cell +
        ' m cells</text>',
      '<text x="68" y="70">X east ' +
        grid.x0 +
        ' to ' +
        grid.x1 +
        ' m   ·   Z south ' +
        grid.z0 +
        ' to ' +
        grid.z1 +
        ' m   ·   Grid ' +
        grid.tileSize +
        ' m</text>',
      '<g transform="translate(68 94)"><image width="' +
        w +
        '" height="' +
        h +
        '" image-rendering="pixelated" preserveAspectRatio="none" href="data:image/png;base64,' +
        png.toString('base64') +
        '"/>',
      '<g stroke="white" stroke-opacity=".4">' + lines.join('') + '</g>',
      ...colours.map(
        (rgb, i) =>
          '<rect x="' +
          i * 36 +
          '" y="' +
          (h + 20) +
          '" width="36" height="15" fill="rgb(' +
          rgb.join(',') +
          ')"/>',
      ),
      '<text x="0" y="' +
        (h + 60) +
        '">0</text><text x="177" y="' +
        (h + 60) +
        '">' +
        high +
        unit +
        '+</text>',
      '<rect x="251" y="' +
        (h + 20) +
        '" width="18" height="15" fill="#494f54"/><text x="278" y="' +
        (h + 34) +
        '">Unmeasured</text></g></svg>',
    ].join('\n') + '\n'
  )
}

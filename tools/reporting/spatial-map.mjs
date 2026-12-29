import { writeFileSync } from 'node:fs'
const scale = [
  [18, 45, 70],
  [27, 105, 125],
  [71, 167, 137],
  [220, 217, 105],
  [238, 131, 54],
  [204, 51, 41],
]
const rgb = (v) => {
  const t = Math.max(0, Math.min(1, v)) * (scale.length - 1),
    i = Math.min(scale.length - 2, Math.floor(t))
  return 'rgb(' + scale[i].map((a, k) => Math.round(a + (scale[i + 1][k] - a) * (t - i))).join(',') + ')'
}
export function createMapRenderer({ canvas, type }) {
  return function spatialMap(
    grid,
    values,
    file,
    {
      title,
      note,
      low = 0,
      high = 1,
      units = '',
      label,
      blocks = 10,
      project,
      markers = [],
      digits = 2,
      invert = false,
    },
  ) {
    if (values.length !== grid.length || !(high > low) || !(blocks > 0)) throw Error('Invalid map or scale')
    const [cv, g] = canvas(1300, 1280, '#111e24'),
      x = 108,
      y = 151,
      w = 1000,
      h = 1000
    type(g, title, 54, 49, 35, '#f5faf7', true)
    type(g, project, 1248, 49, 19, '#b6d1c8', true, true, 'right')
    type(g, note, 55, 94, 18, '#bed2d5')
    const out = canvas(grid.cols, grid.rows, '#3e484c'),
      p = out[1]
    for (let i = 0; i < values.length; i++)
      if (Number.isFinite(values[i])) {
        const v = (values[i] - low) / (high - low)
        p.fillStyle = rgb(invert ? 1 - v : v)
        p.fillRect(i % grid.cols, Math.floor(i / grid.cols), 1, 1)
      }
    g.imageSmoothingEnabled = false
    g.drawImage(out[0], x, y, w, h)
    const nx = (grid.x1 - grid.x0) / blocks,
      ny = (grid.z1 - grid.z0) / blocks
    g.strokeStyle = 'rgba(243,245,245,.39)'
    g.lineWidth = 1
    for (let i = 0; i < nx; i++) {
      type(
        g,
        label ? label(i, 0).replace(/[0-9]+$/, '') : grid.x0 + i * blocks,
        x + (w * (i + 0.5)) / nx,
        y - 21,
        18,
        '#e3edec',
        true,
        true,
        'center',
      )
      type(g, grid.x0 + i * blocks, x + (w * i) / nx, y + h + 23, 15, '#c9d8d9', false, true, 'center')
    }
    for (let j = 0; j < ny; j++) {
      type(
        g,
        label ? label(0, j).replace(/^[A-Z]+/, '') : grid.z0 + j * blocks,
        x - 24,
        y + (h * (j + 0.5)) / ny,
        17,
        '#e3edec',
        true,
        true,
        'right',
      )
      type(g, grid.z0 + j * blocks, x - 67, y + (h * j) / ny, 14, '#abc3c7', false, true, 'right')
      for (let i = 0; i < nx; i++) g.strokeRect(x + (i * w) / nx, y + (j * h) / ny, w / nx, h / ny)
    }
    const keyX = x + w + 38,
      keyY = y + 50
    type(g, 'N ↑', keyX, y + 6, 17, '#c6e0dc', true, true)
    for (let i = 0; i < 700; i++) {
      g.fillStyle = rgb(1 - i / 699)
      g.fillRect(keyX, keyY + i, 24, 1)
    }
    for (let i = 0; i <= 5; i++) {
      const q = invert ? i / 5 : 1 - i / 5
      type(
        g,
        Number((low + q * (high - low)).toFixed(digits)) + units,
        keyX + 34,
        keyY + i * 140,
        16,
        '#f7faf7',
        false,
        true,
      )
    }
    g.fillStyle = '#3e484c'
    g.fillRect(keyX, keyY + 755, 24, 22)
    type(g, 'No pair', keyX, keyY + 798, 16, '#d4e2e3', false, true)
    for (const [n, point] of markers.entries()) {
      const a = x + ((point.x - grid.x0) * w) / (grid.x1 - grid.x0),
        b = y + ((point.z - grid.z0) * h) / (grid.z1 - grid.z0)
      g.beginPath()
      g.arc(a, b, 13, 0, Math.PI * 2)
      g.lineWidth = 2
      g.strokeStyle = '#fff'
      g.stroke()
      g.fillStyle = '#121c23'
      g.fill()
      type(g, n + 1, a, b, 16, '#fff', true, true, 'center')
    }
    type(
      g,
      'X east / Z south     ' +
        grid.cell +
        ' m cells     ' +
        grid.cols +
        ' × ' +
        grid.rows +
        ' samples     ' +
        blocks +
        ' m grid',
      x,
      1220,
      18,
      '#bad3d2',
      false,
      true,
    )
    writeFileSync(file, cv.toBuffer('image/png'))
  }
}

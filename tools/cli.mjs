#!/usr/bin/env node
import { readFileSync, writeFileSync, mkdirSync, existsSync } from 'node:fs'
import { pathToFileURL } from 'node:url'
import { resolve, join } from 'node:path'
import { inspect } from './diagnostics/survey.mjs'
import { heatmap } from './reporting/heatmap.mjs'
import { install } from './skill.mjs'
import { checkRound } from './rounds/evidence.mjs'
import { surveyGrid } from './capture/grid.mjs'
import { selectViews } from './diagnostics/grid-views.mjs'
import { inspectSource } from './video/cadence.mjs'
const [cmd, input, ...args] = process.argv.slice(2)
const read = (p) => JSON.parse(readFileSync(p, 'utf8')),
  print = (x) => console.log(JSON.stringify(x, null, 2))
const opt = (k, d) => args.find((v) => v.startsWith('--' + k + '='))?.slice(k.length + 3) ?? d
const help = `forest-rules install <project-directory> [--host=codex|claude]
forest-rules inspect <adapter.mjs|input.json> --out=<fresh-directory>
forest-rules scout <report.json> [--metric=texture] [--used=A01,B02] [--count=4]
forest-rules check <round.json>
forest-rules motion <capture-directory>`
try {
  if (!cmd || cmd === '--help' || cmd === 'help') console.log(help)
  else if (!input) throw Error(help)
  else if (cmd === 'install') print(install(input, opt('host', 'codex')))
  else if (cmd === 'inspect') {
    const dir = opt('out')
    if (!dir || existsSync(dir))
      throw Error('Use --out with a fresh directory to preserve earlier evidence')
    const data = input.endsWith('.json')
      ? read(input)
      : await (await import(pathToFileURL(resolve(input)).href)).default()
    const { grid, fields, report } = inspect(data)
    mkdirSync(dir, { recursive: true })
    const write = (file, text) => writeFileSync(join(dir, file), text, { flag: 'wx' })
    for (const [name, values] of Object.entries(fields)) write(name + '.svg', heatmap(grid, values, name))
    write('report.json', JSON.stringify(report, null, 2) + '\n')
    const keys = Object.keys(fields),
      csv = [['tile', 'x', 'z', ...keys].join(',')]
    for (let i = 0; i < grid.length; i++) {
      const [x, z] = grid.point(i)
      csv.push(
        [
          grid.tileAt(x, z),
          x,
          z,
          ...keys.map((k) => (Number.isFinite(fields[k][i]) ? fields[k][i] : '')),
        ].join(','),
      )
    }
    write('cells.csv', csv.join('\n') + '\n')
    print({ dir, tiles: report.tiles, cells: grid.length, maps: keys })
  } else if (cmd === 'scout') {
    const r = read(input),
      metric = opt('metric', 'texture'),
      grid = surveyGrid(r.bounds)
    const values = r.ranking[metric]?.tiles
    if (!values) throw Error('Choose one of ' + Object.keys(r.ranking).join(', '))
    const used = opt('used', '').split(',').filter(Boolean)
    const rows = values
      .filter((t) => t.measured > 0)
      .map((t) => ({
        ...t,
        camera: t.tile + '-' + (metric === 'texture' ? 'ground' : 'north'),
        score: t.flagged + (t.peak?.value || 0) / (1 + (t.peak?.value || 0)),
      }))
    const selected = selectViews(rows, used, {
      tiles: grid.tiles,
      count: Number(opt('count', '4')),
      metric: 'score',
      separation: 2.8 * grid.tileSize,
    })
    if (!selected.length) throw Error('No unused measured tiles remain')
    print(selected)
  } else if (cmd === 'check') print(checkRound(read(input)))
  else if (cmd === 'motion') {
    const r = inspectSource(input)
    print(r)
    if (!r.length || r.some((shot) => !shot.ok)) process.exitCode = 1
  } else throw Error(help)
} catch (err) {
  console.error(err.message)
  process.exitCode = 1
}

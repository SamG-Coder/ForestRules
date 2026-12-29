import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync, readFileSync, writeFileSync, existsSync, readdirSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { execFileSync } from 'node:child_process'
import { install, schema } from '../tools/skill.mjs'
const cli = fileURLToPath(new URL('../tools/cli.mjs', import.meta.url))
function workspace() {
  return mkdtempSync(join(tmpdir(), 'verify-forest-rules-'))
}
test('skill install is self-contained, idempotent, and respects user edits', () => {
  const dir = workspace()
  writeFileSync(join(dir, 'AGENTS.md'), 'Project instructions')
  for (const host of ['codex', 'claude']) {
    const result = install(dir, host),
      root = result.target
    assert(result.changed)
    assert(!install(dir, host).changed)
    assert.equal(readdirSync(join(root, 'references', 'workflows')).length, 8)
    assert.equal(readdirSync(join(root, 'references', 'prompts')).length, 6)
    assert.deepEqual(
      JSON.parse(readFileSync(join(root, 'references', 'schemas', 'decision.schema.json'))),
      schema('decision'),
    )
    const entry = join(root, 'SKILL.md')
    writeFileSync(entry, 'Custom guidance')
    assert.throws(() => install(dir, host), /Existing skill differs/)
    assert.equal(readFileSync(entry, 'utf8'), 'Custom guidance')
  }
  assert.equal(readFileSync(join(dir, 'AGENTS.md'), 'utf8'), 'Project instructions')
  assert(!existsSync(join(dir, 'src')))
})
test('CLI writes independent maps, preserves earlier work and excludes a used tile', () => {
  const dir = workspace(),
    f = join(dir, 'cells.json'),
    out = join(dir, 'out')
  const run = (...args) =>
    JSON.parse(
      execFileSync(process.execPath, [cli, ...args], {
        cwd: dir,
        encoding: 'utf8',
        stdio: 'pipe',
        windowsHide: true,
      }),
    )
  writeFileSync(
    f,
    JSON.stringify({
      bounds: { x0: -5, x1: 3, z0: 1, z1: 5, cell: 1, tileSize: 2 },
      occupied: [1, ...new Array(31).fill(0)],
    }),
  )
  assert.deepEqual(run('inspect', f, '--out=' + out).maps, ['distance'])
  assert.throws(() => run('inspect', f, '--out=' + out), /fresh directory/)
  const ranked = run('scout', join(out, 'report.json'), '--metric=distance', '--used=D02-east')
  assert(ranked.length > 0 && ranked.every((v) => v.tile !== 'D02'))
  assert.equal(readFileSync(join(out, 'cells.csv'), 'utf8').trim().split('\n').length, 33)
  assert(readFileSync(join(out, 'distance.svg'), 'utf8').includes('data:image/png;base64,'))
})

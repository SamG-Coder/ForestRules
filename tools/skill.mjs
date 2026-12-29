import { fileURLToPath } from 'node:url'
import { join, resolve, dirname } from 'node:path'
import { readFileSync, mkdirSync, existsSync, cpSync, readdirSync, lstatSync } from 'node:fs'
export const source = fileURLToPath(new URL('../.agents/skills/refine-forest/', import.meta.url))
export function schema(name) {
  if (!['decision', 'tile-report', 'validation-report', 'improvement-plan'].includes(name))
    throw Error('Unknown schema')
  return JSON.parse(readFileSync(join(source, 'references', 'schemas', name + '.schema.json'), 'utf8'))
}
function inventory(dir) {
  return readdirSync(dir, { recursive: true })
    .sort()
    .filter((p) => lstatSync(join(dir, p)).isFile())
}
export function install(root, host = 'codex') {
  if (!root || !['codex', 'claude'].includes(host))
    throw Error('Specify a project directory and either codex or claude')
  const base = resolve(root)
  if (!existsSync(base) || !lstatSync(base).isDirectory())
    throw Error('Select an existing project directory')
  const target = join(base, host === 'codex' ? '.agents' : '.claude', 'skills', 'refine-forest')
  for (const path of [dirname(dirname(target)), dirname(target), target]) {
    if (existsSync(path) && (!lstatSync(path).isDirectory() || lstatSync(path).isSymbolicLink()))
      throw Error('Refusing non-directory or linked path ' + path)
  }
  if (existsSync(target)) {
    const src = inventory(source),
      dst = inventory(target)
    if (
      src.length === dst.length &&
      src.every(
        (p, i) => p === dst[i] && readFileSync(join(source, p)).equals(readFileSync(join(target, p))),
      )
    )
      return { target, changed: false }
    throw Error('Existing skill differs. Review local edits or use a clean project. No files changed.')
  }
  mkdirSync(dirname(target), { recursive: true })
  cpSync(source, target, { recursive: true, force: false, errorOnExist: true })
  return { target, changed: true }
}

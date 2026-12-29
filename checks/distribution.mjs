import { readFileSync, readdirSync, lstatSync } from 'node:fs'
import { execFileSync } from 'node:child_process'
import assert from 'node:assert/strict'
import { resolve, dirname, relative } from 'node:path'
import { existsSync } from 'node:fs'
import { schema, source } from '../tools/skill.mjs'

const files = []
function walk(dir) {
  for (const f of readdirSync(dir, { withFileTypes: true })) {
    if (dir === '.' && ['.git', '.local', 'dist', 'node_modules'].includes(f.name)) continue
    const path = (dir === '.' ? '' : dir + '/') + f.name
    if (f.isDirectory()) walk(path)
    else {
      assert(f.isFile(), 'Symbolic or special file ' + path)
      files.push(path)
    }
  }
}
walk('.')
const allowed =
  /^(?:\.gitattributes|\.gitignore|AGENTS\.md|README\.md|LICENSE|package(?:-lock)?\.json|licenses\/[\w.-]+\.txt|\.github\/workflows\/[\w-]+\.yml|docs\/[\w-]+\.md|(?:checks|tests|tools)\/[\w./-]+\.(?:mjs|py)|tests\/fixtures\/englandrpg\.json|\.agents\/skills\/refine-forest\/(?:SKILL\.md|agents\/openai\.yaml|references\/(?:schemas\/[\w-]+\.schema\.json|(?:prompts|workflows)\/[\w-]+\.md)))$/
function validate(name) {
  assert(allowed.test(name), 'Unexpected project or data file ' + name)
  assert(
    !/(^|\/)(src|assets|public|demo\d*|reports?|scenes?|captures|textures|photos|renders|models|targets|recipes|video-output)(\/|$)/i.test(
      name,
    ),
    'Host directory ' + name,
  )
}
for (const name of files) {
  validate(name)
  assert(lstatSync(name).size <= 160000, 'Unexpected payload ' + name)
  const body = readFileSync(name, 'utf8')
  assert(!body.includes('\0'), 'Binary in ' + name)
  if (name.startsWith('tools/') || name.startsWith('.agents/'))
    assert(
      !/DemoForest\d|[Pp]uzzlewood|[Rr]ealistic-[Ff]orest|\.\.\/src\/|reports\/rounds\/\d|data:image\/.+;base64,[a-zA-Z0-9/+]{100}/.test(
        body,
      ),
      'Project data in ' + name,
    )
  if (name.endsWith('.md')) {
    for (const [, link] of body.matchAll(/\]\(([^)]+)\)/g)) {
      if (/^(?:https?:|#)/.test(link)) continue
      const target = resolve(dirname(name), link.split('#')[0])
      assert(
        !relative(process.cwd(), target).startsWith('..') && existsSync(target),
        'Broken link ' + name + ' -> ' + link,
      )
      if (name.startsWith('.agents/'))
        assert(!relative(source, target).startsWith('..'), 'Skill link escapes installation')
    }
  }
}
const required = ['tile-report', 'improvement-plan', 'validation-report', 'decision']
for (const name of required) assert.equal(schema(name).title, name)
const npm = process.env.npm_execpath
assert(npm, 'Use npm run validate')
const [pkg] = JSON.parse(
  execFileSync(process.execPath, [npm, 'pack', '--dry-run', '--json', '--ignore-scripts'], {
    encoding: 'utf8',
  }),
)
const packed = pkg.files.map((f) => f.path)
for (const path of packed) validate(path)
for (const file of files.filter((p) => /^(?:tools|\.agents|licenses)\//.test(p)))
  assert(packed.includes(file), 'Missing packaged file ' + file)
assert(pkg.unpackedSize < 1000000, 'Inspect unexpected package size')
if (process.argv.includes('--history')) {
  const git = (...args) =>
    execFileSync('git', args, { encoding: 'utf8' }).trim().split('\n').filter(Boolean)
  const history = git('log', '--all', '--format=', '--name-only', '--no-renames')
  for (const file of new Set(history)) validate(file)
  for (const file of git('ls-files')) validate(file)
  console.log('Checked tracked files and reachable Git objects.')
}
console.log(
  files.length +
    ' source files, ' +
    packed.length +
    ' package files, ' +
    pkg.unpackedSize +
    ' bytes. Portable links and schemas verified.',
)

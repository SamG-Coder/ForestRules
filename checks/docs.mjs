import { mkdirSync, writeFileSync } from 'node:fs'
// The tools site points to the versioned documentation. No app or scene is built.
const repo = 'https://github.com/SamG-Coder/ForestRules'
mkdirSync('dist', { recursive: true })
writeFileSync(
  'dist/index.html',
  `<!doctype html><html lang="en"><meta charset="utf-8"><title>ForestRules</title><meta name="viewport" content="width=device-width,initial-scale=1"><meta http-equiv="refresh" content="0;url=${repo}#readme"><link rel="canonical" href="${repo}"><main><h1>ForestRules</h1><p><a href="${repo}#readme">Read the installation guide and use the forest analysis skill</a></p></main></html>`,
)

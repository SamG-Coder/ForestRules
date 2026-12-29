import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
export const sha = (bytes) => createHash('sha256').update(bytes).digest('hex')
export function checkRound({ plan, before, after, report, decision, previous = [], tileIds = [] }) {
  assert.equal(plan.round, decision.round, 'Different decision round')
  assert.equal(plan.round, report.round, 'Different comparison round')
  const key = plan.camera,
    tile = key.split('-')[0]
  assert.equal(tile, plan.point.tile, 'Plan targets the wrong tile')
  for (const record of [before, after, report]) assert.equal(record.key, key, 'Mismatched station')
  assert(!previous.some((p) => p.key.split('-')[0] === tile), 'Select a fresh tile')
  assert(!previous.some((p) => p.reference?.sha256 === report.reference.sha256), 'Reused target')
  assert.match(report.reference.sha256, /^[a-f0-9]{64}$/)
  const views = Object.keys(before.views).sort()
  assert(views.includes(key) && views.length > 1, 'Include controls')
  assert.deepEqual(views, Object.keys(after.views).sort(), 'Missing control view')
  for (const id of views) {
    assert(before.views[id].pose && Object.keys(before.views[id].pose).length, 'Missing pose')
    assert.deepEqual(before.views[id].pose, after.views[id].pose, 'Camera drift at ' + id)
  }
  if (tileIds.length)
    assert.deepEqual(
      report.tiles.map((r) => r.tile).sort(),
      tileIds.slice().sort(),
      'Incomplete tile coverage',
    )
  assert(['keep', 'revert'].includes(decision.choice), 'No decision')
  if (decision.choice === 'keep') {
    assert(
      report.eligible && report.checks.length && report.checks.every((c) => c.passed === true),
      'Hard gate failed',
    )
    if (report.warnings.length)
      assert(
        decision.reviewedWarnings === true && decision.regressions.length,
        'Review warnings before promotion',
      )
  }
  return { key, round: plan.round, choice: decision.choice, reference: report.reference }
}
export function budget({ limit, decisions, maxFailures = 2 }) {
  if (!Number.isSafeInteger(limit) || limit < 1 || !Number.isSafeInteger(maxFailures) || maxFailures < 1)
    throw Error('Invalid round limits')
  let misses = 0
  for (const d of decisions) {
    if (!['keep', 'revert'].includes(d.choice)) throw Error('Invalid decision')
    misses = d.choice === 'keep' ? 0 : misses + 1
  }
  const remaining = Math.max(0, limit - decisions.length)
  return { remaining, misses, stop: remaining === 0 || misses >= maxFailures }
}

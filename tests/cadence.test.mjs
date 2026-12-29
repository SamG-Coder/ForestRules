import test from 'node:test'
import assert from 'node:assert/strict'
import { motionStats } from '../tools/video/cadence.mjs'
test('the motion check rejects a stale colour buffer even at constant presentation times', () => {
  const smooth = Array.from({ length: 599 }, (_, i) => 3 + 0.75 * Math.cos(i / 30))
  assert.equal(motionStats(smooth).ok, true)
  // A 60 Hz stream may still hold each source image for five frames.
  const repeated = motionStats(smooth.map((v, i) => (i % 5 === 0 ? v * 4 : 0.03)))
  assert.equal(repeated.ok, false)
  assert.equal(repeated.longestHold, 4)
  assert(repeated.held > 450)
  const single = smooth.slice()
  single[99] = 0.01
  single[100] = 12
  const failure = motionStats(single)
  assert.deepEqual(failure.firstHolds, [100])
  assert.deepEqual(failure.firstJumps, [101])
  assert.equal(failure.ok, false)
  assert.throws(() => motionStats([]))
  assert.throws(() => motionStats([...smooth, NaN]))
})

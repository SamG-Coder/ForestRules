// Check actual motion in continuous shots only. Card holds and cuts are excluded.
// Mean absolute luma differences are a freeze detector, not an optical-flow metric.
import { execFileSync } from 'node:child_process'
import { readFileSync, writeFileSync } from 'node:fs'
import { pathToFileURL } from 'node:url'
import assert from 'node:assert/strict'
const run = (cmd, args) => execFileSync(cmd, args, { windowsHide: true, maxBuffer: 160 * 1024 * 1024 })
const round = (n) => Math.round(10000 * n) / 10000
const quantile = (a, q) => a.slice().sort((l, r) => l - r)[Math.floor((a.length - 1) * q)]

export function motionStats(delta) {
  assert(delta.length > 10 && delta.every((n) => Number.isFinite(n) && n >= 0), 'Invalid movement series')
  const med = quantile(delta, 0.5),
    flat = [],
    jumps = []
  let streak = 0,
    longest = 0
  for (let i = 0; i < delta.length; i++) {
    const local = quantile(delta.slice(Math.max(0, i - 8), i + 9), 0.5)
    if (delta[i] < Math.max(0.12, 0.18 * local)) {
      flat.push(i + 1)
      longest = Math.max(longest, ++streak)
    } else streak = 0
    if (delta[i] > Math.max(1.25, 2.35 * local)) jumps.push(i + 1)
  }
  return {
    pairs: delta.length,
    min: round(Math.min(...delta)),
    p05: round(quantile(delta, 0.05)),
    median: round(med),
    p95: round(quantile(delta, 0.95)),
    max: round(Math.max(...delta)),
    held: flat.length,
    longestHold: longest,
    jumps: jumps.length,
    firstHolds: flat.slice(0, 10),
    firstJumps: jumps.slice(0, 10),
    ok: !flat.length && !jumps.length,
  }
}

export function inspectMotion(
  file,
  { start = 0, frames = 600, fps = 60, crop = 'iw*0.88:ih*0.58:iw*0.06:ih*0.15' } = {},
) {
  // Passthrough prevents FFmpeg from silently inserting duplicate frames.
  const w = 384,
    h = 144,
    stride = w * h
  const raw = run('ffmpeg', [
    '-v',
    'error',
    '-xerror',
    '-threads',
    '4',
    '-ss',
    String(start),
    '-i',
    file,
    '-map',
    '0:v:0',
    '-an',
    '-filter_threads',
    '3',
    '-vf',
    'crop=' + crop + ',scale=' + w + ':' + h + ':flags=area,format=gray',
    '-frames:v',
    String(frames),
    '-fps_mode',
    'passthrough',
    '-f',
    'rawvideo',
    'pipe:1',
  ])
  assert.equal(raw.length, frames * stride, 'Truncated walk at ' + start + ' in ' + file)
  const delta = []
  for (let i = stride; i < raw.length; i += stride) {
    let sum = 0
    for (let k = i; k < i + stride; k++) sum += Math.abs(raw[k] - raw[k - stride])
    delta.push(sum / stride)
  }
  return { start, frames, fps, ...motionStats(delta) }
}

export function inspectTiming(file, frames, fps) {
  const probe = JSON.parse(
    run('ffprobe', [
      '-v',
      'error',
      '-show_entries',
      'stream=codec_type,codec_name,width,height,avg_frame_rate,time_base,duration:packet=pts,duration',
      '-of',
      'json',
      file,
    ]),
  )
  assert.equal(probe.streams.length, 1, 'Expected a silent, single-stream film')
  const s = probe.streams[0]
  assert.deepEqual([s.codec_type, s.codec_name, s.width, s.height], ['video', 'h264', 1920, 1080])
  assert.equal(probe.packets.length, frames, file + ' has missing frames')
  const [num, den] = s.time_base.split('/').map(Number),
    step = den / (num * fps)
  const pts = probe.packets.map((p) => p.pts).sort((a, b) => a - b)
  assert(
    pts.every((v, i) => Math.abs(v - i * step) < 0.55) &&
      probe.packets.every((p) => Math.abs(p.duration - step) < 0.55),
    'Irregular timestamps in ' + file,
  )
  assert(Math.abs(Number(s.duration) - frames / fps) < 0.0001, 'Timeline length mismatch')
  return { fps, frames, duration: frames / fps, uniformPresentation: true }
}

export function inspectSource(dir) {
  const log = JSON.parse(readFileSync(dir + '/walk.json'))
  return log.stats.map((shot) => {
    const { name, frames, fps, path } = shot
    const file = dir + '/' + name + '.mp4'
    inspectTiming(file, frames, fps)
    const draws = path.filter((row) => row[5] > 1).length
    const motion = inspectMotion(file, { frames, fps })
    return { name, draws, ...motion, ok: draws === frames && motion.ok }
  })
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const dir = process.argv[2] || '.local/film60'
  const shots = inspectSource(dir)
  console.table(
    shots.map(({ name, frames, draws, held, longestHold, jumps, min, median, max, ok }) => ({
      name,
      frames,
      draws,
      held,
      longestHold,
      jumps,
      min,
      median,
      max,
      ok,
    })),
  )
  if (process.argv[3]) writeFileSync(process.argv[3], JSON.stringify(shots, null, 2) + '\n')
  if (!shots.length || !shots.every((s) => s.ok)) process.exitCode = 1
}

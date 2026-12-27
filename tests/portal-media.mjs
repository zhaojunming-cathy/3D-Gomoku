// Verify the actual handoff files with the same pinned FFmpeg as the renderer.
import { spawnSync } from 'node:child_process'
import { statSync } from 'node:fs'
import assert from 'node:assert/strict'
import ffmpeg from '@ffmpeg-installer/ffmpeg'
const folder = 'release/crazygames/'
const inspect = (file, size, video = false) => {
  const bytes = statSync(folder + file).size
  assert(bytes > 0 && (!video || bytes < 50_000_000), file + ' size')
  const result = spawnSync(ffmpeg.path, [
    '-hide_banner',
    '-xerror',
    '-i',
    folder + file,
    '-f',
    'null',
    '-',
  ])
  const metadata = result.stderr.toString().split('Stream mapping:')[0]
  assert.equal(result.status, 0, result.stderr.toString().slice(-500))
  assert(metadata.includes(size), file + ' resolution')
  if (video) {
    assert.match(metadata, /Duration: 00:00:(1[5-9]\.\d\d|20\.00),/)
    assert.match(metadata, /Video: h264/)
    assert.match(metadata, /yuv420p/)
    assert(!metadata.includes('Audio:'))
  } else assert.match(metadata, /Video: mjpeg/)
  console.log(file, size, bytes, 'bytes, decoded')
}
const frame = (file, seconds = 0) => {
  const result = spawnSync(ffmpeg.path, [
    '-v',
    'error',
    ...(seconds ? ['-ss', String(seconds)] : []),
    '-i',
    folder + file,
    '-frames:v',
    '1',
    '-vf',
    'scale=64:64:flags=area',
    '-f',
    'rawvideo',
    '-pix_fmt',
    'rgb24',
    '-',
  ])
  assert.equal(result.status, 0)
  assert.equal(result.stdout.length, 64 * 64 * 3)
  return result.stdout
}
const difference = (a, b) => a.reduce((sum, v, i) => sum + Math.abs(v - b[i]), 0) / a.length
inspect('square.jpg', '800x800')
for (const [name, image, video] of [
  ['landscape', '1920x1080', '1920x1080'],
  ['portrait', '800x1200', '1080x1620'],
]) {
  inspect(name + '.jpg', image)
  inspect(name + '.mp4', video, true)
  const poster = frame(name + '.jpg')
  const opening = difference(poster, frame(name + '.mp4'))
  const play = difference(poster, frame(name + '.mp4', 3))
  assert(opening < 8, name + ' opening must show the cover, mean difference ' + opening.toFixed(1))
  assert(play > 20, name + ' gameplay must replace the poster')
  console.log(name, 'silent H.264, cover match and transition to gameplay passed')
}

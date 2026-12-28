import { execFileSync } from 'node:child_process'
import ffmpeg from '@ffmpeg-installer/ffmpeg'
import { Notes } from '../src/notes.ts'

// Sample the original exponential pitch and gain envelopes at build time.
// The native runtime only has to play one clip for a whole chord or fanfare.
const rate = 32000
class Recording extends Notes {
  samples = new Float32Array(rate * 7)
  length = 0
  tone(f, duration = 0.45, volume = 0.1, delay = 0, to = f, type = 'sine') {
    const start = Math.round(delay * rate),
      size = Math.ceil(duration * rate)
    this.length = Math.max(this.length, start + size)
    let phase = 0
    for (let j = 0; j < size; j++) {
      const t = j / rate,
        sweep = Math.min(1, t / (duration * 0.86))
      const value = Math.sin(phase)
      const envelope = t < 0.008 ? t / 0.008 : (duration - t) / (duration - 0.008)
      this.samples[start + j] +=
        0.72 *
        0.00001 *
        (volume / 0.00001) ** envelope *
        (type === 'triangle' ? (Math.asin(value) * 2) / Math.PI : value)
      phase += (Math.PI * 2 * f * (to / f) ** sweep) / rate
    }
  }
}
export function cues(dir) {
  function emit(name, record) {
    const audio = new Recording()
    record(audio)
    execFileSync(
      ffmpeg.path,
      [
        '-loglevel',
        'error',
        '-y',
        '-f',
        'f32le',
        '-ar',
        String(rate),
        '-ac',
        '1',
        '-i',
        'pipe:0',
        '-map_metadata',
        '-1',
        '-b:a',
        '80k',
        dir + '/' + name + '.mp3',
      ],
      { input: Buffer.from(audio.samples.buffer, 0, audio.length * 4) },
    )
  }
  for (let i = 0; i < 5; i++) emit('hi' + i, (s) => s.greeting(i))
  for (const side of [1, 2])
    for (const n of [0, 3, 4, 'block']) emit('land' + side + n, (s) => s.land(side, n, n === 'block'))
  for (const f of new Set(
    [293.66, 329.63, 369.99, 440, 493.88].flatMap((x) => [x, x * 1.5]).concat([659.25, 880]),
  ))
    emit('note' + Math.round(f), (s) => s.pluck(f))
  emit('ink', (s) => s.chatter(false))
  emit('fox', (s) => s.chatter(true))
  emit('undo', (s) => s.tone(356, 0.47, 0.11, 0, 794))
  emit('limit', (s) => s.tone(360, 0.69, 0.14, 0, 184))
  emit('win', (s) => s.win())
}

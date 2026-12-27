import { chromium } from 'playwright-core'
import { pathToFileURL } from 'node:url'
import { spawnSync } from 'node:child_process'
import ffmpeg from '@ffmpeg-installer/ffmpeg'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'

const proof = process.argv.includes('--proof')
const fps = 24,
  duration = 30,
  total = fps * duration
const work = fs.mkdtempSync(path.join(os.tmpdir(), 'yijing-reel-'))
console.log('Frames in', work)
fs.mkdirSync('test-output', { recursive: true })
const browser = await chromium.launch({
  channel: 'chrome',
  headless: true,
  args: ['--enable-unsafe-swiftshader'],
})
try {
  const p = await browser.newPage({
    viewport: proof ? { width: 1280, height: 720 } : { width: 1920, height: 1080 },
  })
  p.on('pageerror', (e) => console.log(e.message))
  await p.addInitScript(() => {
    // Keep every frame at the encoder resolution even during offline capture.
    localStorage.setItem('yijing_options', JSON.stringify({ quality: 2 }))
    let x = 37264
    Math.random = () => (x = (Math.imul(1664525, x) + 1013904223) >>> 0) / 4294967296
  })
  await p.goto(pathToFileURL(process.cwd() + '/dist/test.html').href + '#intro')
  await p.waitForFunction(() => window.game != null, null, { timeout: 40000 })
  await p.locator('#loading').waitFor({ state: 'hidden', timeout: 30000 })
  await p.evaluate(
    ({ fps, duration }) => {
      freeze(true)
      document.body.classList.add('clean')
      // Reusing the actual match state keeps the reel's hands, moves and reactions in sync.
      game.t = 0
      let seed = 21674
      Math.random = () => (seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 4294967296
      game.begin('intro')
      rig.preset('island', undefined, 0)
      rig.go(1.41, 14, 46, game.focus.set(0, -3.38, 0), 0)
      rig.go(0.659, 25, 39.8, game.focus.set(0, -2.59, 0), 2.93)
      game.cinema = true
      game.audio.unlock = () => {}
      const notes = []
      const record = game.audio.tone.bind(game.audio)
      let clock = 0
      game.audio.tone = (frequency, length, volume, delay = 0, ...more) => {
        // Sounds scheduled by the first finish continue three seconds later after the free orbit.
        const held = clock < 302 / fps && clock + delay >= 302 / fps
        notes.push([frequency, length, volume, clock + delay + (held ? 3 : 0), ...more])
      }
      window.tickFrame = (index, capture) => {
        clock = index / fps
        const at = (t) => index === Math.round(t * fps)
        if (at(2.56)) {
          rig.mode = 'hero'
          rig.go(2.468, 9, 11.18, game.focus.set(-3.43, 2.139, 10.41), 0)
          rig.go(2.941, 6.5, 7.66, game.focus.set(-3.43, 3.033, 10.57), 1.54)
        }
        if (at(2.81)) game.hero.tapped = game.t
        if (at(4.01)) {
          rig.mode = 'fox'
          rig.go(-0.64, 8, 12.63, game.focus.set(3.72, 2.24, -9.83), 0)
          rig.go(-0.178, 8, 10.122, game.focus.set(3.83, 2.61, -9.99), 1.63)
        }
        if (at(4.19)) game.tapFox()
        if (at(5.58)) {
          rig.mode = 'close'
          rig.go(0.477, 15, 7.526, game.focus.set(0, 0.71, 0), 0)
          rig.go(-0.245, 20, 7.932, game.focus.set(0.2, 0.59, 0), 2.25)
        }
        if (at(5.73)) game.tap(112)
        if (at(6.11)) game.hover = 130
        if (at(6.68)) game.hover = game.hint
        if (at(6.98)) game.tap(game.hint)
        if (at(7.64)) rig.go(-0.18, 36, 21, game.focus.set(0, 0.08, -0.87), 1.15)
        if (at(10.05)) {
          if (game.hint < 0) throw Error('Missing final move')
          game.tap(game.hint)
        }
        if (index === 302) {
          if (game.winner !== 1 || !game.playingMovie) throw Error('Missing dragon finish')
          game.toggleFreeze()
          rig.go(-0.844, 9.4, 9.702, game.focus.set(-1.998, 3.597, -2.216), 3.014)
        }
        if (index === 374) {
          game.toggleFreeze()
          rig.go(0.044, 14.7, 14.05, game.focus.set(0, 2.88, -0.864), 2.091)
        }
        if (at(18.19)) {
          rig.mode = 'keeper'
          rig.go(0.639, 11, 5.863, game.focus.set(-10.419, -0.582, 6.64), 0)
          rig.go(0.123, 15, 4.89, game.focus.set(-10.436, -0.502, 6.722), 1.886)
        }
        if (at(19.98)) {
          game.begin('rival')
          rig.go(0.14, 32, 17.3, game.focus.set(0, 0.3, -0.63), 0)
        }
        if (at(20.51)) {
          game.tap(110)
          rig.go(-0.22, 31, 19.9, game.focus.set(0, 0.36, -0.82), 1.4)
        }
        if (at(28.223)) {
          rig.mode = 'island'
          game.directing = false
          rig.go(0.39, 26, 39.8, game.focus.set(0, -2.1, 0), 0)
          rig.go(1.006, 18, 46.6, game.focus.set(0, -3.38, 0), 2.117)
        }
        if (!capture) {
          game.update(1 / 30)
          game.update(1 / fps - 1 / 30)
          return null
        }
        advance(1 / fps)
        return renderer.domElement.toDataURL('image/jpeg', 0.95).split(',')[1]
      }
      window.mix = async () => {
        const c = new OfflineAudioContext(1, duration * 44100, 44100)
        const bus = c.createGain()
        bus.gain.value = 0.72
        bus.connect(c.destination)
        game.audio.ctx = c
        game.audio.effects = bus
        game.audio.muted = false
        for (const args of notes) record(...args)
        const raw = (await c.startRendering()).getChannelData(0)
        const buf = new Int16Array(raw.length)
        for (let k = 0; k < raw.length; k++)
          buf[k] = Math.round(Math.min(1, Math.max(-1, raw[k])) * 32767)
        const bytes = new Uint8Array(buf.buffer)
        let s = ''
        for (let k = 0; k < bytes.length; k += 40000)
          s += String.fromCharCode(...bytes.subarray(k, k + 40000))
        return btoa(s)
      }
    },
    { fps, duration },
  )
  for (let i = 0; i < total; i++) {
    const capture = !proof || i % 12 === 0
    const jpeg = await p.evaluate(([i, capture]) => window.tickFrame(i, capture), [i, capture])
    if (jpeg)
      fs.writeFileSync(
        proof
          ? 'test-output/reel' + i / 12 + '.jpg'
          : path.join(work, String(i).padStart(4, '0') + '.jpg'),
        Buffer.from(jpeg, 'base64'),
      )
    if (i % 72 === 0) console.log(i, '/', total)
  }
  const outcome = await p.evaluate(() => ({ winner: game.winner, mode: game.mode }))
  if (outcome.mode !== 'rival' || outcome.winner !== 2) throw Error('Missing phoenix finish')
  if (!proof) {
    const pcm = await p.evaluate(() => window.mix())
    fs.writeFileSync(path.join(work, 'sound.s16'), Buffer.from(pcm, 'base64'))
  }
} finally {
  await browser.close()
}
if (proof) {
  fs.rmdirSync(work)
  process.exit(0)
}
const file = 'test-output/弈境-实机演示.mp4'
const args = [
  '-v',
  'error',
  '-y',
  '-framerate',
  String(fps),
  '-i',
  work + '/%04d.jpg',
  '-f',
  's16le',
  '-ar',
  '44100',
  '-ac',
  '1',
  '-i',
  work + '/sound.s16',
  '-ss',
  '7.5',
  '-i',
  'assets/garden.mp3',
  '-filter_complex',
  '[1:a]volume=1.3[s];[2:a]volume=0.83[m];[s][m]amix=inputs=2:duration=first,volume=8dB,afade=in:d=0.65,afade=out:st=28.7:d=1.3[a]',
  '-map',
  '0:v',
  '-map',
  '[a]',
  '-vf',
  'fade=in:d=0.45,fade=out:st=29.36:d=0.64,format=yuv420p',
  '-c:v',
  'libx264',
  '-crf',
  '20',
  '-preset',
  'veryfast',
  '-threads',
  '3',
  '-movflags',
  '+faststart',
  '-c:a',
  'aac',
  '-b:a',
  '160k',
  file,
]
fs.writeFileSync(work + '/args.json', JSON.stringify(args))
const res = spawnSync(ffmpeg.path, args, { stdio: 'inherit' })
if (res.status !== 0) throw Error('encode')
fs.copyFileSync(file, 'dist/弈境-实机演示.mp4')
console.log(file, fs.statSync(file).size)
fs.rmSync(work, { recursive: true, force: true })

import { chromium } from 'playwright-core'
import { pathToFileURL } from 'node:url'
import { spawnSync } from 'node:child_process'
import ffmpeg from '@ffmpeg-installer/ffmpeg'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'

const fps = 24,
  duration = 30,
  total = fps * duration
const work = fs.mkdtempSync(path.join(os.tmpdir(), 'yijing-reel-'))
console.log('Frames in', work)
const browser = await chromium.launch({
  channel: 'chrome',
  headless: true,
  args: ['--enable-unsafe-swiftshader'],
})
try {
  const p = await browser.newPage({ viewport: { width: 1280, height: 720 } })
  p.on('pageerror', (e) => console.log(e.message))
  await p.addInitScript(() => {
    let x = 37264
    Math.random = () => (x = (Math.imul(1664525, x) + 1013904223) >>> 0) / 4294967296
  })
  await p.goto(pathToFileURL(process.cwd() + '/dist/test.html').href)
  await p.waitForFunction(() => window.game != null, null, { timeout: 40000 })
  await p.locator('#loading').waitFor({ state: 'hidden', timeout: 30000 })
  await p.evaluate(
    ({ fps, duration }) => {
      freeze(true)
      document.body.classList.add('clean')
      game.begin('intro')
      game.rig.preset('home', undefined, 0)
      game.rig.go(-1.1, 18, 30, game.focus.set(0, 1, 0), 0)
      game.rig.go(-0.145, 39, 27.8, game.focus.set(0, 0, -0.6), 3.3)
      game.cinema = true
      game.audio.unlock = () => {}
      const notes = []
      const record = game.audio.tone.bind(game.audio)
      let clock = 0
      game.audio.tone = (frequency, length, volume, delay = 0, ...more) =>
        notes.push([frequency, length, volume, clock + delay, ...more])
      window.tickFrame = (index) => {
        clock = index / fps
        const at = (t) => index === Math.round(t * fps)
        if (at(3.5)) {
          rig.go(-0.61, 10, 13.4, game.focus.set(3.5, 1.91, -9.7), 0)
          rig.go(-0.18, 16, 12.6, game.focus.set(3.5, 2, -9.7), 1.55)
        }
        if (at(3.76)) game.tapFox()
        if (at(5.25)) {
          rig.go(0.61, 13, 7.9, game.focus.set(0, 0.64, 0), 0)
          rig.go(-0.33, 22, 8.23, game.focus.set(0.2, 0.6, 0), 2.5)
        }
        if (at(5.42)) game.tap(112)
        if (at(6.98)) game.tap(game.hint)
        if (at(7.64)) rig.go(-0.18, 36, 21, game.focus.set(0, 0.08, -0.87), 1.15)
        if (at(10.05)) {
          if (game.hint < 0) throw Error('Missing final move')
          game.tap(game.hint)
        }
        if (at(13.125)) {
          game.toggleFreeze()
          rig.go(rig.now.angle + 2.02, 24, 23.48, game.focus.set(0, 2.66, 0), 2.95)
        }
        if (at(16.125)) {
          game.toggleFreeze()
          rig.go(-0.31, 28, 29.6, game.focus.set(0, 2, 0), 2.05)
        }
        if (at(18.19)) rig.preset('home', undefined, 1.26)
        if (at(19.98)) {
          game.begin('rival')
          rig.go(0.14, 32, 17.3, game.focus.set(0, 0.3, -0.63), 0)
        }
        if (at(20.51)) {
          game.tap(110)
          rig.go(-0.22, 31, 19.9, game.focus.set(0, 0.36, -0.82), 1.4)
        }
        advance(1 / fps)
        return renderer.domElement.toDataURL('image/jpeg', 0.938).split(',')[1]
      }
      window.mix = async () => {
        const c = new OfflineAudioContext(1, duration * 44100, 44100)
        const bus = c.createGain()
        bus.gain.value = 0.72
        bus.connect(c.destination)
        game.audio.ctx = c
        game.audio.effects = bus
        game.audio.muted = false
        for (const args of notes) {
          if (args[3] >= 13.125 && args[3] < 16.125) args[3] += 3
          record(...args)
        }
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
    const jpeg = await p.evaluate((i) => window.tickFrame(i), i)
    fs.writeFileSync(path.join(work, String(i).padStart(4, '0') + '.jpg'), Buffer.from(jpeg, 'base64'))
    if (i % 72 === 0) console.log(i, '/', total)
  }
  const pcm = await p.evaluate(() => window.mix())
  fs.writeFileSync(path.join(work, 'sound.s16'), Buffer.from(pcm, 'base64'))
} finally {
  await browser.close()
}
const file = 'test-output/弈境-实机演示.mp4'
fs.mkdirSync('test-output', { recursive: true })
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

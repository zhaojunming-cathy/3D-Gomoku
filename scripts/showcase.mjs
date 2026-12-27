// Render the current game and HUD, including the real campaign, variants,
// in-game sound cues and title animation. No interface is composited on top.
import { chromium } from 'playwright-core'
import { pathToFileURL } from 'node:url'
import { spawnSync } from 'node:child_process'
import ffmpeg from '@ffmpeg-installer/ffmpeg'
import fs from 'node:fs'
import { resolve, join } from 'node:path'
import { tmpdir } from 'node:os'
import assert from 'node:assert/strict'

const proof = process.argv.includes('--proof')
const fps = 30,
  duration = 38
const dir = proof ? 'test-output/showcase' : fs.mkdtempSync(join(tmpdir(), 'yijing-game-'))
fs.mkdirSync(dir, { recursive: true })
console.log('Frames in', dir)
const browser = await chromium.launch({
  channel: 'chrome',
  headless: true,
  args: ['--enable-unsafe-swiftshader'],
})
try {
  const page = await browser.newPage({ viewport: { width: 1600, height: 900 }, deviceScaleFactor: 1 })
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text())
  })
  await page.addInitScript(() => {
    localStorage.setItem('yijing_options', JSON.stringify({ movie: true, eco: false }))
    let n = 71864
    Math.random = () => (n = (Math.imul(1664525, n) + 1013904223) >>> 0) / 4294967296
  })
  await page.goto(pathToFileURL(resolve('dist/test.html')).href)
  await page.waitForFunction(() => window.game, null, { timeout: 60000 })
  await page.addStyleTag({ content: '*{transition:none!important}' })
  await page.evaluate(async (fps) => {
    freeze(true)
    await document.fonts.ready
    const q = (s) => document.querySelector(s)
    const click = (s) => {
      const b = q(s)
      if (!b || b.disabled || !b.getClientRects().length)
        throw Error('Inactive button ' + s + ' at ' + clock)
      b.click()
    }
    const notes = [],
      cue = game.audio.tone.bind(game.audio)
    game.audio.unlock = () => {}
    let clock = 0
    game.audio.tone = (frequency, length, volume, delay = 0, ...tail) =>
      notes.push([frequency, length, volume, clock + delay, ...tail])
    const chapter = (n) => {
      hall.enter({ mode: 'puzzle', key: n, side: 1, fox: Math.floor(n / 12) })
      rig.preset('home', undefined, 0)
      rig.go(-0.035, 38.5, 28.8, rig.now.target.clone(), 2.2)
    }
    // Drive CSS time and physical simulation time from the same clock,
    // even if the machine needs longer than one frame to capture an image.
    const times = new WeakMap()
    window.drawTake = async (index, capture) => {
      clock = index / fps
      const at = (t) => index === Math.round(t * fps)
      if (at(2.4)) click('#map')
      if (at(3.7)) click('#nextBook')
      if (at(4.66)) click('#priorBook')
      if (at(5.26)) click('#playStudy')
      if (at(6.59)) game.hover = game.hint
      if (at(6.95)) game.tap(game.hint)
      if (at(8.98)) game.hover = game.hint
      if (at(9.45)) {
        if (game.hint < 0) throw Error('Missing second hint')
        game.tap(game.hint)
      }
      if (at(17.32)) click('#review')
      if (at(17.93)) click('#earlier')
      if (at(18.56)) click('#earlier')
      if (at(19.16)) click('#later')
      if (at(19.72)) click('#later')
      if (at(20.28)) {
        click('#cancel')
        click('#resultsList')
      }
      if (at(20.98)) click('#nextBook')
      if (at(21.64)) click('#playStudy')
      if (at(22.3)) click('#hint')
      if (at(22.96)) {
        rig.preset('fox', undefined, 0.92)
      }
      if (at(24.45)) chapter(25)
      if (at(25.08)) game.tap(game.suggestion())
      if (at(26.88)) chapter(37)
      if (at(27.4)) click('#hint')
      if (at(28)) game.tap(game.hint)
      if (at(29.35)) {
        // Start a separate take at the menu for free play.
        hall.home()
        click('#new')
        click('#opponents button:nth-child(4)')
      }
      if (at(30.48)) click('#opponents button:nth-child(5)')
      if (at(31.68)) {
        click('[data-mode=game]')
        if (hall.panel === 'reset') click('#proceed')
        rig.preset('home', undefined, 0)
      }
      if (at(32.68)) game.tap(112)
      if (at(33.7)) rig.preset('fox', undefined, 0.93)
      if (at(34.99)) game.tapFox()
      if (at(36.19)) hall.home()
      if (hall.active && environment.index !== environment.choice) {
        for (let k = 0; k < 240 && environment.index !== environment.choice; k++)
          await new Promise((resolve) => requestAnimationFrame(resolve))
        if (environment.index !== environment.choice) throw Error('Scene failed')
      }
      if (game.phase === 'thinking' && game.intent < 0) {
        for (let k = 0; k < 240 && game.intent < 0; k++)
          await new Promise((resolve) => requestAnimationFrame(resolve))
      }
      if (!hall.atTitle && !hall.dialog.open) {
        if (capture) advance(1 / fps)
        else game.update(1 / fps)
      }
      for (const animation of document.getAnimations()) {
        if (!times.has(animation)) {
          times.set(animation, clock)
          animation.pause()
        }
        animation.currentTime = (clock - times.get(animation)) * 1000
      }
      if (at(16.5) && hall.journal.stars[0] !== 3) throw Error('First study was not solved')
      if (
        at(35.6) &&
        !(
          game.mode === 'game' &&
          game.difficulty === 4 &&
          environment.index === 4 &&
          game.moves.length === 2
        )
      )
        throw Error('Missing master reply')
    }
    window.renderCues = async (duration) => {
      const ctx = new OfflineAudioContext(1, duration * 44100, 44100)
      const bus = ctx.createGain()
      bus.gain.value = 0.72
      bus.connect(ctx.destination)
      game.audio.ctx = ctx
      game.audio.effects = bus
      game.audio.muted = false
      for (const args of notes) cue(...args)
      const track = (await ctx.startRendering()).getChannelData(0)
      const pcm = Int16Array.from(track, (x) => Math.round(Math.min(1, Math.max(-1, x)) * 32767))
      const bytes = new Uint8Array(pcm.buffer)
      let s = ''
      for (let k = 0; k < bytes.length; k += 40000)
        s += String.fromCharCode(...bytes.subarray(k, k + 40000))
      return btoa(s)
    }
  }, fps)
  await page.mouse.click(810, 20)
  const file = (n) => join(dir, String(n).padStart(4, '0') + '.jpg')
  for (let i = 0; i < fps * duration; i++) {
    const capture = !proof || i % 15 === 0
    await page.evaluate(([n, show]) => window.drawTake(n, show), [i, capture])
    if (capture) await page.screenshot({ path: file(i), type: 'jpeg', quality: 94, timeout: 20000 })
    if (i % (fps * 4) === 0) console.log(i / fps, 's /', duration)
  }
  assert.deepEqual(errors, [])
  if (!proof)
    fs.writeFileSync(
      join(dir, 'music.s16'),
      Buffer.from(await page.evaluate((d) => window.renderCues(d), duration), 'base64'),
    )
} finally {
  await browser.close()
}
if (!proof) {
  const out = 'test-output/journey.mp4'
  const args = [
    '-v',
    'error',
    '-y',
    '-framerate',
    String(fps),
    '-i',
    join(dir, '%04d.jpg'),
    '-f',
    's16le',
    '-ar',
    '44100',
    '-ac',
    '1',
    '-i',
    join(dir, 'music.s16'),
    '-ss',
    '2',
    '-i',
    'assets/garden.mp3',
    '-filter_complex',
    '[1:a]volume=1.2[s];[2:a]volume=0.85[m];[s][m]amix=inputs=2:duration=first,volume=6dB,alimiter=limit=0.94,afade=in:d=0.35,afade=out:st=36.3:d=1.6[a]',
    '-map',
    '0:v',
    '-map',
    '[a]',
    '-vf',
    'fade=in:d=0.25,fade=out:st=37.45:d=0.55,format=yuv420p',
    '-c:v',
    'libx264',
    '-crf',
    '19',
    '-preset',
    'fast',
    '-threads',
    '4',
    '-movflags',
    '+faststart',
    '-c:a',
    'aac',
    '-b:a',
    '160k',
    out,
  ]
  const result = spawnSync(ffmpeg.path, args, { stdio: 'inherit' })
  if (result.status !== 0) throw Error('Could not encode showcase')
  fs.copyFileSync(out, 'dist/弈境-五境棋途.mp4')
  fs.copyFileSync(join(dir, '0045.jpg'), 'dist/弈境-主庭.jpg')
  fs.copyFileSync(join(dir, '0975.jpg'), 'dist/弈境-星河月海.jpg')
  fs.rmSync(dir, { recursive: true, force: true })
  console.log('Exported', out, fs.statSync(out).size, 'bytes')
}

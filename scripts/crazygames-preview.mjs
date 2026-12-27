// Render the two real puzzle finishes at game speed. Portrait uses its own
// camera framing rather than cropping the landscape footage.
import { chromium } from 'playwright-core'
import { pathToFileURL } from 'node:url'
import { spawnSync } from 'node:child_process'
import ffmpeg from '@ffmpeg-installer/ffmpeg'
import fs from 'node:fs'
import path from 'node:path'
import os from 'node:os'

const proof = process.argv.includes('--proof')
const folder = 'release/crazygames'
const fps = 24,
  frames = 19 * fps
fs.mkdirSync(folder, { recursive: true })
fs.mkdirSync('test-output', { recursive: true })
const browser = await chromium.launch({ channel: 'chrome', args: ['--enable-unsafe-swiftshader'] })
try {
  for (const [format, width, height] of [
    ['landscape', 1920, 1080],
    ['portrait', 1080, 1620],
  ]) {
    const work = fs.mkdtempSync(path.join(os.tmpdir(), 'foxfire-'))
    const page = await browser.newPage({ locale: 'en-US', viewport: { width, height } })
    await page.addInitScript(() => {
      localStorage.setItem('yijing_options', '{"mute":true,"movie":true,"eco":false}')
      let seed = 17601
      Math.random = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296
    })
    await page.goto(pathToFileURL(process.cwd() + '/dist/test.html').href + '#play')
    await page.waitForFunction(() => window.game && window.hall && hall.active, null, { timeout: 60000 })
    await page.evaluate(
      async ({ fps, width, height }) => {
        freeze(true)
        document.body.classList.add('clean')
        renderer.setDrawingBufferSize(width, height, 1)
        const fit = width < height ? 1.36 : 1
        const go = (angle, pitch, distance, x, y, z, time = 0) =>
          rig.go(angle, pitch, distance * fit, game.focus.set(x, y, z), time)
        const shot = (level) => {
          game.start({ mode: 'puzzle', key: level, fox: 0, side: 1 })
          game.cinema = true
        }
        shot(0)
        window.capture = async (index, grab) => {
          const at = (s) => index === Math.round(s * fps)
          if (at(0)) {
            go(-0.57, 10, 11.9, 3.8, 2.2, -9.86)
            go(-0.17, 9, 10.15, 3.77, 2.54, -9.93, 1.6)
          }
          if (at(0.24)) game.tapFox()
          if (at(1.54)) {
            go(0.43, 24, 9.7, 0, 0.45, 0)
            go(-0.12, 36, 15.2, 0.25, 0.2, -0.38, 2.96)
          }
          if (at(2.12)) game.hover = game.hint
          if (at(2.48)) game.tap(game.hint)
          if (at(5.15)) {
            if (game.hint < 0) throw Error('Opening response missing')
            game.tap(game.hint)
          }
          if (at(10.48)) {
            if (game.winner !== 1) throw Error('Dragon finish missing')
            await environment.select(4)
            shot(3)
            go(-0.46, 36, 25, 0, 0, -0.5)
            go(-0.04, 48, 15.9, 0, 0, -1.2, 1.98)
          }
          if (at(11.72)) game.hover = game.suggestion()
          if (at(12.49)) game.tap(game.suggestion())
          if (at(17.6)) {
            if (game.winner !== 2) throw Error('Phoenix finish missing')
            game.directing = false
            go(0.4, 24, 38.8, 0, -2.35, 0)
            go(0.9, 20, 45.5, 0, -3.25, 0, 1.52)
          }
          if (!grab) {
            game.update(1 / 30)
            game.update(1 / fps - 1 / 30)
            return
          }
          advance(1 / fps)
          return renderer.domElement.toDataURL('image/jpeg', 0.96).split(',')[1]
        }
      },
      { fps, width, height },
    )
    for (let i = 0; i < frames; i++) {
      const jpg = await page.evaluate(
        ([i, capture]) => window.capture(i, capture),
        [i, !proof || i % fps === 0],
      )
      if (jpg)
        fs.writeFileSync(
          path.join(work, String(proof ? i / fps : i).padStart(4, '0') + '.jpg'),
          Buffer.from(jpg, 'base64'),
        )
      if (i % 96 === 0) console.log(format, i, frames)
    }
    await page.close()
    const out = proof
      ? [
          '-vf',
          'scale=' + (format === 'portrait' ? 130 : 260) + ':-2,tile=5x4',
          '-frames:v',
          '1',
          'test-output/' + format + '.jpg',
        ]
      : [
          // Match the cover at hover time and dissolve into the actual
          // game camera. The game runs at normal speed under the dissolve.
          '-loop',
          '1',
          '-framerate',
          String(fps),
          '-t',
          '0.4',
          '-i',
          folder + '/' + format + '.jpg',
          '-filter_complex',
          // Convert both JPEG streams to the same range before overlaying.
          '[0:v]scale=iw:ih:in_range=full:out_range=limited,format=yuv420p[game];' +
            `[1:v]scale=${width}:${height}:flags=lanczos:in_range=full:out_range=limited,setsar=1,` +
            'format=yuva420p,fade=t=out:st=0.083:d=0.25:alpha=1[cover];' +
            '[game][cover]overlay=eof_action=pass:repeatlast=0[video]',
          '-map',
          '[video]',
          '-an',
          '-pix_fmt',
          'yuv420p',
          '-c:v',
          'libx264',
          '-threads',
          '4',
          '-crf',
          '17',
          '-movflags',
          '+faststart',
          folder + '/' + format + '.mp4',
        ]
    const encoded = spawnSync(
      ffmpeg.path,
      ['-loglevel', 'error', '-y', '-framerate', String(fps), '-i', work + '/%04d.jpg', ...out],
      { stdio: 'inherit' },
    )
    if (encoded.status) throw Error('Encoding failed')
    fs.rmSync(work, { recursive: true, force: true })
  }
} finally {
  await browser.close()
}

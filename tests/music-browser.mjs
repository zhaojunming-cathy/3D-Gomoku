// Exercise the actual release bundles. Observe buffer starts in the browser,
// without exposing any game state or playback controls in the public build.
import assert from 'node:assert/strict'
import { pathToFileURL } from 'node:url'
import { chromium, firefox, webkit } from 'playwright-core'
import { publicGame } from '../src/room-config.ts'

const engine = { chromium, firefox, webkit }[process.env.TEST_ENGINE || 'chromium']
const browser = await engine.launch(
  engine === chromium ? { channel: 'chrome', args: ['--enable-unsafe-swiftshader'] } : {},
)
const live = !!process.env.PAGES_LIVE
const hosted = live ? publicGame : 'https://game.test/3D-Gomoku/'
const offline = pathToFileURL(process.cwd() + '/dist/弈境.html').href
const errors = []
const duration = [66.667, 81, 104, 96, 96, 120]
async function open(url, options, short = false) {
  const p = await browser.newPage({ locale: 'zh-CN', viewport: { width: 390, height: 844 } })
  const downloads = []
  p.setDefaultTimeout(18000)
  p.on('pageerror', (error) => errors.push(error.message))
  p.on('request', (r) => {
    if (!/^https?:/.test(r.url())) return
    if (url === offline || !r.url().startsWith(hosted)) errors.push('Unexpected remote request')
    const track = r.url().match(/\/music(\d)-[a-f0-9]+\.mp3$/)
    if (track) downloads.push(Number(track[1]))
  })
  if (!live && url === hosted)
    await p.route(hosted + '**', (route) => {
      const path = route.request().url().slice(hosted.length)
      if (!path)
        return route.fulfill({ path: 'dist/web/index.html', contentType: 'text/html; charset=utf-8' })
      if (/^res\/[a-z0-9]+-[a-z0-9]+\.(js|yj|webp|mp3)$/i.test(path))
        return route.fulfill({ path: 'dist/web/' + path })
      return route.abort()
    })
  await p.addInitScript(
    ([options, short]) => {
      if (!localStorage.getItem('yijing_options'))
        localStorage.setItem('yijing_options', JSON.stringify({ movie: false, eco: true, ...options }))
      window.starts = []
      window.voices = 0
      const start = AudioBufferSourceNode.prototype.start
      AudioBufferSourceNode.prototype.start = function (...args) {
        window.audio = this.context
        window.starts.push([this.buffer.duration, args[1], this.loop, this.buffer.numberOfChannels])
        window.voices++
        this.addEventListener('ended', () => window.voices--)
        return start.apply(this, args)
      }
      if (short) {
        // Shorten only the offline test's buffers, so the real playlist reaches
        // its next piece promptly without changing the game's timing code.
        const decode = AudioContext.prototype.decodeAudioData
        AudioContext.prototype.decodeAudioData = async function (data) {
          const b = await decode.call(this, data)
          const snippet = this.createBuffer(2, 3 * b.sampleRate, b.sampleRate)
          for (let i = 0; i < 2; i++)
            snippet.copyToChannel(b.getChannelData(i).subarray(0, snippet.length), i)
          return snippet
        }
      }
    },
    [options, short],
  )
  await p.goto(url, { waitUntil: 'domcontentloaded', timeout: 70000 })
  const ready = () => p.locator('#loading').waitFor({ state: 'hidden', timeout: 60000 })
  await ready()
  const click = (sel) => p.locator(sel).click()
  const start = (i) => p.waitForFunction((i) => window.starts.length >= i, i, { timeout: 30000 })
  const count = () => p.evaluate(() => window.starts.length)
  const track = (i) => p.locator('#tracks button').nth(i)
  const active = (i) =>
    p.locator('#tracks button.playing:nth-child(' + (i + 1) + ')').waitFor({ timeout: 30000 })
  const mode = (name) => click('#musicModes [data-mode="' + name + '"]')
  const saved = () => p.evaluate(() => JSON.parse(localStorage.yijing_options))
  return { p, ready, click, start, count, downloads, track, active, mode, saved }
}

try {
  const { p, ready, click, start, count, downloads, track, active, mode, saved } = await open(hosted, {})
  assert.deepEqual(downloads, [])
  await click('#preferences')
  await click('#openScore')
  await active(0)
  assert.deepEqual(downloads, [0])
  assert.equal(await p.locator('#tracks button').count(), 6)
  assert.equal(await p.locator('#musicModes [aria-pressed=true]').innerText(), '跟随场景')
  await p.locator('#musicVolume').focus()
  await p.keyboard.press('ArrowLeft')
  assert.equal((await saved()).volume, 59)
  await click('#scorePlay')
  assert.equal((await saved()).music, false)
  assert.equal((await saved()).sfx, true)
  await p.waitForFunction(() => !window.voices)
  await click('#scorePlay')
  await active(0)
  assert((await p.evaluate(() => window.starts.at(-1)[1])) > 0)
  assert.deepEqual(downloads, [0])
  await click('#cancel')
  await click('#pair')
  await start(3)
  assert.deepEqual(downloads, [0, 1])
  const land = async (i) => {
    await click('#scenery')
    await p.locator('#landscapes button').nth(i).click()
    await p.locator('#scenery[aria-busy=true]').waitFor({ state: 'hidden' })
  }
  for (const i of [1, 2, 3, 4]) {
    await land(i)
    await start(i + 3)
  }
  assert.deepEqual(downloads, [0, 1, 2, 3, 4, 5])
  const started = await p.evaluate(() => window.starts)
  assert.equal(started.length, 7)
  for (const [i, [length, , loop, channels]] of started.slice(1).entries()) {
    assert(Math.abs(length - duration[i]) < 0.1)
    assert(loop && channels === 2)
  }
  await land(4)
  await click('#settings')
  await click('#options')
  await click('#openScore')
  await active(5)
  assert.equal(await count(), 7, 'Same scene must keep playing')
  await track(2).click()
  await active(2)
  assert.equal((await saved()).musicMode, 'single')
  assert.equal((await saved()).track, 2)
  await click('#cancel')
  await land(2)
  await click('#settings')
  await click('#quit')
  await click('#preferences')
  await click('#openScore')
  await active(2)
  assert.equal(await count(), 8, 'Single mode survives a map change and returning home')
  await mode('scene')
  await active(0)
  await p.waitForFunction(() => window.voices === 1)
  await p.evaluate(() => {
    Object.defineProperty(document, 'hidden', { value: true, configurable: true })
    document.dispatchEvent(new Event('visibilitychange'))
  })
  await p.waitForFunction(() => window.audio.state === 'suspended')
  await p.evaluate(() => {
    delete document.hidden
    document.dispatchEvent(new Event('visibilitychange'))
  })
  await active(0)
  await p.waitForFunction(() => window.audio.state === 'running' && window.voices === 1)
  assert((await p.evaluate(() => window.starts.at(-1)[1])) > 0)
  assert.deepEqual(downloads, [0, 1, 2, 3, 4, 5], 'No repeat downloads')
  await track(3).click()
  await active(3)
  await p.reload()
  await ready()
  assert.equal(await count(), 0)
  await click('#preferences')
  await click('#openScore')
  await active(3)
  assert.equal(await p.locator('#volumeValue').innerText(), '59%')
  assert.equal(await p.locator('#musicModes [aria-pressed=true]').innerText(), '单曲循环')
  await p.locator('#musicVolume').focus()
  await p.keyboard.press('Home')
  await p.waitForFunction(() => !window.voices)
  assert.equal((await saved()).volume, 0)
  await track(5).click()
  assert.equal(await count(), 1)
  await click('#scorePlay')
  await active(5)
  assert.equal((await saved()).volume, 60)
  await p.close()
  console.log(
    engine.name(),
    live ? 'Pages' : 'static',
    'all six scene themes, pause, resume, volume, single and cache OK',
  )

  if (!live) {
    const file = await open(offline, { musicMode: 'list', track: 5, mute: true }, true)
    await file.click('#preferences')
    await file.click('#openScore')
    assert.equal(await file.count(), 0)
    await file.click('#scorePlay')
    await file.active(5)
    await file.active(0)
    await file.active(1)
    await file.mode('single')
    await file.p.waitForFunction(() => window.voices === 1)
    assert.equal(await file.count(), 3)
    assert.deepEqual(file.downloads, [])
    await file.p.close()
    const f = await open(hosted, { music: false })
    await f.click('#preferences')
    await f.click('#openScore')
    await f.track(3).click()
    await f.track(0).click()
    assert.deepEqual(f.downloads, [])
    await f.click('#scorePlay')
    await f.active(0)
    await f.p.route('**/music2-*.mp3', (r) => r.fulfill({ status: 503, body: '' }), { times: 1 })
    await f.track(2).click()
    await f.p.locator('#musicIssue').waitFor()
    assert.equal(await f.count(), 1)
    assert.equal(await f.p.evaluate(() => window.voices), 1)
    await f.track(2).click()
    await f.active(2)
    assert.equal(await f.p.locator('#musicIssue').isVisible(), false)
    await f.p.locator('#tracks button').evaluateAll((buttons) => {
      for (const i of [1, 3, 4, 1, 3, 5]) buttons[i].click()
    })
    await f.active(5)
    assert.deepEqual(f.downloads, [0, 2, 2, 5])
    await f.mode('scene')
    await f.active(0)
    await f.click('#cancel')
    await f.click('#pair')
    await f.start(5)
    await f.p.route('**/scape3-*.webp', (r) => r.abort())
    await f.click('#scenery')
    await f.p.locator('#landscapes button').nth(3).click()
    await f.p.locator('#scenery[aria-busy=true]').waitFor({ state: 'hidden' })
    await f.click('#settings')
    await f.click('#options')
    await f.click('#openScore')
    await f.active(1)
    await f.mode('list')
    await f.p.route('**/music4-*.mp3', (r) =>
      r.fulfill({ body: 'broken mp3', contentType: 'audio/mpeg' }),
    )
    await f.track(4).click()
    await f.p.locator('#musicIssue').waitFor()
    await f.active(5)
    assert.equal(await f.p.locator('#musicIssue').isVisible(), false)
    assert.equal((await f.saved()).musicMode, 'list')
    await f.p.close()
    console.log(
      engine.name(),
      'offline playlist, mute, failed track, retry, quick selection and landscape fallback OK',
    )
  }
  assert.deepEqual(errors, [])
} finally {
  await browser.close()
}

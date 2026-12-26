// Time the published file from pointer input to the result panel. Uses only
// the visible controls and a rAF sampler, including the first shader draws.
import { chromium } from 'playwright-core'
import { pathToFileURL } from 'node:url'
import { resolve } from 'node:path'
import assert from 'node:assert/strict'

const width = 1280,
  height = 800
const file = resolve(process.argv[2] || 'dist/弈境.html')
const browser = await chromium.launch({
  channel: 'chrome',
  headless: true,
  args: ['--enable-unsafe-swiftshader', '--disable-background-timer-throttling'],
})
try {
  const p = await browser.newPage({
    viewport: { width, height },
    deviceScaleFactor: 2,
    reducedMotion: 'no-preference',
  })
  p.on('pageerror', (e) => {
    console.error(e)
    process.exitCode = 1
  })
  await p.addInitScript(() =>
    localStorage.setItem('yijing_options', JSON.stringify({ mute: true, movie: true })),
  )
  await p.goto(pathToFileURL(file).href)
  await p.locator('#loading').waitFor({ state: 'hidden', timeout: 60000 })
  assert.equal(await p.evaluate(() => typeof window.game), 'undefined')
  // The top-down camera sees a 15x15 board at 40 degrees vertical FOV.
  const click = (column) =>
    p.mouse.click(width / 2 + (column * height) / (2 * 25.3 * Math.tan(Math.PI / 9)), height / 2)
  for (const mode of ['intro', 'rival']) {
    if (mode === 'rival') {
      await p.locator('#demo').click()
      await p.locator('[data-mode=rival]').click()
    }
    await p.keyboard.press('2')
    await p.waitForTimeout(3200)
    await p.evaluate(() => {
      const all = [],
        movie = []
      window.timing = { all, movie }
      let last
      function frame(t) {
        const on = document.body.classList.contains('movie')
        if (last !== undefined) {
          all.push(t - last)
          if (on) movie.push(t - last)
        }
        last = t
        if (!document.querySelector('#result').hidden) {
          window.timing.done = true
          return
        }
        requestAnimationFrame(frame)
      }
      requestAnimationFrame(frame)
    })
    if (mode === 'intro') {
      await click(2)
      await p.waitForFunction(
        () =>
          document.querySelector('#moves').textContent.includes('14 手') &&
          document.querySelector('#turn b').textContent.includes('轮到你'),
      )
      await click(-2)
      if ((await p.locator('#moves').textContent()).includes('14 手')) await click(3)
    } else await click(-2)
    await p.waitForFunction(() => window.timing.done, undefined, { timeout: 40000 })
    const result = await p.locator('#result strong').textContent()
    assert.equal(result, mode === 'intro' ? '墨灵胜' : '玉兔胜')
    const { all, movie } = await p.evaluate(() => window.timing)
    assert(movie.length > 20)
    const stats = (a) => {
      const sorted = a.slice().sort((x, y) => x - y)
      return {
        fps: +((1000 * a.length) / a.reduce((x, y) => x + y)).toFixed(1),
        p95: +sorted[Math.floor(0.95 * (a.length - 1))].toFixed(1),
        max: +sorted.at(-1).toFixed(1),
        over58ms: a.filter((t) => t > 58).length,
      }
    }
    console.log(JSON.stringify({ mode, result, all: stats(all), movie: stats(movie) }))
  }
} finally {
  await browser.close()
}

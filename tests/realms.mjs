// Measure the five actual play environments on the same device and position.
import { chromium } from 'playwright-core'
import { pathToFileURL } from 'node:url'
import { resolve } from 'node:path'
import assert from 'node:assert/strict'
const browser = await chromium.launch({
  channel: 'chrome',
  headless: true,
  args: ['--enable-unsafe-swiftshader', '--disable-background-timer-throttling'],
})
try {
  const errors = []
  const page = await browser.newPage({ viewport: { width: 1280, height: 800 }, deviceScaleFactor: 2 })
  page.on('pageerror', (e) => errors.push(e.message))
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text())
  })
  await page.addInitScript(() => localStorage.setItem('yijing_options', '{"mute":true}'))
  await page.goto(pathToFileURL(resolve('dist/test.html')).href + '#play')
  await page.waitForFunction(() => window.game, null, { timeout: 50000 })
  console.log('Chrome', browser.version())
  const stats = []
  for (let i = 0; i < 5; i++) {
    await page.locator('#scenery').click()
    const button = page.locator('#landscapes button').nth(i)
    const name = await button.innerText()
    await button.click()
    await page.waitForFunction((n) => environment.index === n, i)
    await page.waitForTimeout(2300)
    const frames = await page.evaluate(async () => {
      const start = performance.now()
      const dt = []
      let last
      await new Promise((resolve) => {
        function loop(time) {
          if (last) dt.push(time - last)
          last = time
          if (time - start < 3500) requestAnimationFrame(loop)
          else resolve()
        }
        requestAnimationFrame(loop)
      })
      dt.sort((a, b) => a - b)
      const { memory, render, programs } = renderer.info
      return {
        fps: +((1000 * dt.length) / dt.reduce((a, b) => a + b, 0)).toFixed(1),
        p95: +dt[Math.floor(dt.length * 0.95)].toFixed(1),
        ...memory,
        programs: programs.length,
        triangles: render.triangles,
        pixels: [renderer.domElement.width, renderer.domElement.height],
      }
    })
    console.log(name, JSON.stringify(frames))
    stats.push(frames)
  }
  const result = await page.evaluate(async () => {
    freeze(true)
    const snapshot = () => ({ ...renderer.info.memory, programs: renderer.info.programs.length })
    const samples = []
    // Race two requests, then end on the hand-built original cloudscape.
    await Promise.all([environment.select(1), environment.select(2), environment.select(0)])
    if (environment.index !== 0 || environment.choice !== 0) throw Error('Stale panorama')
    for (let pass = 0; pass < 5; pass++) {
      for (const id of [1, 2, 3, 4, 0]) {
        await environment.select(id)
        advance(0.11)
        if (environment.index !== id || game.moves.length !== game.base)
          throw Error('Scene or game mutated')
      }
      samples.push(snapshot())
    }
    return samples
  })
  assert.deepEqual(result.at(-1), result[1])
  assert.deepEqual(errors, [])
  console.log('Repeated changes', JSON.stringify(result))
} finally {
  await browser.close()
}

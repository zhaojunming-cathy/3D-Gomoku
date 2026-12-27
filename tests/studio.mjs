import { chromium } from 'playwright-core'
import { pathToFileURL } from 'node:url'
import assert from 'node:assert/strict'
import fs from 'node:fs'
fs.mkdirSync('test-output', { recursive: true })
const b = await chromium.launch({
  channel: 'chrome',
  headless: true,
  args: ['--enable-unsafe-swiftshader'],
})
try {
  const p = await b.newPage({ locale: 'zh-CN', viewport: { width: 1200, height: 800 } })
  const errors = []
  p.on('pageerror', (e) => {
    errors.push(e.message)
    console.error(e.message)
  })
  p.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text())
  })
  await p.goto(pathToFileURL(process.cwd() + '/dist/test.html').href + '#intro')
  await p.locator('#loading').waitFor({ state: 'hidden', timeout: 40000 })
  await p.evaluate(() => {
    freeze(true)
    game.audio.muted = true
    advance(0.64)
  })
  const state = () => p.evaluate(() => [game.t, game.phase, game.moves.join(',')])
  const tick = () => p.evaluate(() => advance(0.14))
  const pos = await state()
  await p.keyboard.press('g')
  assert.equal(await p.locator('#collection').isVisible(), true)
  const items = p.locator('#catalogue .items button')
  assert.equal(await items.count(), 20)
  const frames = new Set()
  const shot = async (i) => p.screenshot({ path: 'test-output/studio' + i + '.jpg', quality: 91 })
  for (let i = 0; i < 20; i++) {
    const n = await items.nth(i).textContent()
    await items.nth(i).click()
    await tick()
    assert.equal(await p.locator('#itemName').textContent(), n)
    const info = await p.evaluate(() => renderer.info.render)
    assert(info.triangles > 1500 && info.triangles < 240000)
    frames.add(info.triangles)
    if (process.argv.includes('--all') || [0, 3, 4, 5, 6, 13, 15].includes(i)) await shot(i)
    if (i >= 2 && i <= 5) {
      await p.locator('#inspect').click()
      await tick()
      assert.equal(await p.locator('#inspect').getAttribute('aria-pressed'), 'true')
      await shot('portrait' + i)
      await p.locator('#resetStudio').click()
      assert.equal(await p.locator('#inspect').getAttribute('aria-pressed'), 'false')
    }
    if (i < 4) {
      await p.locator('#pose').click()
      await tick()
      assert.equal(await p.locator('#pose').getAttribute('aria-pressed'), 'true')
      if (i === 3)
        assert.notEqual(await p.evaluate(() => renderer.info.render.triangles), info.triangles)
      await shot('pose' + i)
      if (i === 3) {
        await p.locator('#inspect').click()
        await tick()
        await shot('travel')
      }
    }
  }
  assert(frames.size >= 18)
  await p.keyboard.press('ArrowRight')
  await tick()
  assert.equal(await p.locator('#itemName').textContent(), '墨团')
  await p.locator('#spin').click()
  assert.equal(await p.locator('#spin').getAttribute('aria-pressed'), 'true')
  await p.mouse.move(756, 403)
  await p.mouse.down()
  await p.mouse.move(498, 555, { steps: 9 })
  await p.mouse.up()
  assert.equal(await p.locator('#spin').getAttribute('aria-pressed'), 'false')
  await p.mouse.wheel(0, -256)
  await tick()
  await p.locator('#resetStudio').click()
  await p.keyboard.press('Escape')
  assert.deepEqual(await state(), pos)
  await p.setViewportSize({ width: 390, height: 844 })
  await p.locator('#view').click()
  await p.locator('#visit').click()
  await p.locator('#chooseItem').selectOption({ index: 4 })
  await tick()
  await shot('mobile')
  await p.locator('#inspect').click()
  await tick()
  await shot('mhead')
  await p.locator('#backToGame').click()
  assert.deepEqual(await state(), pos)
  assert.deepEqual(errors, [])
  console.log(
    '20 exhibits, 4 alternate poses, album navigation, spin, orbit, mobile selection and game state passed',
  )
} finally {
  await b.close()
}

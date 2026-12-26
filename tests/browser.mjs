import { chromium } from 'playwright-core'
import { pathToFileURL } from 'node:url'
import fs from 'node:fs'
import assert from 'node:assert/strict'
const b = await chromium.launch({
  channel: 'chrome',
  headless: true,
  args: ['--enable-unsafe-swiftshader'],
})
const errors = []
try {
  const page = await b.newPage({ viewport: { width: 1240, height: 800 } })
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text())
  })
  page.on('pageerror', (e) => errors.push(e.message))
  await page.goto(pathToFileURL(process.cwd() + '/dist/test.html').href)
  await page.waitForFunction(() => !!window.game, null, { timeout: 20000 })
  await page.locator('#loading').waitFor({ state: 'hidden', timeout: 30000 })
  await page.evaluate(() => {
    freeze(true)
    game.audio.muted = true
  })
  fs.mkdirSync('test-output', { recursive: true })
  await page.addStyleTag({ content: '*{transition:none!important;animation:none!important}' })
  const tick = (s) => page.evaluate((s) => advance(s), s)
  async function shot(name) {
    await page.screenshot({ path: 'test-output/' + name + '.jpg', quality: 90, timeout: 30000 })
  }
  async function click(i) {
    const [x, y] = await page.evaluate((i) => {
      const p = game.focus.set((i % 15) - 7, 0.03, Math.floor(i / 15) - 7).project(rig.camera)
      return [((1 + p.x) * innerWidth) / 2, ((1 - p.y) * innerHeight) / 2]
    }, i)
    await page.mouse.click(x, y)
    assert.equal(await page.evaluate(() => game.last), i, 'pointer target ' + i)
  }
  const hint = () => page.evaluate(() => game.hint)
  const snap = () =>
    page.evaluate(() => ({
      win: game.winner,
      moves: game.moves.length,
      phase: game.phase,
      t: game.endT,
      ready: !document.getElementById('result').hidden,
    }))
  await click(await hint())
  await tick(0.74)
  assert.equal((await snap()).phase, 'thinking')
  await shot('four')
  await tick(2.64)
  assert.equal((await snap()).phase, 'ready')
  await shot('block')
  assert.ok((await hint()) >= 0)
  await click(await hint())
  await tick(1.46)
  await shot('charge')
  await tick(1.67)
  await shot('dragon')
  await tick(0.83)
  await shot('battle')
  await tick(4.1)
  await shot('win')
  console.log('black', await snap())
  assert.equal((await snap()).win, 1)
  assert.ok((await snap()).ready)
  await page.locator('#again').click()
  await tick(2.52)
  await page.keyboard.press('Space')
  assert.equal(await page.evaluate(() => game.frozen), true)
  const before = (await snap()).t
  const yaw = await page.evaluate(() => rig.now.angle)
  await page.mouse.move(370, 310)
  await page.mouse.down()
  await page.mouse.move(634, 370, { steps: 3 })
  await page.mouse.up()
  await tick(0.54)
  assert.equal((await snap()).t, before)
  assert.notEqual(await page.evaluate(() => rig.now.angle), yaw)
  await shot('freeze')
  await page.locator('#freeze').click()
  await tick(0.38)
  assert.ok((await snap()).t > before)
  await page.locator('#skip').click()
  await tick(1)
  assert.ok((await snap()).ready)
  await page.locator('#demo').click()
  await page.locator('[data-mode=rival]').click()
  await tick(1)
  await click(110)
  await tick(5.64)
  await shot('phoenix')
  await tick(4.2)
  assert.equal((await snap()).win, 2)
  assert.ok((await snap()).ready)
  console.log('white', await snap())
  await page.locator('#rematch').click()
  await tick(1.1)
  assert.equal((await snap()).moves, 0)
  await click(112)
  await tick(3.25)
  assert.equal((await snap()).moves, 2)
  await page.locator('#undo').click()
  await tick(0.01)
  assert.equal((await snap()).moves, 0)
  await page.locator('#new').click()
  await page.locator('[data-mode=pair]').click()
  await tick(0.91)
  for (const i of [112, 93, 113, 94]) {
    await click(i)
    await tick(0.8)
  }
  assert.equal((await snap()).moves, 4)
  await page.locator('#demo').click()
  await page.locator('[data-mode=intro]').click()
  await tick(0.9)
  await page.locator('#return').click()
  await tick(1)
  assert.equal((await snap()).moves, 4)
  await page.mouse.move(500, 370)
  await page.mouse.down()
  await page.mouse.move(1023, 352, { steps: 4 })
  await page.mouse.up()
  await tick(0.5)
  assert.equal((await snap()).moves, 4)
  await shot('reverse')
  await page.keyboard.press('r')
  await tick(1)
  await page.setViewportSize({ width: 390, height: 844 })
  await page.evaluate(() => {
    game.begin('intro')
    rig.preset('home', undefined, 0)
  })
  await tick(1)
  await shot('mobile')
  await click(await hint())
  await tick(3.5)
  assert.equal((await snap()).moves, 14)
  assert.deepEqual(errors, [])
  console.log('Replay, AI, new game, undo, return from tryout, orbit, mobile passed')
} finally {
  console.log('Errors:', errors.slice(0, 2))
  await b.close()
}

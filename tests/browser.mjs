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
  const page = await b.newPage({ locale: 'zh-CN', viewport: { width: 1240, height: 800 } })
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text())
  })
  page.on('pageerror', (e) => errors.push(e.message))
  await page.goto(pathToFileURL(process.cwd() + '/dist/test.html').href + '#play')
  await page.waitForFunction(() => !!window.game, null, { timeout: 45000 })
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
  async function projected(i) {
    return page.evaluate((i) => {
      const p = game.focus.set((i % 15) - 7, 0.03, Math.floor(i / 15) - 7).project(rig.camera)
      return [((1 + p.x) * innerWidth) / 2, ((1 - p.y) * innerHeight) / 2]
    }, i)
  }
  async function click(i) {
    await page.mouse.click(...(await projected(i)))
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
  // Use real projected intersections so the checks include ray picking. A drag
  // from a held preview must rotate the board and never place a stone.
  const target = await projected(130)
  const beforeAim = await snap()
  await page.mouse.move(...target)
  await tick(0.19)
  const preview = () =>
    page.evaluate(() => {
      const { focus, cue, gem } = game.fx
      return {
        focus: focus.visible,
        position: focus.position.toArray(),
        type: focus.children[0].geometry.type,
        gold: cue.visible && gem.position.y > 0,
        pressed: game.pressed,
        size: focus.scale.x,
      }
    })
  const aimed = await preview()
  assert.equal(aimed.focus, true)
  assert.equal(aimed.gold, true)
  assert.deepEqual(aimed.position, [3, 0.03, 1])
  assert.equal(aimed.type, 'PlaneGeometry')
  await shot('aim')
  await page.mouse.down()
  await tick(0.11)
  const held = await preview()
  assert(held.pressed && held.size < aimed.size)
  await page.mouse.move(target[0] + 42, target[1] + 9, { steps: 3 })
  await page.mouse.up()
  await tick(0.14)
  assert.equal((await preview()).focus, false)
  assert.equal((await snap()).moves, beforeAim.moves)
  await page.keyboard.press('r')
  await tick(1)
  await page.mouse.move(...(await projected(await hint())))
  await tick(0.07)
  assert.equal((await preview()).focus, false, 'show one marker when hovering over a hint')
  await click(await hint())
  const dust = () =>
    page.evaluate(() => {
      const { mesh } = game.fx.dust
      return {
        active: mesh.visible,
        clock: mesh.material.uniforms.now.value,
        count: mesh.geometry.drawRange.count,
        capacity: mesh.geometry.attributes.position.count,
      }
    })
  await tick(0.24)
  assert.equal((await dust()).active, true)
  assert.equal((await preview()).gold, false)
  await tick(0.5)
  assert(await page.evaluate(() => game.fx.impact.visible && game.fx.last.visible))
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
  assert(await page.evaluate(() => game.fx.blast.visible))
  const sparks = await dust()
  assert(sparks.active && sparks.count <= sparks.capacity && sparks.capacity === 1280)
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
  const frozenDust = await dust()
  const yaw = await page.evaluate(() => rig.now.angle)
  await page.mouse.move(370, 310)
  await page.mouse.down()
  await page.mouse.move(634, 370, { steps: 3 })
  await page.mouse.up()
  await tick(0.54)
  assert.equal((await snap()).t, before)
  assert.deepEqual(await dust(), frozenDust)
  assert.notEqual(await page.evaluate(() => rig.now.angle), yaw)
  await shot('freeze')
  await page.locator('#freeze').click()
  await tick(0.38)
  assert.ok((await snap()).t > before)
  await page.locator('#skip').click()
  assert.equal((await dust()).active, false)
  await tick(1)
  assert.ok((await snap()).ready)
  await page.evaluate(() => hall.enter('rival'))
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
  assert.equal((await dust()).count, 0)
  assert(await page.evaluate(() => !game.fx.last.visible && !game.fx.impact.visible))
  await page.locator('#rivals').click()
  await page.locator('[data-mode=pair]').click()
  await tick(0.91)
  for (const i of [112, 93, 113, 94]) {
    await click(i)
    await tick(0.8)
  }
  assert.equal((await snap()).moves, 4)
  await page.locator('#settings').click()
  await page.locator('#choose').click()
  await page.locator('#playStudy').click()
  assert(await page.locator('#resetPanel').isVisible())
  await page.keyboard.press('Escape')
  await page.locator('#cancel').click()
  assert.equal((await snap()).moves, 4)
  await page.locator('#settings').click()
  await page.locator('#quit').click()
  assert.match(await page.locator('#begin').innerText(), /继续棋局/)
  await page.locator('#begin').click()
  await tick(1)
  assert.equal((await snap()).moves, 4)
  await page.mouse.move(500, 370)
  await page.mouse.down()
  await page.mouse.move(1023, 352, { steps: 4 })
  await page.mouse.up()
  await tick(0.5)
  assert.equal((await snap()).moves, 4)
  await shot('reverse')
  // Both actors remain interactive when their faces fill the camera.
  for (const [key, actor] of [
    ['6', 'hero'],
    ['4', 'fox'],
  ]) {
    await page.keyboard.press(key)
    await tick(1.12)
    const [x, y] = await page.evaluate((actor) => {
      const v = game[actor].head.getWorldPosition(game.focus).project(rig.camera)
      return [innerWidth * 0.5 * (1 + v.x), innerHeight * 0.5 * (1 - v.y)]
    }, actor)
    await page.mouse.click(x, y)
    assert(await page.evaluate((actor) => Math.abs(game[actor].tapped - game.t) < 0.01, actor), actor)
    await tick(0.26)
    await shot('greeting-' + actor)
  }
  for (const [key, mode] of [
    ['7', 'keeper'],
    ['8', 'island'],
    ['9', 'pavilion'],
  ]) {
    await page.keyboard.press(key)
    await tick(1)
    assert.equal(await page.evaluate(() => rig.mode), mode)
    if (mode === 'island') {
      await page.mouse.move(585, 536)
      await page.mouse.down()
      await page.mouse.move(801, 323, { steps: 6 })
      await page.mouse.up()
      await tick(0.12)
      assert(await page.evaluate(() => rig.camera.position.y < -14))
      await shot('below')
    }
  }
  assert.equal((await snap()).moves, 4)
  await page.keyboard.press('r')
  await tick(1)
  await page.setViewportSize({ width: 390, height: 844 })
  await page.waitForFunction(() => rig.width === 390)
  await page.evaluate(() => {
    game.begin('intro')
    rig.preset('home', undefined, 0)
  })
  await tick(1)
  await shot('mobile')
  const touch = await page.context().newCDPSession(page)
  const [x, y] = await projected(await hint())
  await touch.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y }] })
  await tick(0.11)
  assert((await preview()).pressed)
  await touch.send('Input.dispatchTouchEvent', { type: 'touchCancel', touchPoints: [] })
  await tick(0.04)
  assert.equal((await preview()).pressed, false)
  assert.equal((await snap()).moves, 12)
  await touch.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y }] })
  await touch.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
  await tick(3.5)
  assert.equal((await snap()).moves, 14)
  const hold = async (i) => {
    const [x, y] = await projected(i)
    await touch.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y }] })
    await page.locator('#lens').waitFor({ state: 'visible', timeout: 2500 })
  }
  const slide = (x, y) =>
    touch.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x, y }] })
  const lift = () => touch.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
  await hold(130)
  await slide(12, 112)
  assert.match(await page.locator('#aimLabel').innerText(), /取消/)
  await lift()
  assert.equal((await snap()).moves, 14)
  await hold(130)
  await slide(...(await projected(112)))
  assert.match(await page.locator('#aimLabel').innerText(), /有子/)
  await lift()
  assert.equal((await snap()).moves, 14)
  await hold(130)
  const winAt = await hint()
  await slide(...(await projected(winAt)))
  assert.match(await page.locator('#aimLabel').innerText(), /落子/)
  await shot('aim-touch')
  await lift()
  assert.equal(await page.locator('#lens').isVisible(), false)
  assert.equal(await page.evaluate(() => game.last), winAt)
  await tick(1)
  assert.equal((await snap()).win, 1)
  await touch.detach()
  assert.deepEqual(errors, [])
  console.log('Replay, AI, new game, undo, save, resume, orbit, mobile passed')
} finally {
  console.log('Errors:', errors.slice(0, 2))
  await b.close()
}

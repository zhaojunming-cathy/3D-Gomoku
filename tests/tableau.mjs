import { chromium } from 'playwright-core'
import { pathToFileURL } from 'node:url'
import fs from 'node:fs'
import assert from 'node:assert/strict'
import { id } from '../src/rules.ts'
const browser = await chromium.launch({
  channel: 'chrome',
  headless: true,
  args: ['--enable-unsafe-swiftshader'],
})
const errors = []
try {
  const page = await browser.newPage({ locale: 'zh-CN', viewport: { width: 960, height: 620 } })
  page.on('pageerror', (e) => errors.push(e.message))
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text())
  })
  fs.mkdirSync('test-output', { recursive: true })
  await page.goto(pathToFileURL(process.cwd() + '/dist/test.html').href + '#intro')
  await page.waitForFunction(() => !!window.game)
  await page.locator('#loading').waitFor({ state: 'hidden' })
  await page.evaluate(() => {
    freeze(true)
    game.audio.muted = true
    game.cinema = true
    document.body.classList.add('clean')
  })
  const shot = async (name) => {
    const frame = await page.screenshot({
      path: 'test-output/' + name + '.jpg',
      quality: 92,
      timeout: 30000,
    })
    // Verify actual visible pixels. A cleared framebuffer still reports valid geometry counts.
    const range = await page.evaluate(async (data) => {
      const jpg = new Blob([Uint8Array.from(atob(data), (c) => c.charCodeAt(0))], { type: 'image/jpeg' })
      const image = await createImageBitmap(jpg, { resizeWidth: 48, resizeHeight: 32 })
      const canvas = new OffscreenCanvas(48, 32)
      const context = canvas.getContext('2d')
      context.drawImage(image, 0, 0)
      image.close()
      const pixels = context.getImageData(0, 0, 48, 32).data
      let lo = 255,
        hi = 0
      for (let i = 0; i < pixels.length; i += 4) {
        const lightness = (pixels[i] + pixels[i + 1] + pixels[i + 2]) / 3
        lo = Math.min(lo, lightness)
        hi = Math.max(hi, lightness)
      }
      return hi - lo
    }, frame.toString('base64'))
    assert(range > 65, name + ' has a blank render')
  }
  const resize = async (width, height) => {
    await page.setViewportSize({ width, height })
    await page.waitForFunction(([w, h]) => rig.width === w && rig.height === h, [width, height])
  }
  const tick = (dt) => page.evaluate((dt) => advance(dt), dt)
  const moves = [
    [-1, -1],
    [0, -1],
    [1, -1],
    [-1, 0],
    [0, 0],
    [1, 0],
    [-1, 1],
    [0, 1],
    [1, 1],
  ].map(([x, z]) => id(x, z))
  await page.evaluate((m) => {
    game.begin('pair', m)
    advance(1)
  }, moves)
  for (const [label, yaw, pitch] of [
    ['front', 0, 21],
    ['low', 0.48, 7],
    ['back', Math.PI, 15],
    ['above', 0, 85],
  ]) {
    await page.evaluate(
      ([yaw, pitch]) => {
        rig.go(yaw, pitch, 5.69, game.focus.set(0, 0.394, 0), 0)
        advance(0.01)
      },
      [yaw, pitch],
    )
    assert(await page.evaluate(() => game.team.crowds[1].detailed))
    await shot('grid-' + label)
  }
  for (const [index, [x, z, dx, dz]] of [
    [-7, -7, 1, 0],
    [-7, 3, 0, 1],
    [3, 3, 1, 1],
    [3, -3, 1, -1],
    [-7, 7, 1, 0],
    [7, -7, 0, 1],
  ].entries()) {
    const black = index % 2 === 0
    const line = Array.from({ length: 5 }, (_, j) => id(x + dx * j, z + dz * j))
    const rest = [
      [1, 0],
      [0, 1],
      [-1, 1],
      [-2, 0],
      [-1, -1],
    ].map(([a, b]) => id(a, b))
    const play = line.slice(0, 4).flatMap((j, i) => (black ? [j, rest[i]] : [rest[i], j]))
    if (!black) play.push(rest[4])
    await page.evaluate(
      ([play, last]) => {
        game.begin('pair', play)
        advance(1.15)
        game.tap(last)
      },
      [play, line[4]],
    )
    await tick(0.161)
    assert(await page.evaluate(() => game.flying.rig.pebble.visible))
    await tick(2.57)
    const stats = await page.evaluate(() => {
      const win = game.win.ids
      const handGaps = [],
        positions = []
      for (let i = 0; i < win.length; i++) {
        const obj = game.team.list.find((s) => s.i === win[i])
        const pos = obj.point.clone().project(rig.camera)
        positions.push(Math.max(Math.abs(pos.x), Math.abs(pos.y)))
        if (i > 0) {
          const previous = game.team.list.find((s) => s.i === win[i - 1])
          const a = previous.rig.arms[1].localToWorld(game.focus.set(0.468, -0.036, 0.007))
          const b = obj.rig.arms[0].localToWorld(game.focus.set(-0.468, -0.036, 0.007))
          handGaps.push(a.distanceTo(b))
        }
      }
      return {
        n: win.length,
        side: game.winner,
        handGaps,
        positions,
        rigged: game.fx.dragon.bones.length,
        trains: game.fx.phoenix.streamers.length,
        head: game.fx.dragon.head.getWorldPosition(game.focus).toArray(),
      }
    })
    assert.equal(stats.side, black ? 1 : 2)
    assert.equal(stats.n, 5)
    assert.equal(stats.trains, 5)
    assert(stats.rigged > 12 && stats.head.every(Number.isFinite))
    assert(Math.max(...stats.positions) < 1)
    assert(Math.max(...stats.handGaps) < (dx && dz ? 0.51 : 0.176), JSON.stringify(stats))
    if (index === 0) {
      const clear = await page.evaluate(() => !scene.getObjectByName('Apricot').visible)
      assert(clear, 'tree obscures the guardian on the far rank')
    }
    await shot('edge' + index)
    await tick(4)
    assert(
      await page.evaluate(() =>
        game.team.list.filter((s) => s.side !== game.winner).every((s) => !s.shown),
      ),
    )
  }
  const checkSilhouette = async () => {
    const limits = await page.evaluate(() => {
      const bounds = [],
        v = game.focus
      const hero = game.winner === 1 ? game.fx.dragon : game.fx.phoenix
      for (const t of [1.72, 2.13, 2.52, 3.16, 3.72, 3.95]) {
        if (t < game.endT) continue
        advance(t - game.endT)
        let edge = 0
        hero.root.traverseVisible((o) => {
          if (!o.isMesh) return
          for (let i = 0; i < o.geometry.attributes.position.count; i += 9) {
            o.getVertexPosition(i, v)
            v.applyMatrix4(o.matrixWorld).project(rig.camera)
            edge = Math.max(edge, Math.abs(v.x), Math.abs(v.y))
          }
        })
        bounds.push(edge)
      }
      return bounds
    })
    assert(limits.length >= 4 && limits.every((x) => x > 0.25 && x < 1), JSON.stringify(limits))
  }
  await resize(390, 844)
  await page.evaluate(() => {
    game.begin('intro')
    advance(1)
    game.tap(game.hint)
    advance(3.42)
    game.tap(game.hint)
    advance(2.235)
  })
  await shot('summon-portrait')
  await checkSilhouette()
  await page.evaluate(() => {
    game.begin('rival')
    advance(1)
    game.tap(110)
    advance(3.13)
    advance(1.7 - game.endT)
  })
  await shot('phoenix-portrait')
  await checkSilhouette()
  await resize(844, 390)
  await shot('resize-still')
  await tick(0.016)
  assert(await page.evaluate(() => game.playingMovie && rig.now.distance < 15 && rig.now.target.y > 3))
  await shot('phoenix-landscape')
  await resize(1080, 720)
  const full = await page.evaluate(() => {
    game.begin(
      'pair',
      Array.from({ length: 225 }, (_, i) => i),
    )
    rig.preset('top', undefined, 0)
    advance(0.03)
    return {
      n: game.team.list.length,
      detail: game.team.crowds[1].detailed,
      draws: renderer.info.render.calls,
      triangles: renderer.info.render.triangles,
      overflow: game.team.crowds
        .slice(1)
        .some((c) => c.parts.some((p) => p.count > p.instanceMatrix.count)),
    }
  })
  assert.equal(full.n, 225)
  assert.equal(full.overflow, false)
  assert.equal(full.detail, false)
  assert(full.draws < 230 && full.triangles < 1250000, 'full-board rendering budget')
  await shot('crowd')
  console.log('3x3 turnarounds, all directions, summoning and capacity passed', full)
  assert.deepEqual(errors, [])
} finally {
  await browser.close()
}

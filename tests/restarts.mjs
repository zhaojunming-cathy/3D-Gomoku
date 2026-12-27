// Repeated matches can expose retained GPU buffers that short FPS samples miss.
import { chromium } from 'playwright-core'
import { pathToFileURL } from 'node:url'
import assert from 'node:assert/strict'

const b = await chromium.launch({
  channel: 'chrome',
  headless: true,
  args: ['--enable-unsafe-swiftshader'],
})
try {
  const p = await b.newPage({ viewport: { width: 960, height: 620 } })
  const errors = []
  p.on('pageerror', (e) => errors.push(e.message))
  p.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text())
  })
  await p.addInitScript(() => {
    // Exercise the offline gzip fallback as well as the native path in smoke.
    Object.defineProperty(window, 'DecompressionStream', { value: undefined })
    Object.defineProperty(window, 'OffscreenCanvas', { value: undefined })
    localStorage.setItem('yijing_options', JSON.stringify({ mute: true }))
  })
  await p.goto(pathToFileURL(process.cwd() + '/dist/test.html').href + '#intro')
  await p.locator('#loading').waitFor({ state: 'hidden', timeout: 60000 })
  const samples = await p.evaluate(() => {
    freeze(true)
    game.audio.muted = true
    game.cinema = true
    const original = new Set()
    scene.traverse((o) => {
      if (o.geometry) original.add(o.geometry)
    })
    for (const c of game.team.crowds.slice(1))
      for (const pair of c.levels.values()) for (const g of pair) original.add(g)
    const samples = []
    for (let j = 0; j < 25; j++) {
      for (const mode of ['intro', 'rival']) {
        game.begin(mode)
        advance(0.86)
        game.tap(mode === 'intro' ? game.hint : 110)
        advance(3.6)
        if (mode === 'intro') game.tap(game.hint)
        advance(2.51)
        if (game.winner !== (mode === 'intro' ? 1 : 2)) throw Error('Missing victory')
        game.skip()
        advance(0.41)
      }
      game.begin(
        'pair',
        Array.from({ length: 200 }, (_, k) => (k * 73 + 112) % 225),
      )
      advance(1 / 30)
      game.begin('game')
      advance(0.94)
      if (game.moves.length || game.team.byIndex.size || game.fx.dust.mesh.geometry.drawRange.count)
        throw Error('Stale board or particles after reset')
      scene.traverse((o) => {
        if (o.geometry && !original.has(o.geometry)) throw Error('Unexpected new geometry: ' + o.name)
      })
      const gfx = renderer.info
      samples.push({ ...gfx.memory, programs: gfx.programs.length })
    }
    return samples
  })
  // A low-angle shot can draw previously hidden meshes for the first time, so
  // allow the caches to populate before checking for steady resource growth.
  const warm = samples[11],
    end = samples.at(-1)
  assert(end.geometries <= warm.geometries + 6)
  assert(end.textures <= warm.textures + 1)
  assert(end.programs <= warm.programs + 1)
  assert.deepEqual(errors, [])
  console.log('25 restart cycles, offline decompression and resource reuse passed', { warm, end })
} finally {
  await b.close()
}

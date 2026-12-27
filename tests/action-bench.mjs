// First-time GPU program stalls can be hidden in an idle FPS counter. Sample the
// entire two-move tutorial, including the first airborne stone and both summons.
import { chromium } from 'playwright-core'
import { pathToFileURL } from 'node:url'
import { resolve } from 'node:path'
import assert from 'node:assert/strict'
const b = await chromium.launch({
  channel: 'chrome',
  headless: true,
  args: ['--enable-unsafe-swiftshader', '--disable-background-timer-throttling'],
})
try {
  const p = await b.newPage({ viewport: { width: 1280, height: 800 }, deviceScaleFactor: 2 })
  p.on('pageerror', (e) => {
    console.error(e)
    process.exitCode = 1
  })
  await p.goto(pathToFileURL(resolve(process.argv[2] || 'dist/test.html')).href + '#intro')
  await p.locator('#loading').waitFor({ state: 'hidden', timeout: 60000 })
  await p.waitForTimeout(3200)
  for (const mode of ['intro', 'rival']) {
    const result = await p.evaluate(
      (mode) =>
        new Promise((done) => {
          const g = window.game
          g.audio.muted = true
          g.cinema = true
          if (mode === 'rival') g.begin(mode)
          let started = false,
            prev = 0,
            frames = [],
            events = [],
            point = 0
          function tick(t) {
            const old = prev
            prev = t
            if (!started && !g.playingMovie && rig.age >= rig.duration) {
              started = true
              g.tap(mode === 'intro' ? g.hint : 110)
            } else if (started) {
              if (g.phase === 'ready' && g.hint >= 0) g.tap(g.hint)
              const dt = t - old
              point = Math.max(point, renderer.info.render.points)
              if (g.phase === 'win') frames.push(dt)
              if (dt > 58) events.push([g.phase, +g.endT.toFixed(2), +dt.toFixed(1)])
            }
            if (g.phase === 'win' && g.endT >= 5.91) {
              frames.sort((a, b) => a - b)
              done({
                mode,
                winner: g.winner,
                fps: +((frames.length * 1000) / frames.reduce((a, b) => a + b, 0)).toFixed(1),
                p95: +frames[Math.floor(frames.length * 0.95)].toFixed(1),
                max: +frames.at(-1).toFixed(1),
                point,
                stalls: events.length,
                first: events.slice(0, 6),
              })
            } else requestAnimationFrame(tick)
          }
          requestAnimationFrame(tick)
        }),
      mode,
    )
    assert.equal(result.winner, mode === 'intro' ? 1 : 2)
    console.log(result)
  }
} finally {
  await b.close()
}

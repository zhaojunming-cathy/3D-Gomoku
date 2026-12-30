// Run the public package entry in two isolated tabs against real disposable rooms.
import { build } from 'esbuild'
import { chromium } from 'playwright-core'
import assert from 'node:assert/strict'
const { outputFiles } = await build({
  entryPoints: ['packages/online/index.ts'],
  bundle: true,
  format: 'iife',
  globalName: 'online',
  write: false,
})
const browser = await chromium.launch({ channel: 'chrome', headless: true })
try {
  const pages = await Promise.all([browser.newPage(), browser.newPage()])
  for (const p of pages) {
    await p.route('https://example.test/', (route) =>
      route.fulfill({ contentType: 'text/html', body: '<!doctype html>' }),
    )
    await p.goto('https://example.test/')
    await p.addScriptTag({ content: outputFiles[0].text })
    await p.evaluate(() => {
      window.game = online.defineGame({
        game: 'weiqi',
        version: 1,
        maxPlies: 500,
        validate: (side, preset, history) => side === 1 && preset === 19 && history.length === 300,
      })
      window.events = {
        connected() {
          window.ready = true
        },
        lost(reason) {
          window.error = reason
        },
        message(data) {
          window.received = data
        },
        unstable() {},
        progress() {},
      }
    })
  }
  const [a, b] = pages
  for (const relay of [false, true]) {
    try {
      const id = await a.evaluate(async (relay) => {
        window.ready = false
        window.link = game.open(events, undefined, undefined, relay)
        await link.host(game.invitation(1, 19, Array(300).fill(1)))
        return link.id
      }, relay)
      await b.evaluate(
        async ({ id, relay }) => {
          window.ready = false
          window.received = null
          window.link = game.open(events, id, undefined, relay)
          await link.join((offer) => {
            window.size = offer.moves[1]
          })
        },
        { id, relay },
      )
      for (const page of pages) {
        await page.waitForFunction(() => window.ready || window.error, null, { timeout: 60000 })
        assert.equal(await page.evaluate(() => window.error), undefined)
        assert.equal(await page.evaluate(() => link.relayed), relay)
      }
      assert.equal(await b.evaluate(() => window.size), 19)
      assert.equal(await a.evaluate(() => link.send('x'.repeat(161))), false)
      assert.equal(await a.evaluate(() => link.send('[1,301,17]')), true)
      await b.waitForFunction(() => window.received === '[1,301,17]')
      console.log('300-ply SDK fixture passed', relay ? 'HTTPS' : 'WebRTC')
    } finally {
      await Promise.all(pages.map((p) => p.evaluate(() => window.link?.close())))
      await a.waitForTimeout(1200)
    }
  }
} finally {
  await browser.close()
}

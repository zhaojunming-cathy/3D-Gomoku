import { chromium } from 'playwright-core'
import { pathToFileURL } from 'node:url'
const b = await chromium.launch({
  channel: 'chrome',
  headless: true,
  args: ['--enable-unsafe-swiftshader'],
})
try {
  const p = await b.newPage({ viewport: { width: 800, height: 450 } })
  p.on('pageerror', (e) => console.log(e.message))
  await p.goto(pathToFileURL(process.cwd() + '/dist/test.html').href + '#intro')
  await p.waitForFunction(() => !!window.game, null, { timeout: 25000 })
  await p.locator('#loading').waitFor({ state: 'hidden', timeout: 30000 })
  await p.evaluate(() => {
    freeze(true)
    game.audio.muted = true
    game.tap(game.hint)
    advance(3.5)
    game.tap(game.hint)
    advance(0.53)
  })
  await p.addStyleTag({ content: '*{transition:none!important;animation:none!important}' })
  for (const t of [1.6, 2, 2.5, 3.1, 3.64, 4.1, 4.52, 5.1, 6.23]) {
    await p.evaluate((t) => advance(t - game.endT), t)
    await p.screenshot({ path: 'test-output/t' + t + '.jpg', quality: 86 })
  }
} finally {
  await b.close()
}

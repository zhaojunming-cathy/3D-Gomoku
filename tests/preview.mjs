import { chromium } from 'playwright-core'
import { pathToFileURL } from 'node:url'
import fs from 'node:fs'
const b = await chromium.launch({
  channel: 'chrome',
  headless: true,
  args: ['--enable-unsafe-swiftshader', '--disable-background-timer-throttling'],
})
try {
  const page = await b.newPage({ viewport: { width: 1240, height: 800 } })
  page.on('console', (m) => {
    if (m.type() === 'error' || m.type() === 'warning') console.log(m.text().slice(0, 380))
  })
  page.on('pageerror', (e) => console.log(e.message))
  await page.goto(pathToFileURL(process.cwd() + '/dist/test.html').href + '#intro')
  await page.waitForFunction(() => window.rig != null, null, { timeout: 45000 })
  await page.locator('#loading').waitFor({ state: 'hidden' })
  fs.mkdirSync('test-output', { recursive: true })
  for (let mode of process.argv.length > 2 ? process.argv.slice(2) : ['home', 'close', 'fox', 'top']) {
    await page.evaluate((m) => rig.preset(m, undefined, 0), mode)
    await page.evaluate(
      () =>
        new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(() => resolve()))),
    )
    console.log(mode, await page.evaluate(() => renderer.info.render))
    await page.screenshot({ path: 'test-output/' + mode + '.jpg', quality: 89, timeout: 30000 })
  }
} finally {
  await b.close()
}

// Complete a real game using only the release UI and touch events.
// Rotate between the two moves and test both layouts of the review screen.
import { mkdirSync } from 'node:fs'
import { chromium } from 'playwright-core'
import { pathToFileURL } from 'node:url'
import { resolve } from 'node:path'
import assert from 'node:assert/strict'
mkdirSync('test-output', { recursive: true })
const browser = await chromium.launch({
  channel: 'chrome',
  headless: true,
  args: ['--enable-unsafe-swiftshader'],
})
try {
  const page = await browser.newPage({
    locale: 'zh-CN',
    viewport: { width: 375, height: 633 },
    isMobile: true,
    hasTouch: true,
    deviceScaleFactor: 2,
  })
  const dev = await page.context().newCDPSession(page)
  const insets = (parameters) => dev.send('Emulation.setSafeAreaInsetsOverride', { insets: parameters })
  await insets({ top: 58, bottom: 34 })
  const errs = [],
    requests = []
  page.on('pageerror', (e) => errs.push(e.message))
  page.on('request', (r) => {
    if (/^https?:/.test(r.url())) requests.push(r.url())
  })
  await page.addInitScript(() => localStorage.setItem('yijing_options', '{"mute":true,"movie":false}'))
  page.setDefaultTimeout(30000)
  const snap = (name) => page.screenshot({ path: 'test-output/touch-' + name + '.jpg', quality: 92 })
  const tap = async (s) => page.locator(s).tap()
  await page.goto(pathToFileURL(resolve('dist/弈境.html')).href)
  await page.locator('#loading').waitFor({ state: 'hidden' })
  assert(await page.evaluate(() => typeof window.game === 'undefined'))
  // The overhead camera is centred on H8 with a 40-degree vertical FOV.
  const play = async (w, h, x, room) => {
    const fit = Math.max(1, (1.04 * h) / w, (0.762 * h) / room)
    const step = h / (2 * 25.3 * fit * Math.tan(Math.PI / 9))
    await page.touchscreen.tap(w / 2 + x * step, h / 2)
  }
  await snap('start')
  await tap('#language')
  await tap('#languageChoices [data-lang="en"]')
  assert.equal(await page.locator('html').getAttribute('lang'), 'en')
  await tap('#preferences')
  await tap('#settingsLanguage')
  await page.waitForTimeout(250)
  await snap('language')
  const picker = page.locator('#languageChoices')
  assert((await picker.boundingBox()).y >= 58)
  await insets({ left: 59, right: 59, bottom: 21 })
  await page.setViewportSize({ width: 667, height: 375 })
  await page.waitForTimeout(300)
  const box = await picker.boundingBox()
  assert(box.x >= 59 && box.x + box.width <= 667 - 59 && box.y + box.height <= 375 - 21)
  await snap('language-wide')
  await tap('#languageChoices [data-lang="auto"]')
  await tap('#openScore')
  const scoreFits = async () => {
    const fits = await page
      .locator('#menu')
      .evaluate((el) => el.scrollHeight <= el.clientHeight + 1 && el.scrollWidth <= el.clientWidth + 1)
    assert(fits, 'Music controls should fit inside the safe area')
  }
  await scoreFits()
  await page.locator('#tracks button').nth(2).tap()
  assert.equal(await page.locator('#tracks button[aria-pressed=true] span').innerText(), '雨落青篁')
  assert.equal(await page.locator('#tracks .playing').count(), 0)
  await tap('#musicModes [data-mode=scene]')
  await snap('music-wide')
  await tap('#previous')
  assert.equal(await page.locator('html').getAttribute('lang'), 'zh-CN')
  assert(await page.locator('#settingsPanel').isVisible())
  assert(await page.locator('#menu').evaluate((el) => el.scrollHeight <= el.clientHeight + 1))
  await tap('#settingsPanel .done')
  await insets({ top: 58, bottom: 34 })
  await page.setViewportSize({ width: 375, height: 633 })
  await tap('#begin')
  await page.waitForTimeout(680)
  await snap('first')
  await tap('#view')
  await tap('[data-view="top"]')
  await page.waitForTimeout(1220)
  await snap('top')
  await play(375, 633, 2, 633 - 2 * 193)
  await page.waitForFunction(() => document.querySelector('#guide span').textContent.includes('另一端'))
  await insets({ left: 59, right: 59, bottom: 21 })
  await page.setViewportSize({ width: 667, height: 375 })
  await page.waitForTimeout(510)
  await snap('land')
  await tap('#scenery')
  await page.waitForTimeout(380)
  await snap('scene')
  await page.locator('#landscapes button').nth(1).tap()
  await page.locator('#scenery[aria-busy]').waitFor({ state: 'detached' })
  await page.waitForTimeout(520)
  await snap('bamboo')
  await play(667, 375, 3, 667 - 2 * (59 + 150))
  await page.locator('#result').waitFor()
  await page.waitForTimeout(800)
  await snap('win')
  assert.equal(await page.locator('#medals .lit').count(), 3)
  await tap('#review')
  await page.waitForTimeout(350)
  await snap('review')
  await insets({ top: 58, bottom: 34 })
  await page.setViewportSize({ width: 375, height: 633 })
  await page.waitForTimeout(460)
  await snap('replay')
  await tap('#cancel')
  await tap('#rematch')
  assert.match(await page.locator('#mode').innerText(), /02/)
  await page.reload()
  await page.locator('#loading').waitFor({ state: 'hidden' })
  await tap('#begin')
  assert.match(await page.locator('#mode').innerText(), /02/)
  assert.deepEqual(errs, [])
  assert.deepEqual(requests, [])
  console.log(
    'Portable edition passed touch-only win with rotation, inset-aware cameras, switch to bamboo, review and resume; no network requests.',
  )
} finally {
  await browser.close()
}

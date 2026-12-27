import { chromium } from 'playwright-core'
import { once } from 'node:events'
import { spawn } from 'node:child_process'
import { mkdirSync } from 'node:fs'
import assert from 'node:assert/strict'
const port = '47531'
const address = 'http://127.0.0.1:' + port + '/'
const server = spawn(process.execPath, ['server/main.mjs'], {
  env: { ...process.env, YIJING_PORT: port, DEEPSEEK_API_KEY: '' },
})
let browser
try {
  await Promise.race([
    once(server.stdout, 'data'),
    once(server, 'exit').then(() => {
      throw Error('Server unavailable')
    }),
  ])
  browser = await chromium.launch({
    channel: 'chrome',
    headless: true,
    args: ['--enable-unsafe-swiftshader'],
  })
  const errors = []
  const newPage = async (viewport = { width: 1280, height: 800 }) => {
    const p = await browser.newPage({ locale: 'zh-CN', viewport })
    p.on('pageerror', (e) => errors.push(e.message))
    p.setDefaultTimeout(15000)
    await p.addInitScript(() => localStorage.setItem('yijing_options', '{"mute":true}'))
    return p
  }
  mkdirSync('test-output', { recursive: true })
  const snap = async (p, label) =>
    p.screenshot({ path: 'test-output/loading-' + label + '.jpg', quality: 91 })
  const ready = (p) => p.locator('#loading').waitFor({ state: 'hidden', timeout: 50000 })
  // Delay the app script to catch a flash of untranslated text on slow networks.
  const arrival = await browser.newPage({ locale: 'fr-FR' })
  let releaseScript
  const script = new Promise((resolve) => (releaseScript = resolve))
  await arrival.route('**/res/yijing-*.js', async (route) => {
    await script
    await route.continue()
  })
  await arrival.goto(address, { waitUntil: 'commit' })
  await arrival.locator('#entrances').waitFor({ state: 'attached' })
  assert(!(await arrival.locator('#entrances').isVisible()))
  releaseScript()
  await arrival.locator('#entrances').waitFor()
  assert.equal(await arrival.locator('html').getAttribute('lang'), 'en')
  assert.equal(await arrival.locator('#begin').innerText(), 'Play Puzzles')
  await arrival.close()
  // A chapter can be browsed and an early entry cancelled while a common
  // asset is still arriving. Deliberately hold one file to remove test races.
  const mobile = await newPage({ width: 390, height: 844 })
  let resume
  const gate = new Promise((resolve) => {
    resume = resolve
  })
  const requests = []
  mobile.on('request', (req) => requests.push(req.url()))
  await mobile.route('**/res/cast-*.yj', async (route) => {
    await gate
    await route.continue()
  })
  await mobile.goto(address, { waitUntil: 'domcontentloaded' })
  await mobile.locator('#map').click()
  await mobile.locator('#nextBook').click()
  await mobile.locator('#playStudy').click()
  assert.match(await mobile.locator('#boundFor').innerText(), /13/)
  await mobile.waitForTimeout(480)
  await snap(mobile, 'pending')
  await mobile.locator('#cancelLoad').click()
  await mobile.locator('#begin').click()
  assert.match(await mobile.locator('#boundFor').innerText(), /01/)
  assert(await mobile.locator('#loading').isVisible())
  assert(
    requests.some((url) => url.includes('/mobile-')) && !requests.some((url) => url.includes('/title-')),
  )
  assert(!requests.some((url) => url.endsWith('.mp3')))
  resume()
  await ready(mobile)
  assert.match(await mobile.locator('#mode').innerText(), /墨灵唤龙/)
  assert(!requests.some((url) => url.includes('/dragon-')))
  await mobile.close()
  const retry = await newPage()
  await retry.route('**/res/equipment-*.yj', (route) => route.fulfill({ status: 503, body: '' }))
  await retry.goto(address, { waitUntil: 'domcontentloaded' })
  await retry.locator('#retry').waitFor({ state: 'visible' })
  await snap(retry, 'retry')
  assert.match(await retry.locator('#step').innerText(), /重试/)
  await retry.unroute('**/res/equipment-*.yj')
  await retry.locator('#retry').click()
  await retry.waitForFunction(() => performance.getEntriesByName('play-ready').length)
  await retry.locator('#begin').click()
  let failScenery
  const pendingScenery = new Promise((resolve) => {
    failScenery = resolve
  })
  await retry.route('**/res/scape1-*.webp', async (route) => {
    await pendingScenery
    await route.abort()
  })
  await retry.locator('#scenery').click()
  await retry.locator('#landscapes button').nth(1).click()
  await retry.locator('#scenery[aria-busy="true"]').waitFor({ state: 'visible' })
  assert(await retry.locator('#stage canvas').isVisible())
  assert(await retry.locator('#view').isEnabled())
  failScenery()
  await retry.locator('#notice').waitFor({ state: 'visible' })
  assert.equal(await retry.locator('#scenery').getAttribute('aria-busy'), null)
  assert.match(await retry.locator('#notice').innerText(), /春日云庭/)
  // Missing celebration art must not prevent a correct result or a retry.
  let dragonLoads = 0
  await retry.route('**/res/dragon-*.yj', (route) => {
    dragonLoads++
    return route.abort()
  })
  await retry.keyboard.press('2')
  await retry.waitForTimeout(1200)
  const play = (col) => retry.mouse.click(640 + (col * 800) / (2 * 25.3 * Math.tan(Math.PI / 9)), 400)
  await play(2)
  await retry.waitForFunction(() => document.querySelector('#guide span').textContent.includes('另一端'))
  await play(3)
  await retry.locator('#skip').waitFor({ state: 'visible' })
  await retry.locator('#result').waitFor({ state: 'visible', timeout: 30000 })
  assert(dragonLoads)
  assert.equal(await retry.locator('#medals .lit').count(), 3)
  await retry.unroute('**/res/dragon-*.yj')
  const downloaded = retry.waitForResponse((r) => r.url().includes('/dragon-') && r.ok())
  await retry.locator('#again').click()
  await downloaded
  await retry.locator('#skip').click()
  await retry.close()
  assert.deepEqual(errors, [])

  // Network emulation is scoped to the loopback site. Report the exact
  // transfer and timings again after a cache-preserving reload.
  const timed = await newPage()
  const cdp = await timed.context().newCDPSession(timed)
  await cdp.send('Network.enable')
  await cdp.send('Network.emulateNetworkConditions', {
    offline: false,
    latency: 60,
    downloadThroughput: 1250000,
    uploadThroughput: 250000,
  })
  for (const cold of [true, false]) {
    if (cold) await timed.goto(address, { waitUntil: 'domcontentloaded' })
    else await timed.reload({ waitUntil: 'domcontentloaded' })
    await ready(timed)
    const stats = await timed.evaluate(() => {
      const files = performance.getEntriesByType('resource').filter((e) => e.name.includes('/res/'))
      const nav = performance.getEntriesByType('navigation')[0]
      const marks = Object.fromEntries(
        [...performance.getEntriesByType('mark'), ...performance.getEntriesByType('paint')].map((e) => [
          e.name,
          Math.round(e.startTime),
        ]),
      )
      return {
        marks,
        assets: files.length,
        cached: files.filter((e) => e.transferSize === 0).length,
        networkBytes: files.reduce((n, x) => n + x.transferSize, nav.transferSize),
      }
    })
    console.log(cold ? '10 Mbps cold' : '10 Mbps cached', JSON.stringify(stats))
    assert(stats.marks['menu-ready'] < stats.marks['play-ready'])
    if (!cold) assert.equal(stats.cached, stats.assets)
    else assert(stats.networkBytes > 2000000 && stats.networkBytes < 5000000)
  }
  await timed.close()
  assert.deepEqual(errors, [])
  console.log(
    'Loading screen, pending switch, retry, fallback panorama, optional celebration and persistent cache passed.',
  )
} finally {
  await browser?.close()
  server.kill()
}

import { chromium } from 'playwright-core'
import { pathToFileURL } from 'node:url'
import { spawn } from 'node:child_process'
import { once } from 'node:events'
import assert from 'node:assert/strict'

const port = 47528
const address = 'http://127.0.0.1:' + port
const server = spawn(process.execPath, ['server/main.mjs'], {
  env: { ...process.env, YIJING_PORT: String(port), DEEPSEEK_API_KEY: 'placeholder' },
})
let browser
try {
  await Promise.race([
    once(server.stdout, 'data'),
    once(server, 'exit').then(() => {
      throw Error('Server unavailable')
    }),
  ])
  for (const path of ['/server/.env.local', '/test.html', '/.env.local', '/src/game.ts']) {
    const res = await fetch(address + path)
    assert.equal(res.status, 404)
  }
  assert.equal((await fetch(address + '/api/move', { method: 'POST', body: '{}' })).status, 403)
  browser = await chromium.launch({
    channel: 'chrome',
    headless: true,
    args: ['--enable-unsafe-swiftshader'],
  })
  const page = await browser.newPage({ viewport: { width: 1152, height: 720 } })
  const errors = []
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text())
  })
  page.on('pageerror', (e) => errors.push(e.message))
  let turns = 0
  await page.route('**/api/move', async (route) => {
    turns++
    const { moves, choices } = route.request().postDataJSON()
    assert(moves.length && choices.length)
    assert.deepEqual(Object.keys(route.request().postDataJSON()).sort(), ['choices', 'moves'])
    // The second response deliberately returns an occupied point.
    await route.fulfill({
      json: turns === 2 ? { i: moves[0], text: '无效回应' } : { i: choices[0], text: '让我再想一下。' },
    })
  })
  // Exercise project Pages under a subpath without making any external requests.
  const hosted = 'https://example.test/3D-Gomoku/'
  await page.route(hosted + '**', async (route) => {
    if (route.request().url().split('#')[0] === hosted)
      return route.fulfill({ path: 'dist/弈境.html', contentType: 'text/html; charset=utf-8' })
    errors.push('Unexpected public request: ' + route.request().url())
    await route.abort()
  })
  for (const url of [pathToFileURL(process.cwd() + '/dist/弈境.html').href, hosted, address]) {
    const start = Date.now()
    await page.goto(url === address ? url : url + '#gallery', {
      waitUntil: 'domcontentloaded',
      timeout: 75000,
    })
    console.log('DOM ready', Date.now() - start)
    await page.locator('#loading').waitFor({ state: 'hidden', timeout: 45000 })
    console.log('scene ready', Date.now() - start)
    assert.equal(await page.evaluate(() => typeof window.game), 'undefined')
    if (url !== address) {
      await page.locator('#collection').waitFor({ state: 'visible' })
      await page.locator('#pose').click()
      await page.keyboard.press('ArrowRight')
      assert.equal(await page.locator('#itemName').textContent(), '团雪')
      await page.locator('#backToGame').click()
      await page.locator('#loading').waitFor({ state: 'hidden' })
    }
    await page.locator('#settings').click()
    if (url === hosted) assert.match(await page.locator('#network').innerText(), /浏览器/)
    if (url === address) assert(await page.locator('#llm').isEnabled())
    else assert(await page.locator('#llm').isDisabled())
    await page.locator('#level').selectOption({ index: 2 })
    await page.locator('#showFps').check()
    await page.locator('#quality').selectOption('0')
    await page.locator('#settingsPanel .done').click()
    await page.waitForFunction(() => document.querySelector('#fps').textContent.includes(' FPS'))
    assert.match(await page.locator('#fps').textContent(), /1152×720/)
    await page.locator('#settings').click()
    await page.locator('#showFps').uncheck()
    await page.locator('#quality').selectOption('1')
    await page.locator('#settingsPanel .done').click()
    assert(!(await page.locator('#fps').isVisible()))
    await page.locator('#new').click()
    assert.equal(await page.locator('#deepseek').isVisible(), url !== hosted)
    assert.equal(await page.locator('#deepseek').isEnabled(), url === address)
    await page.locator(url === address ? '#deepseek' : '[data-mode=game]').click()
    await page.keyboard.press('2')
    await page.waitForFunction(() => document.querySelector('#moves').textContent.includes('0 手'))
    await page.waitForTimeout(1600)
    await page.mouse.click(576, 360)
    await page.waitForFunction(
      () =>
        document.querySelector('#moves').textContent === '2 手' &&
        document.querySelector('#turn b').textContent.includes('轮到你'),
      undefined,
      { timeout: 24000 },
    )
    console.log(url.slice(0, 5), 'AI turn', await page.locator('#turn').innerText())
    if (url === address) {
      assert.equal(turns, 1)
      assert.match(await page.locator('#turn').innerText(), /DeepSeek/)
      await page.locator('#guide.speaking #caption').waitFor({ state: 'visible', timeout: 2800 })
      assert.equal(await page.locator('#caption').textContent(), '让我再想一下。')
    } else assert.equal(turns, 0)
    await page.keyboard.press('z')
    assert.equal(await page.locator('#moves').innerText(), '0 手')
    if (url === address) {
      const playOpening = async () => {
        await page.mouse.click(576, 360)
        await page.waitForFunction(
          () =>
            document.querySelector('#moves').textContent === '2 手' &&
            document.querySelector('#turn b').textContent.includes('轮到你'),
          undefined,
          { timeout: 19000 },
        )
      }
      await playOpening()
      assert.equal(turns, 2)
      assert.match(await page.locator('#turn').innerText(), /落点无效.*本地 AI/)
      assert.doesNotMatch(await page.locator('#talk span').textContent(), /无效回应/)
      await page.keyboard.press('z')
      await page.locator('#settings').click()
      await page.locator('#llm').uncheck()
      await page.locator('#settingsPanel .done').click()
      await playOpening()
      assert.equal(turns, 2)
      assert.match(await page.locator('#mode').textContent(), /本地 AI/)
      await page.keyboard.press('z')
    }
    await page.locator('#sound').click()
    await page.locator('#view').click()
    await page.locator('[data-view=fox]').click()
    await page.keyboard.press('h')
    assert.equal(await page.locator('#tools').isVisible(), false)
    await page.keyboard.press('h')
    await page.keyboard.press('r')
    await page.locator('#help').click()
    await page.keyboard.press('Escape')
    assert.equal(await page.locator('dialog').isVisible(), false)
  }
  assert.deepEqual(errors, [])
  console.log(
    'Production file, static site, server, expert AI worker, mock provider, UI and key isolation checks passed.',
  )
} finally {
  if (browser) await browser.close()
  server.kill()
}

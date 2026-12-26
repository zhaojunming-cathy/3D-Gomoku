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
    await route.fulfill({ json: { i: choices[0], text: '让我再想一下。' } })
  })
  for (const url of [pathToFileURL(process.cwd() + '/dist/弈境.html').href, address]) {
    const start = Date.now()
    await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 75000 })
    console.log('DOM ready', Date.now() - start)
    await page.locator('#loading').waitFor({ state: 'hidden', timeout: 45000 })
    console.log('scene ready', Date.now() - start)
    assert.equal(await page.evaluate(() => typeof window.game), 'undefined')
    await page.locator('#settings').click()
    if (url === address) await page.locator('#llm').check()
    else assert(await page.locator('#llm').isDisabled())
    await page.locator('#level').selectOption({ index: 2 })
    await page.locator('#settingsPanel .done').click()
    await page.locator('#new').click()
    await page.locator('[data-mode=game]').click()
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
    } else assert.equal(turns, 0)
    await page.keyboard.press('z')
    assert.equal(await page.locator('#moves').innerText(), '0 手')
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
    'Production file, server, expert AI worker, mock provider, UI and key isolation checks passed.',
  )
} finally {
  if (browser) await browser.close()
  server.kill()
}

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
  const errors = []
  const hosted = 'https://example.test/3D-Gomoku/'
  const localFile = pathToFileURL(process.cwd() + '/dist/弈境.html').href
  let turns = 0
  for (const url of [localFile, hosted, address]) {
    const page = await browser.newPage({
      locale: 'zh-CN',
      viewport: { width: 1152, height: 720 },
      serviceWorkers: 'block',
    })
    page.setDefaultTimeout(12000)
    const requests = []
    page.on('request', (r) => {
      if (/^https?:/.test(r.url())) requests.push(r.url())
    })
    page.on('console', (m) => {
      if (m.type() === 'error') errors.push(m.text())
    })
    page.on('pageerror', (e) => errors.push(e.message))
    await page.route('**/api/move', async (route) => {
      turns++
      const { moves, lang } = route.request().postDataJSON()
      assert(moves.length && lang === 'zh')
      assert.deepEqual(Object.keys(route.request().postDataJSON()).sort(), ['lang', 'moves'])
      // Invalid second reply must never be displayed or placed on the board.
      await route.fulfill({
        json: turns === 2 ? { i: moves[0], text: '无效回应' } : { i: 113, text: '让我再想一下。' },
      })
    })
    // Keep the subpath: all artwork and models must resolve under it.
    await page.route(hosted + '**', async (route) => {
      const path = route.request().url().split('#')[0].slice(hosted.length)
      if (path === '' || path === 'index.html')
        return route.fulfill({ path: 'dist/web/index.html', contentType: 'text/html; charset=utf-8' })
      if (/^res\/[a-z0-9]+-(?:[a-f0-9]{12}|[A-Z0-9]{8})\.(js|webp|yj|mp3)$/.test(path))
        return route.fulfill({ path: 'dist/web/' + path })
      if (path === 'pwa/manifest.webmanifest')
        return route.fulfill({ path: 'dist/web/' + path, contentType: 'application/manifest+json' })
      if (/^pwa\/[a-z0-9-]+\.png$/.test(path)) return route.fulfill({ path: 'dist/web/' + path })
      errors.push('Unexpected static request: ' + path)
      await route.abort()
    })
    const requested = (key) => requests.some((u) => u.includes('/res/' + key + '-'))
    const click = (sel) => page.locator(sel).click()
    const ready = () => page.locator('#loading').waitFor({ state: 'hidden', timeout: 60000 })
    const text = (sel) => page.locator(sel).innerText()
    const open = async () => {
      await page.mouse.click(576, 360)
      await page.waitForFunction(
        () =>
          document.querySelector('#moves').textContent.endsWith('2 手') &&
          document.querySelector('#turn b').textContent.includes('轮到你'),
        null,
        { timeout: 18000 },
      )
    }
    const start = Date.now()
    await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 75000 })
    await page.locator('#begin').waitFor({ state: 'visible' })
    await ready()
    assert.equal(await page.evaluate(() => typeof window.game), 'undefined')
    assert.equal(await page.locator('#fps,#showFps,#quality,#demo,#level').count(), 0)
    console.log(url.slice(0, 6), 'menu and board ready', Date.now() - start, 'ms')
    if (url !== localFile) {
      assert(requested('title') && !requested('mobile'))
      assert(!requests.some((url) => url.endsWith('.mp3')))
      for (const key of [
        'dragon',
        'phoenix',
        'travel',
        'faces',
        'scape0',
        'scape1',
        'scape2',
        'scape3',
        'scape4',
        'swatch0',
      ])
        assert(!requested(key), 'unneeded ' + key)
      assert(requested('cast') && requested('equipment'))
    }
    await click('#preferences')
    await page.locator('#eco').check()
    assert.equal(await page.evaluate(() => JSON.parse(localStorage.yijing_options).eco), true)
    await page.locator('#eco').uncheck()
    await click('#how')
    assert.match(await text('#helpPanel'), /无禁手/)
    await page.keyboard.press('Escape')
    assert(await page.locator('#settingsPanel').isVisible())
    await click('#settingsPanel .done')
    if (url !== address) {
      await click('#pair')
      await click('#view')
      await click('#visit')
      await page.locator('#collection').waitFor({ state: 'visible' })
      await click('#pose')
      await page.keyboard.press('ArrowRight')
      assert.equal(await text('#itemName'), '团雪')
      await click('#backToGame')
      await click('#settings')
      await click('#quit')
    }
    await click('#new')
    assert.equal(await page.locator('#optionalAI').isVisible(), url === address)
    assert.equal(await page.locator('#opponents button').count(), 5)
    const workers = []
    page.on('worker', (worker) => workers.push(worker.url()))
    if (url === address) {
      await click('#optionalAI')
      assert.match(await text('#mode'), /顶级 AI 高手/)
    } else {
      assert.equal(await page.locator('#optionalAI,#llm').count(), 0)
      await page.locator('#opponents button').nth(4).click()
      await click('[data-mode=game]')
    }
    await page.keyboard.press('2')
    await page.waitForTimeout(1350)
    await open()
    console.log(url.slice(0, 6), 'AI turn', await text('#turn'))
    if (url === address) {
      assert.equal(turns, 1)
      assert.match(await text('#turn'), /DeepSeek/)
      await page.locator('#guide.speaking #caption').waitFor({ state: 'visible', timeout: 3000 })
      assert.equal(await text('#caption'), '让我再想一下。')
    } else {
      assert.equal(turns, 0)
      assert.match(await text('#mode'), /星阑/)
      assert(
        workers.some((url) => url.startsWith('blob:')),
        'Local search worker',
      )
    }
    await page.keyboard.press('z')
    assert.match(await text('#moves'), / 0 手$/)
    if (url === address) {
      await open()
      assert.equal(turns, 2)
      assert.match(await text('#turn'), /落点无效.*本地 AI/)
      assert.doesNotMatch(await page.locator('#talk span').textContent(), /无效回应/)
      await page.keyboard.press('z')
      await click('#settings')
      await click('#options')
      await page.locator('#llm').uncheck()
      await click('#cancel')
      await open()
      assert.equal(turns, 2)
      assert.match(await text('#moves'), /本地 AI/)
      await page.keyboard.press('z')
      await click('#settings')
      await click('#options')
      await page.locator('#llm').check()
      await click('#cancel')
      assert.match(await text('#moves'), /DeepSeek/)
      assert.equal(turns, 2, 'Enabling the master should wait for the next turn')
    }
    if (url === hosted) {
      assert(requested('music0') && requested('music5') && requested('faces') && requested('scape4'))
      assert(!requested('music2') && !requested('music3') && !requested('music4'))
      assert(!requested('dragon') && !requested('phoenix') && !requested('scape3'))
      await click('#scenery')
      assert.equal(await page.locator('#landscapes button').count(), 5)
      await page.locator('#landscapes button').nth(3).click()
      await page.waitForFunction(() => JSON.parse(localStorage.yijing_options).land === 3)
      assert(requested('scape3') && !requested('scape2'))
      assert(requests.every((x) => x.startsWith(hosted)))
    }
    await click('#sound')
    await click('#view')
    await click('[data-view=fox]')
    await page.keyboard.press('h')
    assert(!(await page.locator('#tools').isVisible()))
    await page.keyboard.press('h')
    await page.keyboard.press('r')
    await click('#settings')
    await click('#help')
    await page.keyboard.press('Escape')
    assert(await page.locator('#pausePanel').isVisible())
    await page.keyboard.press('Escape')
    assert.equal(await page.locator('dialog[open]').count(), 0)
    if (url === localFile) assert.deepEqual(requests, [])
    if (url === address) {
      const js = requests.find((x) => x.includes('/res/yijing-'))
      const res = await fetch(js)
      assert.match(res.headers.get('cache-control'), /immutable/)
      assert.equal(res.headers.get('content-encoding'), 'gzip')
    }
    assert.deepEqual(errors, [])
    await page.close()
  }
  assert.equal(turns, 2)
  console.log(
    'Production file, static subpath, server, deferred resources, expert worker, mock replies, controls and isolation passed.',
  )
} finally {
  if (browser) await browser.close()
  server.kill()
}

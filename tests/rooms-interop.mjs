// Opt-in cross-engine test. Like test:rooms, this creates short-lived real rooms.
// The installed Chrome plays against Playwright's Firefox and WebKit.
import { chromium, firefox, webkit } from 'playwright-core'
import { pathToFileURL } from 'node:url'
import assert from 'node:assert/strict'
import { publicGame, roomOrigin } from '../src/room-config.ts'

const game = process.env.PAGES_LIVE ? publicGame : pathToFileURL(process.cwd() + '/dist/弈境.html').href
const chrome = await chromium.launch({
  channel: 'chrome',
  headless: true,
  args: ['--enable-unsafe-swiftshader'],
})
const errors = []
const click = (p, id) => p.locator('#' + id).click()
const load = async (browser, locale, url) => {
  const p = await browser.newPage({ locale, viewport: { width: 992, height: 708 } })
  p.setDefaultTimeout(45000)
  p.on('pageerror', (e) => errors.push(e.message))
  await p.addInitScript(() => {
    localStorage.setItem('yijing_options', JSON.stringify({ movie: false, mute: true, eco: true }))
  })
  await p.goto(url)
  await p.locator('#loading').waitFor({ state: 'hidden', timeout: 60000 })
  assert.equal(await p.locator('html').getAttribute('lang'), locale.split('-')[0])
  return p
}
const waitTurn = (p, n, text) =>
  p.waitForFunction(
    ([n, text]) =>
      document.querySelector('#moves').textContent.includes(n) &&
      document.querySelector('#turn b').textContent === text &&
      !document.querySelector('dialog[open]'),
    [String(n), text],
  )
try {
  for (const [engine, locale, turn] of [
    [firefox, 'ja-JP', 'あなたの番'],
    [webkit, 'ko-KR', '내 차례'],
  ]) {
    const other = await engine.launch({ headless: true })
    let a
    try {
      a = await load(chrome, 'en-US', game)
      let transport
      a.on('request', (request) => {
        if (!request.url().startsWith(roomOrigin) || request.method() !== 'POST') return
        const { action } = request.postDataJSON()
        if (action === 'direct' || action === 'relay') transport = action
      })
      await click(a, 'friends')
      await click(a, 'peerAction')
      await a.locator('#friendOutput').waitFor()
      const fragment = new URL(await a.locator('#friendOutput').inputValue()).hash
      assert(fragment.startsWith('#room='))
      const b = await load(other, locale, game + fragment)
      await click(b, 'peerAction')
      await Promise.all([a, b].map((p) => p.locator('#turn').waitFor()))
      await Promise.all([a, b].map((p) => p.keyboard.press('2')))
      await a.waitForTimeout(1550)
      await a.mouse.click(496, 354)
      await waitTurn(b, 1, turn)
      await b.mouse.click(535, 354)
      await waitTurn(a, 2, 'Your turn')
      assert(transport)
      assert.equal(await a.locator('#moves').innerText(), 'Move 2')
      await click(a, 'settings')
      await click(a, 'options')
      await click(a, 'settingsLanguage')
      await a.locator('#languageChoices [data-lang=zh]').click()
      await click(a, 'cancel')
      await waitTurn(a, 2, '轮到你')
      assert.equal(await a.locator('#moves').innerText(), '2 手')
      await a.waitForTimeout(650)
      await a.mouse.click(496, 391)
      await waitTurn(b, 3, turn)
      assert.equal(await b.locator('#moves').innerText(), locale === 'ja-JP' ? '3手' : '3수')
      assert.equal(await b.locator('html').getAttribute('lang'), locale.split('-')[0])
      await click(a, 'settings')
      await click(a, 'quit')
      if (await a.locator('#proceed').isVisible()) await click(a, 'proceed')
      await a.waitForTimeout(900)
      console.log(
        'Chrome +',
        engine.name(),
        locale,
        transport,
        'three moves with a mid-game switch to Chinese passed',
      )
    } finally {
      await a?.close()
      await other.close()
    }
  }
  assert.deepEqual(errors, [])
} finally {
  await chrome.close()
}

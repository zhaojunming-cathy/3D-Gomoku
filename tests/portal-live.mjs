// Opt in explicitly. Load SDK v3 from CrazyGames in its official local mode
// and connect two fresh browser contexts through one temporary Supabase room.
// No signed-in accounts, requests for ads or publishing actions.
import { chromium } from 'playwright-core'
import { createServer } from 'node:http'
import { once } from 'node:events'
import { readFile } from 'node:fs/promises'
import assert from 'node:assert/strict'
import { roomOrigin } from '../src/room-config.ts'
const mime = {
  js: 'text/javascript',
  html: 'text/html; charset=utf-8',
  webp: 'image/webp',
  mp3: 'audio/mpeg',
  bin: 'application/octet-stream',
}
const server = createServer(async (req, res) => {
  try {
    const path = req.url.split('?')[0]
    if (!/^\/crazygames(?:-full)?\/[\w.-]+\.(js|html|bin|mp3|webp)$/.test(path)) throw Error()
    const body = await readFile('dist' + path)
    res.setHeader('Content-Type', mime[path.split('.').at(-1)])
    res.end(body)
  } catch {
    res.writeHead(404).end()
  }
})
const browser = await chromium.launch({
  channel: 'chrome',
  args: ['--enable-unsafe-swiftshader', '--disable-background-timer-throttling'],
})
const errors = []
const log = []
const sessions = []
async function page(full) {
  const p = await browser.newPage({ locale: 'en-US', viewport: { width: 996, height: 720 } })
  sessions.push(p)
  p.setDefaultTimeout(32000)
  p.on('pageerror', (e) => errors.push(e.message))
  p.on('request', (r) => {
    if (!r.url().startsWith(roomOrigin) || r.method() !== 'POST') return
    const { action, room_id, payload } = r.postDataJSON()
    log.push(action)
    if (!full || !/^79696a696e672d63672d7631\d{8}$/.test(room_id))
      errors.push('Unexpected room namespace')
    if (action === 'create' && payload.code) errors.push('Unexpected peer exchange')
  })
  await p.addInitScript(() => localStorage.setItem('yijing_options', '{"eco":true,"movie":false}'))
  await p.goto(
    'http://127.0.0.1:' +
      server.address().port +
      '/crazygames' +
      (full ? '-full' : '') +
      '/index.html?muteAudio=true',
  )
  await p.locator('#begin').waitFor()
  await p.locator('#loading').waitFor({ state: 'hidden', timeout: 60000 })
  assert.equal(
    await p.evaluate(() => window.CrazyGames?.SDK.environment),
    'local',
    'Requires the official SDK',
  )
  assert(await p.locator('#titleSound').isDisabled())
  assert.equal(await p.locator('#friends').isVisible(), full)
  return p
}
const click = (p, id) => p.locator('#' + id).click()
try {
  server.listen(0, '127.0.0.1')
  await once(server, 'listening')
  const basic = await page(false)
  await click(basic, 'begin')
  await basic.locator('#turn').waitFor()
  await basic.waitForFunction(() => !!window.CrazyGames.SDK.data.getItem('yijing_journey_v1'))
  await click(basic, 'settings')
  await click(basic, 'continue')
  assert.deepEqual(log, [])
  await basic.close()
  console.log('Basic local SDK v3, mute, Data save and first puzzle passed')
  const [a, b] = await Promise.all([page(true), page(true)])
  await click(a, 'friends')
  await click(a, 'peerAction')
  await a.locator('#roomDigits').waitFor()
  const link = await a.locator('#friendOutput').inputValue()
  const code = (await a.locator('#roomDigits').innerText()).replace(/\s/g, '')
  const params = new URL(link).searchParams
  assert.equal(new URLSearchParams(params.get('czy_invite_params')).get('yjRoom'), code)
  await click(b, 'friends')
  await click(b, 'joinTab')
  await b.locator('#friendInput').fill(link)
  await click(b, 'peerAction')
  await Promise.all([a, b].map((p) => p.locator('#turn').waitFor()))
  await Promise.all([a, b].map((p) => p.keyboard.press('2')))
  await a.waitForTimeout(1400)
  const waitMove = (p, n) =>
    p.waitForFunction(
      (n) =>
        document.querySelector('#moves').textContent === 'Move ' + n &&
        document.querySelector('#turn b').textContent === 'Your turn',
      n,
    )
  await a.mouse.click(498, 360)
  await waitMove(b, 1)
  await b.mouse.click(537, 360)
  await waitMove(a, 2)
  assert(log.includes('relay') && !log.includes('direct'))
  await click(a, 'undo')
  await click(b, 'peerYes')
  await waitMove(a, 0)
  assert.deepEqual(errors, [])
  console.log('Full local SDK invitation URL, isolated HTTPS room, two moves and undo passed')
} finally {
  for (const p of sessions) {
    if (p.isClosed()) continue
    if ((await p.locator('#settings').isVisible()) && (await p.locator('#turn').isVisible())) {
      await p
        .locator('#settings')
        .click({ timeout: 2000 })
        .catch(() => {})
      await p
        .locator('#quit')
        .click({ timeout: 2000 })
        .catch(() => {})
      if (await p.locator('#proceed').isVisible())
        await p
          .locator('#proceed')
          .click({ timeout: 2000 })
          .catch(() => {})
    }
    if (await p.locator('#roomDigits').isVisible())
      await p
        .locator('#cancel')
        .click({ timeout: 2000 })
        .catch(() => {})
  }
  await browser.close()
  server.close()
}

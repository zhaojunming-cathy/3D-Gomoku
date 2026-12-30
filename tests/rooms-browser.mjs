// Opt-in real Supabase + WebRTC. Only static files are intercepted by default.
// Set PAGES_LIVE=1 to smoke test the already-published GitHub Pages edition.
import { chromium } from 'playwright-core'
import jsQR from 'jsqr'
import { pathToFileURL } from 'node:url'
import assert from 'node:assert/strict'
import { roomOrigin, publicGame } from '../src/room-config.ts'
const live = !!process.env.PAGES_LIVE
const hosted = live ? publicGame : 'https://example.test/3D-Gomoku/'
const legacy = !live && process.env.LEGACY_HTML
const portable = pathToFileURL(legacy || process.cwd() + '/dist/弈境.html').href
const browser = await chromium.launch({
  channel: 'chrome',
  headless: true,
  args: ['--enable-unsafe-swiftshader', '--disable-background-timer-throttling'],
})
const errors = []
const intentionalDrops = new WeakSet()
const counts = new Map()
const page = async ({ mobile = false, blocked = false, offline = false } = {}) => {
  const p = await browser.newPage({
    locale: 'zh-CN',
    viewport: mobile ? { width: 390, height: 844 } : { width: 1080, height: 720 },
    isMobile: mobile,
    hasTouch: mobile,
  })
  p.setDefaultTimeout(30000)
  p.on('pageerror', (e) => errors.push(e.message))
  p.on('requestfailed', (r) => {
    if (!offline && !intentionalDrops.has(r) && r.url().startsWith(roomOrigin))
      console.warn('Room RPC failed', r.failure()?.errorText)
  })
  counts.set(p, [])
  p.on('request', (r) => {
    if (r.url().startsWith(roomOrigin) && r.method() === 'POST')
      counts.get(p).push(r.postDataJSON().action)
  })
  await p.addInitScript((blocked) => {
    localStorage.setItem('yijing_options', JSON.stringify({ movie: false, mute: true, eco: true }))
    if (blocked) Object.defineProperty(window, 'RTCPeerConnection', { value: undefined })
  }, blocked)
  if (offline) await p.route(roomOrigin + '/**', (r) => r.abort())
  if (!live)
    await p.route(hosted + '**', async (r) => {
      const path = r.request().url().split(/[?#]/)[0].slice(hosted.length)
      if (!path)
        return r.fulfill({ path: 'dist/web/index.html', contentType: 'text/html; charset=utf-8' })
      if (/^res\/[a-z0-9]+-[a-zA-Z0-9]+\.(js|webp|yj|mp3)$/.test(path))
        return r.fulfill({ path: 'dist/web/' + path })
      return r.abort()
    })
  return p
}
const ready = (p) => p.locator('#loading').waitFor({ state: 'hidden', timeout: 60000 })
const click = (p, id) => p.locator('#' + id).click()
const join = async (b, url) => {
  await b.goto(url)
  await ready(b)
  assert.equal(b.url().includes('#room='), false)
  assert.equal(counts.get(b).length, 0, 'Preview must not contact Supabase')
  await click(b, 'peerAction')
}
const check = async (p, mode, n, mine) => {
  // Verify the actual route independently of the player's move counter.
  const route = () => counts.get(p).findLast((action) => action === 'direct' || action === 'relay')
  if (route() !== mode) {
    await p.waitForRequest(
      (request) =>
        request.url().startsWith(roomOrigin) &&
        request.method() === 'POST' &&
        request.postDataJSON().action === mode,
    )
  }
  await p.waitForFunction(
    ([n, mine]) =>
      document.querySelector('#moves').textContent === n + ' 手' &&
      document.querySelector('#turn b').textContent === (mine ? '轮到你' : '等待好友'),
    [n, mine],
  )
  assert.equal(route(), mode)
}
const aim = async (p) => {
  await p.keyboard.press('2')
  await p.waitForTimeout(1500)
}
const play = async (p, x, y) => {
  const { width, height } = p.viewportSize()
  const step = height / (2 * 25.3 * Math.tan(Math.PI / 9))
  await p.mouse.click(width / 2 + step * x, height / 2 + step * y)
}
const create = async (p) => {
  await click(p, 'friends')
  await click(p, 'peerAction')
  await p.locator('#friendOutput').waitFor()
  const url = await p.locator('#friendOutput').inputValue()
  assert.ok(url.startsWith(hosted + '#room=') && /#room=\d{8}$/.test(url))
  assert.equal((await p.locator('#roomDigits').innerText()).replace(/\s/g, ''), url.slice(-8))
  assert.ok(await p.locator('#copyCode').isVisible())
  return url
}
const leave = async (p) => {
  await click(p, 'settings')
  await click(p, 'quit')
  if (await p.locator('#proceed').isVisible()) await click(p, 'proceed')
}
const both = async (a, b, mode, n) =>
  Promise.all([check(a, mode, n, n % 2 === 0), check(b, mode, n, n % 2 === 1)])
try {
  const a = await page(),
    b = await page({ mobile: true })
  // An entry link can include a campaign or an old fragment. Neither may
  // leak into the friend's URL or the QR, even on the actual public site.
  await a.goto(hosted + '?campaign=launch#home')
  await ready(a)
  assert.equal(await a.locator('#optionalAI, #onlineSwitch').count(), 0)
  assert.deepEqual(counts.get(a), [])
  const url = await create(a)
  await click(a, 'showQR')
  const qr = await a.locator('#roomQR').evaluate((canvas) => ({
    pixels: Array.from(canvas.getContext('2d').getImageData(0, 0, canvas.width, canvas.height).data),
    size: canvas.width,
  }))
  assert.ok(
    jsQR(Uint8ClampedArray.from(qr.pixels), qr.size, qr.size)?.data === url,
    'QR must encode only the share link',
  )
  await click(a, 'showQR')
  await join(b, legacy ? portable + new URL(url).hash : url)
  await both(a, b, 'direct', 0)
  await Promise.all([aim(a), aim(b)])
  const before = [counts.get(a).length, counts.get(b).length]
  await play(a, 0, 0)
  await both(a, b, 'direct', 1)
  await play(b, 1, 0)
  await both(a, b, 'direct', 2)
  await a.waitForTimeout(3000)
  assert.deepEqual(
    [counts.get(a).length, counts.get(b).length],
    before,
    'direct game must be idle on cloud',
  )
  console.log('One link, consent, mobile direct game and zero REST traffic during play passed')
  await b.reload()
  await ready(b)
  await b.locator('#peerAction').filter({ hasText: '恢复好友对局' }).waitFor()
  await click(b, 'peerAction')
  await both(a, b, 'relay', 2)
  let dropped = false
  if (!live)
    await a.route(roomOrigin + '/**', async (route) => {
      const body = route.request().postDataJSON()
      if (!dropped && body.action === 'relay' && body.payload.seq === 2) {
        const reply = await route.fetch()
        assert(reply.ok())
        dropped = true
        intentionalDrops.add(route.request())
        return route.abort()
      }
      return route.continue()
    })
  await play(a, 0, 1)
  await both(a, b, 'relay', 3)
  if (!live) assert(dropped, 'lost reply was simulated')
  await click(a, 'undo')
  await click(b, 'peerYes')
  await both(a, b, 'relay', 2)
  console.log('QR, refresh recovery with sequenced fallback and undo passed')
  await leave(b)
  await a.locator('#moves').filter({ hasText: '已断开' }).waitFor()
  await leave(a)
  await b.close()
  {
    const c = await page({ mobile: true, blocked: true })
    const next = await create(a)
    await c.goto(live ? hosted : portable)
    await ready(c)
    await click(c, 'friends')
    await click(c, 'joinTab')
    assert.equal(await c.locator('#friendInput').getAttribute('inputmode'), 'numeric')
    await c.locator('#friendInput').fill(next.slice(-8, -4) + ' ' + next.slice(-4))
    await c.locator('#friendInput').press('Enter')
    await both(a, c, 'relay', 0)
    await Promise.all([aim(a), aim(c)])
    await play(a, 0, 0)
    await both(a, c, 'relay', 1)
    await play(c, 1, 0)
    await both(a, c, 'relay', 2)
    await leave(a)
    await c.close()
    console.log(
      live
        ? 'Public site, spoken code and phone relay passed'
        : 'Portable peer without RTC + web host completed relay play',
    )
  }
  if (!live) {
    // Both browsers can exchange valid descriptions, but neither receives
    // the initial hello. The timeout must release both ends without a new link.
    const stalled = await page()
    const second = await page()
    for (const peer of [stalled, second])
      await peer.addInitScript(() => {
        RTCDataChannel.prototype.send = () => {}
      })
    await stalled.goto(hosted)
    await ready(stalled)
    await join(second, await create(stalled))
    await both(stalled, second, 'relay', 0)
    assert(counts.get(second).includes('answer'))
    await aim(stalled)
    await play(stalled, 0, 0)
    await both(stalled, second, 'relay', 1)
    await leave(stalled)
    await second.locator('#moves').filter({ hasText: '已断开' }).waitFor()
    await Promise.all([stalled.close(), second.close()])
    console.log('Stalled direct handshake recovered automatically without a second link')
    const d = await page({ offline: true })
    await d.goto(hosted)
    await ready(d)
    await click(d, 'friends')
    await click(d, 'peerAction')
    await d.locator('#peerState.error').waitFor()
    assert.equal(await d.locator('#peerState').innerText(), '暂时无法联机，请重试或选择「手动联机」。')
    await click(d, 'manualLink')
    await click(d, 'peerAction')
    await d.locator('#friendOutput').waitFor()
    assert.ok((await d.locator('#friendOutput').inputValue()).includes('#invite=YJ1-I-'))
    await click(d, 'cancel')
    console.log('Blocked Supabase remains playable via manual direct invitations')
  }
  assert.deepEqual(errors, [])
} catch (e) {
  for (const p of browser.contexts().flatMap((c) => c.pages()))
    console.error(
      counts.get(p)?.slice(-12),
      await p
        .evaluate(() =>
          ['peerState', 'friendTip', 'moves', 'turn', 'menuTitle'].map(
            (id) => document.getElementById(id)?.textContent,
          ),
        )
        .catch(() => []),
    )
  console.error(errors)
  throw e
} finally {
  await browser.close()
}

// Exercise two isolated browsers with real ICE, DTLS and SCTP. Only intercept
// the static game assets. No exchange service or mocked peer connection.
import { chromium } from 'playwright-core'
import { pathToFileURL } from 'node:url'
import { mkdirSync } from 'node:fs'
import assert from 'node:assert/strict'
const portable = pathToFileURL(process.cwd() + '/dist/弈境.html').href
const hosted = 'https://example.test/3D-Gomoku/'
const browser = await chromium.launch({
  channel: 'chrome',
  headless: true,
  args: ['--enable-unsafe-swiftshader', '--disable-background-timer-throttling'],
})
const errors = []
mkdirSync('test-output', { recursive: true })
const page = async (mobile = false) => {
  const p = await browser.newPage({
    locale: 'zh-CN',
    viewport: mobile ? { width: 390, height: 844 } : { width: 1140, height: 720 },
    hasTouch: mobile,
    isMobile: mobile,
  })
  p.on('pageerror', (e) => {
    errors.push(e.message)
    console.warn(e.message)
  })
  p.setDefaultTimeout(25000)
  await p.addInitScript(() => {
    localStorage.setItem('yijing_options', JSON.stringify({ movie: false, mute: true, eco: true }))
  })
  await p.route(/^https?:/, async (route) => {
    const url = route.request().url().split('#')[0]
    const path = url.slice('https://example.test/3D-Gomoku/'.length)
    if (url === hosted)
      return route.fulfill({ path: 'dist/web/index.html', contentType: 'text/html; charset=utf-8' })
    if (url.startsWith(hosted) && /^res\/[a-z0-9]+-[a-zA-Z0-9]+\.(js|webp|yj|mp3)$/.test(path))
      return route.fulfill({ path: 'dist/web/' + path })
    errors.push('unexpected HTTP request')
    await route.abort()
  })
  return p
}
const ready = (p) => p.locator('#loading').waitFor({ state: 'hidden', timeout: 60000 })
const click = (p, id) => p.locator('#' + id).click()
const shot = async (p, id) => {
  await p.waitForTimeout(400)
  await p.screenshot({
    path: 'test-output/friends-' + id + '.jpg',
    quality: 90,
    style: '#friendInput,#friendOutput{color:transparent!important;text-shadow:0 0 7px #746552}',
  })
}
const exchange = async (p) => {
  await click(p, 'peerAction')
  await p.locator('#friendOutput').waitFor()
  return p.locator('#friendOutput').inputValue()
}
const enter = async (p, code) => {
  await p.locator('#friendInput').fill(code)
  await click(p, 'peerAction')
}
const check = async (p, n, mine) => {
  await p.waitForFunction(
    ([n, mine]) =>
      document.querySelector('#mode').textContent === '好友联机' &&
      document.querySelector('#moves').textContent === n + ' 手' &&
      document.querySelector('#turn b').textContent === (mine ? '轮到你' : '等待好友'),
    [n, mine],
  )
}
const aim = async (p) => {
  await p.keyboard.press('2')
  await p.waitForTimeout(1450)
}
const place = async (p, x, y) => {
  const [w, h] = [p.viewportSize().width, p.viewportSize().height]
  const step = h / (2 * 25.3 * Math.tan(Math.PI / 9))
  await p.mouse.click(w / 2 + step * x, h / 2 + step * y)
}
try {
  const a = await page(),
    b = await page(true)
  await a.goto(hosted)
  await ready(a)
  await shot(a, 'home')
  await click(a, 'begin')
  await click(a, 'settings')
  await click(a, 'quit')
  const storage = await a.evaluate(() => JSON.stringify(localStorage))
  await click(a, 'friends')
  assert.equal(await a.locator('#friendTip').innerText(), '选好棋色，生成 8 位房间码和邀请链接。')
  assert.equal(await a.locator('#peerPrivacy').count(), 0)
  await shot(a, 'host')
  await click(a, 'manualLink')
  assert.equal(await a.locator('#manualLink').innerText(), '一键联机')
  // Unexpected browser errors should never be shown verbatim. Retry with
  // the real browser connection immediately after the simulated failure.
  await a.evaluate(() => {
    const proto = RTCPeerConnection.prototype
    const original = proto.createOffer
    proto.createOffer = () => {
      proto.createOffer = original
      throw new Error('WebRTC: internal error in createOffer')
    }
  })
  await click(a, 'peerAction')
  await a.locator('#peerState.error').waitFor()
  assert.equal(await a.locator('#peerState').innerText(), '未能加入对局，请重新邀请。')
  await click(a, 'hostWhite')
  const link = await exchange(a)
  assert.equal(await a.locator('#friendInput').getAttribute('placeholder'), '粘贴好友发来的应答码')
  assert(link.startsWith(hosted + '#invite=YJ1-I-'))
  await shot(a, 'invite')
  await enter(a, link)
  await a.locator('#peerState.error').waitFor()
  await b.goto(link)
  await ready(b)
  assert.equal(b.url(), hosted)
  assert.equal(await b.locator('#friendInput').inputValue(), link.split('=')[1])
  await shot(b, 'join')
  const answer = await exchange(b)
  assert(answer.startsWith('YJ1-A-'))
  await shot(b, 'answer')
  await enter(a, answer)
  await Promise.all([check(a, 0, false), check(b, 0, true)])
  await shot(b, 'game')
  await Promise.all([aim(a), aim(b)])
  await place(a, 0, 0)
  await check(a, 0, false)
  await b.touchscreen.tap(195, 422)
  await Promise.all([check(a, 1, true), check(b, 1, false)])
  await shot(a, 'turn')
  await click(b, 'undo')
  await shot(a, 'undo')
  await click(a, 'peerNo')
  await check(b, 1, false)

  await place(a, 0, 0) // occupied
  await check(a, 1, true)
  await place(a, 0, 1)
  await Promise.all([check(a, 2, false), check(b, 2, true)])
  await b.keyboard.press('z')
  await click(a, 'peerYes')
  await Promise.all([check(a, 0, false), check(b, 0, true)])
  console.log('Hosted invitation, turn ownership, touch, occupied point and negotiated undo passed')
  await aim(b)
  await b.touchscreen.tap(195, 422)
  await check(a, 1, true)
  await b.close()
  await a.locator('#reconnect').waitFor({ timeout: 45000 })
  await shot(a, 'disconnect')
  await place(a, 1, 0)
  assert.match(await a.locator('#moves').innerText(), /已断开 · 1 手/)
  await click(a, 'reconnect')
  await click(a, 'manualLink')
  const resume = await exchange(a)
  const c = await page()
  await c.addInitScript(() => Object.defineProperty(navigator, 'clipboard', { value: undefined }))
  await c.goto(portable)
  await ready(c)
  await click(c, 'friends')
  await click(c, 'manualLink')
  // A cancelled attempt must not repopulate the next invitation dialog.
  await click(c, 'peerAction')
  await click(c, 'cancel')
  await click(c, 'new')
  await click(c, 'duelFriends')
  await click(c, 'manualLink')
  const localCode = await exchange(c)
  assert.match(localCode, /^YJ1-I-[a-zA-Z0-9_-]+$/)
  await click(c, 'copySignal')
  assert.equal(
    await c.locator('#friendOutput').evaluate((el) => el.selectionEnd - el.selectionStart),
    localCode.length,
  )
  await click(c, 'peerReset')
  assert.equal(await c.locator('#friendOutput').inputValue(), '')
  await click(c, 'joinTab')
  await enter(c, 'not valid')
  await c.locator('#peerState.error').waitFor()
  await c.locator('#friendInput').fill(resume)
  const reply = await exchange(c)
  await enter(a, answer) // stale response from the original invitation
  await a.locator('#peerState.error').waitFor()
  assert.match(await a.locator('#peerState').innerText(), /不匹配/)
  await enter(a, reply)
  await Promise.all([check(a, 1, true), check(c, 1, false)])
  console.log('Disconnect locks moves, mixed portable/web resume and wrong answer rejection passed')
  await Promise.all([aim(a), aim(c)])
  for (let k = 1; k <= 4; k++) {
    await place(a, k - 1, 1)
    if (k === 1) await click(a, 'settings')
    await check(c, 2 * k, true)
    await place(c, k, 0)
    if (k === 1) {
      // The opponent can reply while the first player's animation is paused.
      await check(c, 3, false)
      await click(a, 'continue')
    }
    if (k < 4) await check(a, 2 * k + 1, true)
  }
  for (const p of [a, c]) {
    await p.locator('#result').waitFor()
    assert.match(await p.locator('#result strong').innerText(), /墨灵胜/)
    await click(p, 'review')
    assert.equal(await p.locator('#playCount').innerText(), '9 / 9')
    await click(p, 'cancel')
  }
  await shot(a, 'end')
  await click(c, 'rematch')
  await a.locator('#resultsList').waitFor()
  await shot(a, 'rematch')
  await click(a, 'resultsList')
  await c.locator('#rematch:enabled').waitFor()
  await click(c, 'rematch')
  await a.locator('#resultsList').waitFor()
  await click(a, 'rematch')
  await Promise.all([check(a, 0, true), check(c, 0, false)])
  await click(a, 'settings')
  await click(a, 'resign')
  await click(a, 'proceed')
  for (const p of [a, c]) {
    await p.locator('#result').waitFor()
    assert.match(await p.locator('#result small').innerText(), /黑方认输/)
    assert(await p.locator('#again').isHidden())
  }
  await click(c, 'leave')
  await click(a, 'leave')
  assert.equal(await a.evaluate(() => JSON.stringify(localStorage)), storage)
  await click(a, 'begin')
  assert.match(await a.locator('#mode').innerText(), /01/)
  console.log(
    'Both peers agree on five, review, rematch, color swap, resignation and local save isolation passed',
  )
  assert.deepEqual(errors, [])
} catch (e) {
  for (const p of browser.contexts().flatMap((c) => c.pages())) {
    console.log(
      await p.evaluate(() =>
        ['#peerState', '#mode', '#moves', '#turn', '#result strong'].map(
          (s) => document.querySelector(s)?.textContent,
        ),
      ),
    )
  }
  throw e
} finally {
  await browser.close()
}

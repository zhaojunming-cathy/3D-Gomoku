// Exercise production bundles in a separate-origin iframe. No test-only game
// APIs, user accounts, live ads or database writes.
import { chromium, webkit, firefox } from 'playwright-core'
import { strict as assert } from 'node:assert'
import { title } from '../scripts/portal-package.mjs'
import { mkdirSync } from 'node:fs'

const engine = process.env.TEST_ENGINE || 'chromium'
const browser = await { chromium, webkit, firefox }[engine].launch(
  engine === 'chromium' ? { channel: 'chrome', args: ['--enable-unsafe-swiftshader'] } : {},
)
const errors = []
const base = 'https://game.test/preview/'
const frameUrl = base + 'index.html'
const mock = `
const now=performance.now.bind(performance)
window.timeOffset=0
performance.now=()=>now()+window.timeOffset
const events=window.events=[]
const save=window.save={}
window.CrazyGames={SDK:{
  environment:'crazygames',
  init:async()=>{ events.push('init') },
  game:{
    settings:{muteAudio:true}, addSettingsChangeListener(f){window.setMuted=m=>f({muteAudio:m})},
    loadingStart(){events.push('loading')},loadingStop(){events.push('loaded')},
    gameplayStart(){events.push('start')},gameplayStop(){events.push('stop')},
    reportGameCompletedPercentage(v){events.push('progress '+v)},
    addJoinRoomListener(f){window.join=f},
    inviteLink(p){return 'https://www.crazygames.com/game/foxfire?czy_invite=true&czy_invite_params=yjRoom%3D'+p.yjRoom},
    updateRoom(p){events.push(['room',p.roomId,p.isJoinable])},leftRoom(){events.push('leave')}
  },
  user:{systemInfo:{locale:'ko-KR'},isUserAccountAvailable:true,getUser:async()=>({username:'Player'})},
  data:{getItem(k){return save[k]??null},setItem(k,v){save[k]=v},removeItem(k){delete save[k]}},
  ad:{requestAd(type,options){events.push('ad '+type);window.ad=options; options.adStarted()}}
}}`
mkdirSync('test-output', { recursive: true })
async function run(mode) {
  const full = mode === 'full'
  const attempts = []
  const page = await browser.newPage({
    locale: 'zh-CN',
    viewport: { width: 800, height: 450 },
    deviceScaleFactor: 1,
  })
  page.setDefaultTimeout(18000)
  page.on('pageerror', (e) => errors.push(e.message))
  await page.route('**/*', async (r) => {
    const url = r.request().url()
    if (url.startsWith('blob:https://game.test/')) return r.continue()
    if (url === 'https://host.test/')
      return r.fulfill({
        contentType: 'text/html',
        body:
          '<style>*{margin:0;border:0}</style><iframe allow="fullscreen; autoplay" style="width:100vw;height:100vh" src="' +
          frameUrl +
          '"></iframe>',
      })
    if (url.startsWith(base) && /^[\w.-]+$/.test(url.slice(base.length)))
      return r.fulfill({
        path: 'dist/crazygames' + (full ? '-full' : '') + '/' + url.slice(base.length),
      })
    if (url === 'https://sdk.crazygames.com/crazygames-sdk-v3.js') {
      if (mode === 'blocked') return r.abort()
      return r.fulfill({ contentType: 'text/javascript', body: mock })
    }
    if (full && url.endsWith('/rest/v1/rpc/gomoku_room')) {
      const input = r.request().postDataJSON()
      if (input.action === 'create') attempts.push(input.room_id)
      const collision = input.action === 'create' && attempts.length === 1
      return r.fulfill({
        json: collision
          ? { error: 'invalid' }
          : { mode: input.action === 'close' ? 'closed' : 'waiting' },
        headers: { 'access-control-allow-origin': '*' },
      })
    }
    errors.push('Unexpected host: ' + url.slice(0, 65))
    return r.abort()
  })
  await page.goto('https://host.test/')
  const frame = page.frame({ url: frameUrl })
  const click = (id) => frame.locator('#' + id).click()
  const shot = (key) =>
    page.screenshot({ path: 'test-output/portal-' + engine + '-' + key + '.jpg', quality: 86 })
  const events = () => frame.evaluate(() => window.events)
  await frame.locator('#begin').waitFor()
  await frame.locator('#loading').waitFor({ state: 'hidden', timeout: 60000 })
  assert.equal(await frame.title(), title)
  assert.equal(await frame.locator('html').getAttribute('lang'), 'en')
  const auto = frame.locator('[data-lang="auto"]')
  assert.match(await auto.textContent(), /Platform default/)
  await click('language')
  await frame.locator('[data-lang="zh"]').click()
  assert.equal(await frame.locator('html').getAttribute('lang'), 'zh-CN')
  await click('language')
  await auto.click()
  assert.equal(await frame.locator('html').getAttribute('lang'), 'en')
  assert.equal(await frame.locator('#friends').isVisible(), full)
  assert.equal(await frame.locator('#fs').isVisible(), false)
  if (mode === 'blocked') {
    await click('begin')
    await frame.locator('#turn').waitFor()
    console.log(mode, 'SDK failure still playable')
    return page.close()
  }
  assert.deepEqual(await events(), ['init', 'loading', 'loaded'])
  assert(await frame.locator('#titleSound').isDisabled())
  await frame.evaluate(() => window.setMuted(false))
  assert(await frame.locator('#titleSound').isEnabled())
  await frame.evaluate(() => window.setMuted(true))
  if (full) {
    await click('friends')
    await click('peerAction')
    await frame.locator('#roomDigits').waitFor()
    const code = (await frame.locator('#roomDigits').innerText()).replace(/ /g, '')
    assert.equal(attempts.length, 2)
    assert.notEqual(attempts[0], attempts[1])
    assert.equal(attempts[1].slice(-8), code)
    const url =
      'https://www.crazygames.com/game/foxfire?czy_invite=true&czy_invite_params=yjRoom%3D' + code
    const output = frame.locator('#friendOutput')
    assert.equal(await output.inputValue(), url)
    await frame.evaluate(() => Object.defineProperty(navigator, 'clipboard', { value: undefined }))
    await click('copyCode')
    assert.equal(await output.inputValue(), code)
    await click('copySignal')
    assert.equal(await output.inputValue(), url)
    assert.deepEqual((await events()).at(-1), ['room', code, true])
    await click('cancel')
    assert.equal((await events()).at(-1), 'leave')
    await frame.evaluate(() => window.join({ yjRoom: '00001122' }))
    assert.equal(await frame.locator('#friendInput').inputValue(), '00001122')
    await click('cancel')
    await click('new')
    await frame.locator('[data-mode=game]').click()
    await frame.evaluate(() => (window.timeOffset += 65000))
    await click('settings')
    await click('autoHints')
    assert(await frame.locator('#menu').evaluate((el) => el.inert))
    await frame.evaluate(() => window.ad.adError())
    assert.equal(await frame.evaluate(() => window.save.autoHints), undefined)
    assert.equal(await frame.locator('#menu').evaluate((el) => el.inert), false)
    await click('continue')
    await frame.evaluate(() => (window.timeOffset += 65000))
    await click('settings')
    await click('autoHints')
    await frame.evaluate(() => {
      window.ad.adFinished()
      window.ad.adFinished()
    })
    await frame.locator('#menu').waitFor({ state: 'hidden' })
    assert.equal(await frame.evaluate(() => window.save.autoHints), '2')
    assert(await frame.locator('#sound').isDisabled())
    console.log(
      mode,
      'invite URI, join listener, room state, ad cancellation and one-time reward passed',
    )
    return page.close()
  }
  const checkText = async () => {
    const small = await frame.evaluate(() =>
      [...document.querySelectorAll('body *:not(script,style)')]
        .filter((e) => {
          if (e.closest('[hidden]') || !e.getClientRects().length) return false
          return (
            getComputedStyle(e).visibility !== 'hidden' &&
            [...e.childNodes].some((n) => n.nodeType === 3 && n.nodeValue.trim()) &&
            parseFloat(getComputedStyle(e).fontSize) < 11
          )
        })
        .map((e) => [e.id, e.textContent.slice(0, 28), getComputedStyle(e).fontSize]),
    )
    assert.deepEqual(small, [])
  }
  await shot('lobby')
  await checkText()
  await click('preferences')
  assert(!(await frame.locator('#fs').isVisible()))
  await checkText()
  await click('cancel')
  await page.setViewportSize({ width: 390, height: 844 })
  await frame.waitForFunction(() => innerWidth === 390)
  await page.waitForTimeout(350)
  await shot('mobile')
  await page.setViewportSize({ width: 800, height: 450 })
  await frame.waitForFunction(() => innerWidth === 800)
  await click('begin')
  await frame.locator('#turn').waitFor()
  await page.waitForTimeout(700)
  assert.equal((await events()).at(-1), 'start')
  await checkText()
  await shot('game')
  await click('settings')
  await checkText()
  await click('continue')
  assert.deepEqual((await events()).slice(-3), ['start', 'stop', 'start'])
  await page.setViewportSize({ width: 1280, height: 720 })
  await page.keyboard.press('2')
  await page.waitForTimeout(1200)
  const step = 720 / (2 * 25.3 * Math.tan(Math.PI / 9))
  await page.mouse.click(640 + 2 * step, 360)
  await frame.waitForFunction(
    () => JSON.parse(window.save.yijing_journey_v1).current?.played?.length === 2,
  )
  await frame.waitForFunction(() => !document.querySelector('#undo').disabled)
  await page.mouse.click(640 + 3 * step, 360)
  await frame.waitForFunction(() => JSON.parse(window.save.yijing_journey_v1).stars[0] === 3)
  assert.deepEqual(await events(), [
    'init',
    'loading',
    'loaded',
    'start',
    'stop',
    'start',
    'stop',
    'progress 2',
  ])
  await click('rematch')
  await frame.waitForFunction(() => document.querySelector('#mode').textContent.includes('Five Petals'))
  assert.equal(await frame.locator('#moves').innerText(), 'Black · Win in 1')
  assert.equal((await events()).at(-1), 'start')
  console.log(
    engine,
    mode,
    'cross-origin iframe, 800x450 text, locale, mute, save, first win, next puzzle and lifecycle passed',
  )
  await page.close()
}
try {
  for (const mode of process.argv.length > 2 ? process.argv.slice(2) : ['basic', 'blocked', 'full'])
    await run(mode)
  assert.deepEqual(errors, [])
} finally {
  await browser.close()
}

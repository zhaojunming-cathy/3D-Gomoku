// Exercise the actual Match, renderer, menus and journal with a controlled clock.
// Tactical-only tests in journey.test.mjs independently verify each study.
import { chromium } from 'playwright-core'
import { pathToFileURL } from 'node:url'
import { resolve } from 'node:path'
import assert from 'node:assert/strict'
import { mkdirSync } from 'node:fs'
const browser = await chromium.launch({
  channel: 'chrome',
  headless: true,
  args: ['--enable-unsafe-swiftshader'],
})
const errors = []
try {
  const page = await browser.newPage({ locale: 'zh-CN', viewport: { width: 1152, height: 720 } })
  page.setDefaultTimeout(10000)
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text())
  })
  page.on('pageerror', (e) => errors.push(e.message))
  await page.addInitScript(() => {
    if (!localStorage.yijing_options) localStorage.setItem('yijing_options', '{"mute":true}')
  })
  await page.goto(pathToFileURL(resolve('dist/test.html')).href)
  const ready = async () => {
    await page.waitForFunction(() => window.game, null, { timeout: 60000 })
    await page.evaluate(() => freeze(true))
    await page.addStyleTag({ content: '*{transition:none!important;animation:none!important}' })
  }
  const click = (s) => page.locator(s).click()
  const step = (t) => page.evaluate((t) => advance(t), t)
  const state = () =>
    page.evaluate(() => ({
      ended: game.endedGame,
      mode: game.mode,
      phase: game.phase,
      me: game.human,
      won: game.solved,
      moves: game.moves.length - game.base,
      stars: game.score,
      hint: game.usedHint,
      rewound: game.rewound,
      key: game.puzzle?.key,
    }))
  const tap = (i) =>
    page.evaluate((i) => {
      game.tap(i)
      advance(0.78)
    }, i)
  const wishes = () => page.evaluate(() => hall.journal.earned)
  const solve = () =>
    page.evaluate(() => {
      const s = game.puzzle
      let rounds = 0
      while (!game.endedGame && rounds++ < s.line.length + 1) {
        const index = game.moves.length - game.base
        if (game.phase === 'ready') game.tap(s.line[index])
        else if (game.intent !== s.line[index]) throw Error('Unexpected reply in ' + s.title)
        game.update(0.79)
      }
      if (game.playingMovie) game.skip()
      advance(0.02)
      return {
        solved: game.solved,
        used: game.used,
        expected: s.limit,
        score: game.score,
        phase: game.phase,
        side: game.human,
      }
    })
  mkdirSync('test-output', { recursive: true })
  const shot = (label) => page.screenshot({ path: 'test-output/play-' + label + '.jpg', quality: 90 })
  await ready()
  assert.equal(await wishes(), 0)
  await click('#begin')
  await step(0.1)
  // Verify camera fit across every intersection, in both play presets.
  const cdp = await page.context().newCDPSession(page)
  const portrait = { top: 58, bottom: 34 }
  const landscape = { left: 59, right: 59, bottom: 21 }
  const sizes = [
    [320, 568],
    [375, 667],
    [390, 844],
    [430, 932],
    [568, 320],
    [667, 375],
    [844, 390],
    [650, 650],
    [768, 1024],
    [820, 1180],
    [900, 580],
    [1024, 640],
    [1024, 768],
    [1280, 720],
    [1360, 800],
    [1920, 1080],
    [320, 568, portrait],
    [360, 645, portrait],
    [375, 633, portrait],
    [402, 702, portrait],
    [667, 375, landscape],
    [736, 414, landscape],
    [740, 360, landscape],
    [844, 390, landscape],
  ]
  for (const [width, height, insets = {}] of sizes) {
    await cdp.send('Emulation.setSafeAreaInsetsOverride', { insets })
    await page.setViewportSize({ width, height })
    await page.waitForFunction(([w, h]) => rig.width === w && rig.height === h, [width, height])
    if (insets.left) assert.equal(await page.evaluate(() => rig.edge), insets.left)
    const collisions = await page.evaluate(() => {
      const conflicts = []
      for (const view of ['home', 'top']) {
        rig.preset(view, undefined, 0)
        advance(0)
        const buttons = Array.from(
          document.querySelectorAll('#guide,#turn,#tools button,.topButtons button,#chapter,#talk'),
        )
          .filter((e) => e.offsetHeight)
          .map((e) => [e.id, e.getBoundingClientRect()])
        for (let i = 0; i < 225; i++) {
          const t = game.focus.set((i % 15) - 7, 0.03, Math.floor(i / 15) - 7).project(rig.camera)
          const x = ((1 + t.x) * innerWidth) / 2,
            y = ((1 - t.y) * innerHeight) / 2
          if (x < 0 || x >= innerWidth || y < 0 || y >= innerHeight)
            conflicts.push([view, i, 'offscreen'])
          for (const [id, b] of buttons)
            if (x >= b.x - 3 && y >= b.y - 3 && x <= b.right + 3 && y <= b.bottom + 3)
              conflicts.push([view, i, id])
        }
      }
      return conflicts
    })
    assert.deepEqual(collisions, [], width + 'x' + height + ' intersections')
  }
  await cdp.send('Emulation.setSafeAreaInsetsOverride', { insets: {} })
  await cdp.detach()
  await page.setViewportSize({ width: 1152, height: 720 })
  await page.keyboard.press('r')
  await step(1)
  // Close a tab after the human lands and before the automated response.
  await tap(114)
  assert.equal((await state()).phase, 'thinking')
  await page.reload()
  await ready()
  assert.match(await page.locator('#begin').innerText(), /继续棋局/)
  await click('#begin')
  await step(2)
  assert.equal((await state()).moves, 2)
  assert.equal(await page.evaluate(() => game.last), 110)
  await click('#undo')
  assert.equal((await state()).moves, 0)
  assert.equal((await solve()).score, 2)
  assert.equal(await wishes(), 2)
  await click('#improve')
  assert.equal((await solve()).score, 3)
  await click('#rematch')
  await tap(0)
  assert.equal((await state()).phase, 'limit')
  assert.equal(await wishes(), 3)
  await shot('limit')
  const untouched = await state()
  await click('#review')
  assert.equal(await page.locator('#example').getAttribute('aria-pressed'), 'true')
  assert.match(await page.locator('#commentary').innerText(), /取胜/)
  await click('#actual')
  assert.match(await page.locator('#commentary').innerText(), /用尽/)
  await page.keyboard.press('ArrowLeft')
  assert.equal(await page.locator('#playCount').innerText(), '0 / 1')
  await click('#later')
  await click('#cancel')
  assert.deepEqual(await state(), untouched)
  assert.equal(await wishes(), 3)
  await click('#rematch')
  await click('#settings')
  await click('#options')
  await page.locator('#movie').uncheck()
  await click('#cancel')
  await click('#hint')
  assert.equal(await page.evaluate(() => game.hint), 114)
  await tap(114)
  assert.equal((await state()).stars, 2)
  assert(await page.locator('#result').isVisible())
  await click('#again')
  assert(await page.locator('#skip').isVisible())
  await click('#skip')
  await page.evaluate(() => {
    game.cinema = true
  })
  assert.equal(await wishes(), 5)
  await click('#resultsList')
  await click('#nextBook')
  await click('#playStudy')
  assert.equal((await state()).key, 12)
  await tap(0)
  await step(1.82)
  assert.equal((await state()).phase, 'win')
  assert.equal((await state()).won, false)
  await click('#skip')
  await click('#rematch')
  assert.equal((await solve()).phase, 'held')
  await shot('defense')
  await click('#review')
  await click('#example')
  await click('#earlier')
  await click('#follow')
  await page.waitForFunction(() => document.getElementById('through').value === '1')
  await click('#follow')
  await page.waitForTimeout(1800)
  assert.equal(await page.locator('#through').inputValue(), '1')
  await page.locator('#through').press('End')
  assert.equal(await page.locator('#through').inputValue(), '3')
  await shot('review')
  for (const [width, height] of [
    [320, 568],
    [390, 844],
    [667, 375],
    [568, 320],
    [768, 1024],
  ]) {
    await page.setViewportSize({ width, height })
    await shot('review' + width)
  }
  await page.setViewportSize({ width: 1152, height: 720 })
  await click('#cancel')
  // Start at the first page, then use the real result-panel control to
  // traverse the entire campaign. Animations and clicks are sampled above.
  await click('#resultsList')
  await click('#priorBook')
  await click('#playStudy')
  const seen = new Set()
  for (let i = 0; i < 60; i++) {
    const here = await state()
    assert.equal(here.key, i)
    if (i % 12 === 0) await page.waitForFunction((n) => environment.index === n, i / 12)
    const result = await solve()
    assert.equal(result.solved, true, 'level ' + i)
    assert.equal(result.score, 3)
    assert.equal(result.used, result.expected)
    assert.equal(await page.locator('#medals .lit').count(), 3)
    seen.add(result.side)
    if (i === 59) {
      await step(0.6)
      await shot('campaign')
      await click('#rematch')
      assert.equal(await page.locator('#opponentName').innerText(), '星阑')
      await click('#cancel')
      await click('#resultsList')
    } else await page.evaluate(() => document.getElementById('rematch').click())
  }
  assert.equal(seen.size, 2)
  assert.equal(await wishes(), 180)
  assert(await page.locator('#mapPanel').isVisible())
  assert.match(await page.locator('#chapterSeal').innerText(), /60 \/ 60/)
  await shot('complete')
  await click('#cancel')
  await click('#leave')
  assert.match(await page.locator('#begin').innerText(), /重游五境/)
  await click('#daily')
  await click('#dailyStart')
  const day = (await state()).key
  assert.match(day, /^\d{4}-\d\d-\d\d$/)
  assert.equal((await solve()).score, 3)
  assert.equal(await page.evaluate(() => hall.journal.streak()), 1)
  assert.equal(await wishes(), 180)
  await click('#resultsList')
  assert(await page.locator('#daily.doneToday').isVisible())
  await click('#pair')
  await step(0.9)
  const angle = await page.evaluate(() => rig.now.angle)
  await click('#swap')
  await step(0.8)
  assert(Math.abs((await page.evaluate(() => rig.now.angle)) - angle) > 3.1)
  for (const i of [112, 96, 113, 97, 114, 98, 115, 99, 116]) await tap(i)
  assert.equal((await state()).won, true)
  await click('#skip')
  await click('#again')
  await step(0.86)
  await click('#skip')
  assert.equal(await page.evaluate(() => hall.journal.pair.wins), 1)
  await click('#review')
  assert(await page.locator('#versions').isHidden())
  assert.equal(await page.locator('#playCount').innerText(), '9 / 9')
  await click('#follow')
  await click('#cancel')
  assert.equal(await page.evaluate(() => hall.review.timer), 0)
  await click('#resultsList')
  // Each local opponent takes black, including both worker-driven searches.
  for (let i = 0; i < 5; i++) {
    await page.locator('#opponents button').nth(i).click()
    await click('[data-side="2"]')
    await click('[data-mode="game"]')
    if (await page.locator('#resetPanel').isVisible()) await click('#proceed')
    await page.waitForFunction((n) => game.intent >= 0 && environment.index === n, i)
    await step(2)
    assert.equal(await page.evaluate(() => game.last), 112)
    assert.equal((await state()).me, 2)
    assert(await page.locator('#undo').isDisabled())
    await tap(113)
    await click('#undo')
    assert.equal((await state()).moves, 1)
    assert.equal((await state()).phase, 'ready')
    await click('#scenery')
    const fixed = (i + 2) % 5
    await page.locator('#landscapes button').nth(fixed).click()
    await page.waitForFunction((n) => environment.index === n, fixed)
    assert.equal((await state()).moves, 1)
    await click('#scenery')
    await click('#auto')
    await page.waitForFunction((n) => environment.index === n, i)
    await step(0.3)
    if (i < 4) {
      await click('#rivals')
    }
  }
  await click('#settings')
  await click('#quit')
  await page.reload()
  await ready()
  await click('#begin')
  await step(0.1)
  assert.equal((await state()).moves, 1)
  assert.equal((await state()).me, 2)
  assert.equal(await wishes(), 180)
  assert.equal(await page.evaluate((d) => hall.journal.days[d], day), 3)
  // A bookmarked cinematic or gallery may be opened with an active save.
  // Playing its finale must not replace the unfinished board.
  await tap(96)
  await page.waitForFunction(() => game.intent >= 0)
  await step(2)
  const saved = await page.evaluate(() => game.snapshot())
  assert.equal(saved.played.length, 3)
  await page.evaluate(() => {
    hall.enter('intro')
    game.tap(game.hint)
    advance(3.6)
    game.tap(game.hint)
    advance(1)
    if (game.playingMovie) game.skip()
    advance(0.1)
  })
  assert.match(await page.locator('#rematch').textContent(), /继续棋局/)
  await click('#rematch')
  assert.deepEqual(await page.evaluate(() => game.snapshot()), saved)
  assert.deepEqual(errors, [])
  console.log(
    '60 in-game solutions, 180 stars, daily, reload, pair, local AI as black, scene choices and',
    sizes.length * 450,
    'projected intersections passed.',
  )
} finally {
  await browser.close()
}

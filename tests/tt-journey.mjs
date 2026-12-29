import assert from 'node:assert/strict'
import fs from 'node:fs'
import { host } from './tt-host.mjs'
const out = 'test-output/tt/journey/'
fs.mkdirSync(out, { recursive: true })
await host(async ({ page, errors, start }) => {
  const wait = (fn) => page.waitForFunction(fn)
  const step = () =>
    page.evaluate(
      () => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(() => r()))),
    )
  const tap = async (id) => {
    await step()
    const xy = await page.evaluate((id) => {
      const el = yj.doc.getElementById(id)
      if (!el || el.closest('[hidden]') || el.disabled) throw Error('Not available: ' + id)
      const r = yj.ui.rect(el),
        x = r.left + r.width / 2,
        y = r.top + r.height / 2
      if (!el.contains(yj.ui.hit(x, y))) throw Error('Miss ' + id + ' at ' + [x, y])
      return [x, y]
    }, id)
    await page.touchscreen.tap(...xy)
  }
  const snap = async (name) => {
    await page.waitForTimeout(850)
    await page.screenshot({ path: out + name + '.png' })
  }
  // Use the web suite's official line for each study and advance Match's
  // own clock. The real packaged menus, score accounting and tt storage run
  // normally. tt.mjs separately covers real-time gestures and cinematics.
  async function solve() {
    const result = await page.evaluate(() => {
      const g = yj.hall.game,
        s = g.puzzle
      let n = 0
      while (!g.endedGame && n++ < s.line.length * 3 + 3) {
        const next = s.line[g.moves.length - g.base]
        if (g.phase === 'ready') g.tap(next)
        else if (g.phase === 'thinking' && g.intent !== next)
          throw Error('Unexpected reply in ' + s.title)
        g.update(0.79)
      }
      if (g.playingMovie) g.skip()
      g.update(0.02)
      return {
        key: s.key,
        score: g.score,
        used: g.used,
        limit: s.limit,
        solved: g.solved,
        side: g.human,
      }
    })
    assert(result.solved, 'Study ' + result.key)
    assert.equal(result.score, 3)
    assert.equal(result.used, result.limit)
    await wait(() => !yj.doc.getElementById('result').hidden)
    assert.equal(await page.evaluate(() => yj.doc.querySelectorAll('#medals .lit').length), 3)
    return result
  }
  await tap('begin')
  const seen = new Set()
  for (let i = 0; i < 60; i++) {
    await page.waitForFunction(
      (n) => yj.hall.game.puzzle?.key === n && yj.hall.game.phase === 'ready',
      i,
    )
    const result = await solve()
    assert.equal(result.key, i)
    seen.add(result.side)
    const earned = await page.evaluate(() => yj.hall.journal.earned)
    assert.equal(earned, (i + 1) * 3)
    if (i % 12 === 11) {
      console.log(i + 1, 'studies /', earned, 'stars')
      await snap('chapter-' + (i + 1) / 12)
    }
    await tap('rematch')
  }
  assert.equal(seen.size, 2)
  await wait(() => yj.hall.dialog.open && yj.hall.panel === 'duel')
  assert.equal(await page.evaluate(() => yj.doc.getElementById('opponentName').textContent), '星阑')
  await tap('cancel')
  await tap('resultsList')
  await wait(() => yj.hall.dialog.open && yj.hall.panel === 'map')
  await snap('all')
  await tap('cancel')
  await tap('leave')
  await tap('daily')
  await tap('dailyStart')
  await wait(() => typeof yj.hall.game.puzzle?.key === 'string')
  const daily = await solve()
  assert.match(daily.key, /^\d{4}-\d\d-\d\d$/)
  await tap('resultsList')
  await wait(() => yj.hall.atTitle && yj.doc.querySelector('#daily.doneToday'))
  await start()
  await snap('restored')
  const record = await page.evaluate(() => [
    yj.hall.journal.cleared,
    yj.hall.journal.earned,
    yj.hall.journal.streak(),
    yj.doc.getElementById('begin').textContent.trim(),
  ])
  assert.deepEqual(record, [60, 180, 1, '重游五境'])
  await tap('begin')
  await wait(() => yj.hall.dialog.open && yj.hall.panel === 'map')
  assert.match(await page.evaluate(() => yj.doc.getElementById('chapterSeal').textContent), /60 \/ 60/)
  assert.deepEqual(errors, [])
  console.log('All 60 studies, 180 stars, the daily puzzle and fresh VM reload passed.')
})

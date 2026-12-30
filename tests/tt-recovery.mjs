import assert from 'node:assert/strict'
import { host } from './tt-host.mjs'

await host(async ({ page, errors }) => {
  const tap = (x, y) => page.touchscreen.tap(x, y)
  const wait = (fn) => page.waitForFunction(fn, null, { timeout: 30000 })
  const settings = () => tap(361, 130)
  const sound = () => page.evaluate(() => yj.hall.options.sfx)
  const save = () => page.evaluate(() => localStorage.getItem('yijing_journey_v1'))
  await page.evaluate(() => {
    const load = tt.loadSubpackage
    window.attempts = 0
    tt.loadSubpackage = (opts) => {
      if (opts.name !== 'paper') return load(opts)
      attempts++
      if (attempts <= 3) opts.fail({ errMsg: 'offline' })
      else window.finishDownload = () => load(opts)
    }
    tt.showModal = (opts) => {
      window.promptOptions = opts
    }
  })
  await settings()
  await wait(() => window.promptOptions)
  assert.equal(await page.evaluate(() => attempts), 3)
  await page.evaluate(() => {
    promptOptions.success({ confirm: false, cancel: true })
    window.promptOptions = null
  })
  await wait(() => !yj.hall.dialog.open && yj.ui.inputReady)
  assert.equal(await page.evaluate(() => attempts), 3)
  await settings()
  await wait(() => window.finishDownload && !yj.ui.inputReady)
  const original = await sound()
  await tap(319, 336)
  assert.equal(await sound(), original)
  await page.evaluate(() => finishDownload())
  await wait(() => yj.ui.inputReady && yj.hall.dialog.open)
  assert.equal(await page.evaluate(() => attempts), 4)
  assert.equal(await sound(), original)
  await tap(319, 336)
  assert.equal(await sound(), !original)
  console.log('Cancel, reopen and delayed menu input passed')
  await tap(196, 630)
  await wait(() => !yj.hall.dialog.open && yj.ui.inputReady)
  await tap(196, 610)
  const ready = () =>
    wait(() => {
      const g = yj.hall.game
      return !yj.hall.atTitle && g?.phase === 'ready' && g.rig.age >= g.rig.duration
    })
  await ready()
  await tap(33, 780)
  await wait(() => !yj.doc.getElementById('cameraMenu').hidden)
  await tap(202, 520)
  await wait(() => yj.hall.game.rig.mode === 'top')
  await ready()
  await tap(238, 426)
  await wait(() => yj.hall.game.moves.length === 14 && yj.hall.game.phase === 'ready')
  const before = await save()
  assert.deepEqual(JSON.parse(before).current.played, [114, 110])
  await page.evaluate(() => {
    window.oldGame = yj
    window.loss = yj.gl.getExtension('WEBGL_lose_context')
    loss.loseContext()
  })
  await wait(() => window.promptOptions && yj.gl.isContextLost())
  assert.equal(await page.evaluate(() => promptOptions.content), '画面中断，请重新进入以恢复棋局。')
  await tap(258, 426)
  await page.evaluate(() => {
    events.Hide({})
    events.Show({})
  })
  await tap(258, 426)
  assert.equal(await save(), before)
  await page.evaluate(() => {
    // The real capsule bounds may be unavailable on the first launch query.
    const bounds = tt.getMenuButtonBoundingClientRect
    tt.getMenuButtonBoundingClientRect = () => {
      tt.getMenuButtonBoundingClientRect = bounds
      return undefined
    }
    promptOptions.success({ confirm: true })
    loss.restoreContext()
  })
  await wait(
    () =>
      window.yj !== oldGame &&
      yj.hall?.game &&
      yj.doc.getElementById('loading').hidden &&
      yj.ui.inputReady,
  )
  assert(
    await page.evaluate(() => {
      const bounds = yj.ui.rect(yj.doc.getElementById('preferences'))
      return bounds.top > tt.getMenuButtonBoundingClientRect().bottom
    }),
  )
  await tap(196, 610)
  await ready()
  assert.equal(await page.evaluate(() => yj.hall.game.moves.length), 14)
  assert.deepEqual(JSON.parse(await save()).current.played, [114, 110])
  assert.equal(await page.evaluate(() => yj.gl.getError()), 0)
  assert.deepEqual(
    errors.filter((e) => !e.startsWith('UI image ')),
    [],
  )
  console.log('Context loss, blocked taps and resumed 14-stone game passed')
})

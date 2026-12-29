import assert from 'node:assert/strict'
import fs from 'node:fs'
import { host } from './tt-host.mjs'
const out = 'test-output/tt/sizes/'
fs.mkdirSync(out, { recursive: true })
await host(async ({ page: p, errors }) => {
  const settle = () =>
    p.evaluate(
      () =>
        new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(() => resolve()))),
    )
  const snap = async (key) => {
    await settle()
    await p.screenshot({ path: out + key + '.png' })
  }
  const check = async (selectors, activate = false) => {
    await settle()
    const coords = await p.evaluate((sel) => {
      const { safe, capsule } = yj.win
      const controls = Array.from(yj.doc.querySelectorAll(sel)).filter((el) => !el.closest('[hidden]'))
      if (!controls.length) throw Error('No controls ' + sel)
      return controls.map((el) => {
        const r = yj.ui.rect(el),
          x = r.left + r.width / 2,
          y = r.top + r.height / 2
        const target = yj.ui.hit(x, y)
        const fits =
          r.left >= safe.left - 1 &&
          r.right <= safe.right + 1 &&
          r.top >= safe.top - 1 &&
          r.bottom <= safe.bottom + 1
        const overlaps =
          r.right > capsule.left &&
          r.left < capsule.right &&
          r.top < capsule.bottom &&
          r.bottom > capsule.top
        if (!fits || overlaps || !target || !el.contains(target))
          throw Error(
            JSON.stringify({
              width: innerWidth,
              height: innerHeight,
              selector: sel,
              item: el.id || el.textContent,
              hit: target?.id || target?.textContent?.slice(0, 20),
              fits,
              overlaps,
              r,
            }),
          )
        return [x, y]
      })
    }, selectors)
    if (activate) await p.touchscreen.tap(...coords[0])
    return coords.length
  }
  const tap = (selector) => check(selector, true)
  const sizes = [
    [320, 568],
    [375, 667],
    [360, 800],
    [393, 852],
    [430, 932],
    [768, 1024],
    [852, 393],
  ]
  for (const [width, height] of sizes) {
    await p.setViewportSize({ width, height })
    await p.waitForFunction((w) => yj.win.innerWidth === w, width)
    const name = width + 'x' + height
    await snap(name + '-title')
    await check('#begin,#new,#map,#daily,#pair,#friends,#language,#titleSound,#preferences')
    await tap('#map')
    await snap(name + '-map')
    assert.equal(await check('#priorBook,#nextBook,#route button,#books button,#playStudy,#cancel'), 21)
    await tap('#cancel')
    await tap('#new')
    await snap(name + '-duel')
    await check(
      '#opponents button,#duelFriends,#duelScene,#duelPanel [data-side],#duelPanel [data-mode],#cancel',
    )
    await tap('#cancel')
    await tap('#preferences')
    await check('#settingsLanguage,#sfx,#music,#movie,#eco,#openScore,#how,#fs,#cancel')
    await tap('#openScore')
    await check('#musicModes button,#tracks button,#scorePlay,#musicVolume,#previous,#cancel')
    await tap('#cancel')
    await tap('#begin')
    await p.waitForFunction(() => !yj.hall.atTitle && yj.hall.game.rig.age >= yj.hall.game.rig.duration)
    await snap(name + '-board')
    await check('#chapter,#sound,#scenery,#settings,#view,#undo,#restart')
    for (const view of ['home', 'top']) {
      if (view === 'top') {
        await tap('#view')
        await tap('[data-view=top]')
        await p.waitForFunction(
          () => yj.hall.game.rig.mode === 'top' && yj.hall.game.rig.age >= yj.hall.game.rig.duration,
        )
        await snap(name + '-top')
      }
      const collisions = await p.evaluate(() => {
        const g = yj.hall.game,
          issues = []
        const areas = ['turn', 'guide'].map((id) => [id, yj.ui.rect(yj.doc.getElementById(id))])
        for (let i = 0; i < 225; i++) {
          const pt = g.focus
            .clone()
            .set((i % 15) - 7, 0.03, Math.floor(i / 15) - 7)
            .project(g.rig.camera)
          const x = ((pt.x + 1) * innerWidth) / 2,
            y = ((1 - pt.y) * innerHeight) / 2
          const hit = yj.ui.hit(x, y)
          if (hit || x < 0 || y < 0 || x >= innerWidth || y >= innerHeight)
            issues.push([i, hit?.id || 'offscreen'])
          for (const [id, r] of areas)
            if (x > r.left - 3 && x < r.right + 3 && y > r.top - 3 && y < r.bottom + 3)
              issues.push([i, id])
        }
        return issues
      })
      assert.deepEqual(collisions, [], name + ' ' + view + ' board occlusion')
    }
    await tap('#view')
    await check('#cameraMenu button')
    await tap('#visit')
    await check('#backToGame,#previousItem,#nextItem,#chooseItem,#pose,#spin,#resetStudio')
    await tap('#backToGame')
    await tap('#settings')
    await tap('#quit')
    await p.waitForFunction(() => yj.hall.atTitle)
    console.log(name, 'safe bounds and hit tests passed')
  }
  assert.deepEqual(errors, [])
})

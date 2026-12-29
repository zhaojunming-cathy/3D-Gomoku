import assert from 'node:assert/strict'
import { host } from './tt-host.mjs'
import fs from 'node:fs'
import { readFileSync } from 'node:fs'
import { gunzipSync } from 'node:zlib'
import { unpackModel } from '../src/modelBytes.ts'
import { sliceModel } from '../scripts/modelSlices.mjs'
import { pieces } from '../src/score-data.ts'
const root = process.env.TT_TEST_BUILD === '1' ? 'test-output/tt/debug/' : 'dist/tt-game/'
const out = process.env.TT_WEBKIT ? 'test-output/tt/webkit/' : 'test-output/tt/regression/'
fs.mkdirSync(out, { recursive: true })
const read = (path) => readFileSync(root + path)
for (const [key, shape] of Object.entries({
  cast: ['cast', 'Afei', 'Tinglan'],
  travel: ['cast', 'TinglanTravel'],
  dragon: ['guardians', 'Xuanlan'],
  phoenix: ['guardians', 'Xiyu'],
  ...Object.fromEntries(
    ['equipment', 'garden', 'island', 'botany', 'visitors', 'ink', 'snow'].map((k) => [k, [k]]),
  ),
})) {
  const [source, ...parts] = shape
  const model = readFileSync('assets/' + source + '.glb')
  const pack = ['travel', 'dragon', 'phoenix'].includes(key) ? 'tale' : 'court'
  const zipped = gunzipSync(read(pack + '/' + key + '.bin'))
  const restored = Buffer.from(unpackModel(Uint8Array.from(zipped).buffer))
  assert(restored.equals(parts.length ? sliceModel(model, parts) : model), key)
}
for (const path of fs.readdirSync('assets/art').filter((f) => f.endsWith('.webp'))) {
  const pack = path.startsWith('scape') ? 'vista' : 'art'
  assert(
    read(pack + '/' + path.replace('.webp', '.bin')).equals(readFileSync('assets/art/' + path)),
    path,
  )
}
for (const [i, { id }] of pieces.entries())
  assert(
    read((i < 3 ? 'musicA' : 'musicB') + '/music' + i + '.mp3').equals(
      readFileSync('assets/music/' + id + '.mp3'),
    ),
  )
assert(read('court/room.bin').equals(readFileSync('assets/room.yj')))
console.log(
  'Matched 11 original GLB groups, all web images, reflection and 6 original songs byte for byte.',
)
await host(async ({ page: p, errors, logs, start }) => {
  const evaluate = (fn, arg) => p.evaluate(fn, arg)
  const wait = (fn, arg) => p.waitForFunction(fn, arg)
  const settle = () =>
    evaluate(
      () =>
        new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(() => resolve()))),
    )
  const shot = async (key) => {
    await settle()
    await p.screenshot({ path: out + key + '.png' })
  }
  const tap = async (selector) => {
    await settle()
    const [x, y] = await evaluate((selector) => {
      const el = yj.doc.querySelector(selector)
      if (!el || el.closest('[hidden]') || el.disabled) throw Error('Inactive control ' + selector)
      const r = yj.ui.rect(el)
      const x = r.left + r.width / 2,
        y = r.top + r.height / 2
      const target = yj.ui.hit(x, y)
      if (!target || !el.contains(target))
        throw Error('Miss ' + selector + ' at ' + [x, y] + ', got ' + target?.id)
      return [x, y]
    }, selector)
    await p.touchscreen.tap(x, y)
  }
  const gesture = (type, ...points) =>
    evaluate(
      ([type, points]) => {
        events['Touch' + type]({
          changedTouches: points.map(([clientX, clientY, identifier = 1]) => ({
            clientX,
            clientY,
            identifier,
          })),
        })
      },
      [type, points],
    )
  const state = () =>
    evaluate(() => {
      const h = yj.hall,
        g = h.game
      return {
        title: h.atTitle,
        panel: h.dialog.open ? h.panel : null,
        mode: g.mode,
        view: g.rig.mode,
        phase: g.phase,
        moves: g.moves.length,
        stars: g.score,
        difficulty: g.difficulty,
      }
    })
  const panel = async (name) => assert.equal((await state()).panel, name)
  const board = async (x, z) => {
    await settle()
    const xy = await evaluate(
      ([x, z]) => {
        const g = yj.hall.game,
          pt = g.focus.clone().set(x, 0, z).project(g.rig.camera)
        return [((pt.x + 1) * innerWidth) / 2, ((1 - pt.y) * innerHeight) / 2]
      },
      [x, z],
    )
    await p.touchscreen.tap(...xy)
  }
  const ready = () =>
    wait(() => yj.hall.game.phase === 'ready' && yj.hall.game.rig.age >= yj.hall.game.rig.duration)
  const home = async () => {
    await tap('#settings')
    await panel('pause')
    await tap('#quit')
    await wait(() => yj.hall.atTitle)
  }
  await shot('title')
  await tap('#titleSound')
  assert(await evaluate(() => yj.hall.options.mute))
  await shot('muted')
  await tap('#titleSound')
  assert(!(await evaluate(() => yj.hall.options.mute)))
  await tap('#language')
  await shot('language')
  await p.touchscreen.tap(20, 430)
  assert(!(await evaluate(() => yj.doc.getElementById('languageMenu').open)))
  for (const code of ['en', 'ja', 'ko', 'auto']) {
    await tap('#language')
    await tap('[data-lang="' + code + '"]')
    assert.equal(await evaluate(() => yj.doc.documentElement.lang), code === 'auto' ? 'zh-CN' : code)
    await wait(() => yj.ui.language === yj.doc.documentElement.lang)
    await shot('title-' + code)
    if (code !== 'auto') {
      await tap('#preferences')
      await tap('#how')
      await panel('help')
      await shot('help-' + code)
      await gesture('Start', [195, 610])
      await gesture('Move', [195, 195])
      await gesture('End', [195, 195])
      await shot('help-end-' + code)
      await tap('#helpPanel .done')
      await panel('settings')
      await tap('#cancel')
      await panel(null)
    }
  }
  console.log('Language menu, four languages, scrolling and closing translated help passed')
  await tap('#preferences')
  await panel('settings')
  await shot('settings')
  await tap('#settingsLanguage')
  await shot('settings-language')
  await tap('[data-lang=auto]')
  for (const id of ['music', 'movie', 'eco']) {
    const option = () => evaluate((id) => yj.hall.options[id], id)
    const original = await option()
    await tap('#' + id)
    assert.equal(await option(), !original)
    if (id === 'movie') assert(!(await evaluate(() => yj.hall.game.cinema)))
    if (id === 'eco') assert.equal(await evaluate(() => yj.renderer.getPixelRatio()), 1)
    await tap('#' + id)
    assert.equal(await option(), original)
  }
  await tap('#fs')
  await wait(() => !yj.doc.querySelector('#notice').hidden)
  assert.equal(await evaluate(() => yj.doc.querySelector('#notice').textContent), '此窗口不支持全屏')
  await wait(() => yj.doc.querySelector('#notice').hidden)
  await tap('#sfx')
  assert.equal(await evaluate(() => yj.hall.options.sfx), false)
  await tap('#sfx')
  await tap('#how')
  await panel('help')
  await shot('help')
  await tap('#previous')
  await tap('#openScore')
  await panel('score')
  await shot('score')
  for (let i = 0; i < 6; i++) {
    await tap('#tracks button:nth-child(' + (i + 1) + ')')
    await wait((i) => yj.hall.audio.music.sounding === i, i)
  }
  await tap('#musicModes [data-mode=list]')
  await tap('#musicVolume')
  assert(Math.abs((await evaluate(() => yj.hall.options.volume)) - 50) < 2)
  await tap('#scorePlay')
  assert(await evaluate(() => yj.hall.audio.music.paused))
  await tap('#scorePlay')
  await tap('#musicModes [data-mode=scene]')
  await shot('tracks')
  await tap('#cancel')
  console.log('Music, volume, SFX, help, back stack passed')
  await tap('#friends')
  await panel('friend')
  await shot('friend')
  await tap('#manualLink')
  assert(await evaluate(() => yj.doc.getElementById('friendTip').textContent.includes('不支持手动联机')))
  await tap('#manualLink')
  await tap('#joinTab')
  await shot('join')
  await tap('#friendInput')
  assert(await evaluate(() => !!window.keyboard))
  await evaluate(() => events.KeyboardConfirm({ value: 'invalid' }))
  await wait(() => yj.doc.getElementById('peerState').classList.contains('error'))
  await shot('bad-invite')
  await tap('#cancel')
  console.log('Friend tabs, unavailable APIs, keyboard and invalid-code validation passed')
  await tap('#map')
  await panel('map')
  await shot('map')
  for (let i = 0; i < 5; i++) {
    for (let j = 1; j < 12; j++) {
      await tap('#route button:nth-of-type(' + (j + 1) + ')')
      assert.equal(await evaluate(() => yj.hall.selection), i * 12 + j)
    }
    await shot('map-' + i)
    await tap('#nextBook')
    assert.equal(await evaluate(() => yj.hall.selection), ((i + 1) % 5) * 12)
  }
  await tap('#cancel')
  await tap('#daily')
  await panel('daily')
  await shot('daily')
  await tap('#dailyStart')
  await ready()
  assert.equal(await evaluate(() => typeof yj.hall.game.puzzle.key), 'string')
  await home()
  console.log('5 chapters, 60 nodes and daily puzzle passed')
  await tap('#map')
  await tap('#playStudy')
  await ready()
  await shot('first')
  const camera = await evaluate(() => {
    const rig = yj.hall.game.rig
    return [rig.mode, rig.now.angle, rig.now.pitch, rig.now.distance, rig.now.target.toArray()]
  })
  assert.equal(camera[0], 'home')
  assert(Math.abs(camera[1] + 0.15) < 1e-6)
  assert(Math.abs(camera[2] - (40 * Math.PI) / 180) < 1e-6)
  assert(Math.abs(camera[3] - (29.7 * 0.94 * 852) / 393) < 1e-6)
  assert.deepEqual(camera[4], [0, 0.04, -0.64])
  await tap('#settings')
  await shot('pause')
  await tap('#continue')
  await tap('#view')
  await shot('camera')
  await tap('#view')
  await tap('#scenery')
  await shot('scene')
  await tap('#cancel')
  const touchObject = async (key) => {
    await settle()
    const [x, y, previous] = await evaluate((key) => {
      const g = yj.hall.game,
        actor = g[key],
        p = actor.head.getWorldPosition(g.focus.clone()).project(g.rig.camera)
      return [((p.x + 1) * innerWidth) / 2, ((1 - p.y) * innerHeight) / 2, actor.tapped]
    }, key)
    assert(!(await evaluate(([x, y]) => !!yj.ui.hit(x, y), [x, y])), key + ' unobstructed')
    await p.touchscreen.tap(x, y)
    await settle()
    assert(await evaluate(([key, t]) => yj.hall.game[key].tapped !== t, [key, previous]), key + ' touch')
  }
  await touchObject('fox')
  await tap('#view')
  await tap('[data-view=hero]')
  await ready()
  await touchObject('hero')
  await gesture('Start', [194, 420])
  await gesture('Move', [253, 400])
  await gesture('End', [253, 400])
  await wait(() => yj.hall.game.rig.mode === 'free')
  const distance = await evaluate(() => yj.hall.game.rig.now.distance)
  await gesture('Start', [150, 405, 1], [230, 405, 2])
  await gesture('Move', [130, 405, 1], [250, 405, 2])
  await gesture('End', [130, 405, 1], [250, 405, 2])
  assert(await evaluate((d) => yj.hall.game.rig.now.distance < d, distance))
  assert.equal((await state()).moves, 12)
  await tap('#home')
  await ready()
  await gesture('Start', [155, 446])
  await wait(() => !yj.doc.getElementById('lens').hidden)
  await gesture('Move', [132, 440])
  await shot('lens')
  await gesture('Cancel', [132, 440])
  assert(await evaluate(() => yj.doc.getElementById('lens').hidden))
  assert.equal((await state()).moves, 12)
  console.log('Fox and hero touches, orbit, pinch, lens and cancel passed')
  for (const name of ['top', 'close', 'fox', 'tour', 'hero', 'keeper', 'island', 'pavilion', 'home']) {
    await tap('#view')
    await tap('[data-view="' + name + '"]')
    await ready()
    assert.equal((await state()).view, name)
    await shot('camera-' + name)
  }
  console.log('Default shot and 9 camera presets passed', camera)
  await tap('#view')
  await tap('#visit')
  await shot('gallery')
  await tap('#chooseItem')
  await shot('choose')
  const pick = await evaluate(() => {
    const name = yj.doc.getElementById('chooseItem').options[1].textContent
    for (let y = 110; y < 810; y += 5) if (yj.ui.hit(180, y)?.textContent === name) return y + 8
  })
  assert(pick)
  await p.touchscreen.tap(180, pick)
  await wait(() => yj.doc.getElementById('chooseItem').selectedIndex === 1)
  await tap('#previousItem')
  await gesture('Start', [170, 435])
  await gesture('Move', [245, 440])
  await gesture('End', [245, 440])
  await tap('#resetStudio')
  for (let i = 0; i < 20; i++) {
    await wait((i) => yj.doc.getElementById('chooseItem').selectedIndex === i, i)
    for (const id of ['pose', 'inspect']) {
      if (await evaluate((id) => !yj.doc.getElementById(id).hidden, id)) {
        await tap('#' + id)
        await wait((id) => yj.doc.getElementById(id).getAttribute('aria-pressed') === 'true', id)
        await tap('#' + id)
      }
    }
    if (i === 4 || i === 5) await shot('exhibit-' + i)
    await tap('#nextItem')
  }
  await tap('#spin')
  await tap('#resetStudio')
  await tap('#backToGame')
  console.log('20 gallery models, poses, portraits and turntable passed')
  for (const i of [1, 2, 3, 4, 0]) {
    await tap('#scenery')
    await tap('#landscapes button:nth-child(' + (i + 1) + ')')
    await wait(() => !yj.doc.getElementById('scenery').hasAttribute('aria-busy'))
    assert.equal(await evaluate(() => yj.hall.options.land), i)
    assert(!(await evaluate(() => yj.doc.getElementById('notice').textContent.includes('山景暂未'))))
    await shot('land-' + i)
  }
  console.log('5 landscapes passed')
  await tap('#view')
  await tap('[data-view=top]')
  await ready()
  await board(2, 0)
  await wait(() => yj.hall.game.moves.length === 14 && yj.hall.game.phase === 'ready')
  await shot('reply')
  await board(3, 0)
  await wait(() => yj.hall.game.playingMovie && yj.hall.game.endT > 2.35)
  await tap('#freeze')
  assert(await evaluate(() => yj.hall.game.frozen))
  await shot('dragon')
  await tap('#freeze')
  await tap('#skip')
  await wait(() => !yj.doc.getElementById('result').hidden)
  await p.waitForTimeout(870)
  await shot('result')
  assert.equal((await state()).stars, 3)
  await tap('#review')
  await panel('review')
  await shot('review')
  await tap('#example')
  await tap('#actual')
  await tap('#earlier')
  await tap('#later')
  await tap('#through')
  await tap('#follow')
  await tap('#cancel')
  await tap('#again')
  await tap('#skip')
  await tap('#rematch')
  await ready()
  assert.equal(await evaluate(() => yj.hall.game.puzzle.key), 1)
  await home()
  console.log('Touch solve, dragon, freeze, replay, review and next level passed')
  await tap('#pair')
  await ready()
  await tap('#swap')
  await ready()
  await tap('#home')
  await ready()
  for (const [i, [x, z]] of [
    [0, 2],
    [0, 0],
    [2, 2],
    [1, 0],
    [-2, 2],
    [2, 0],
    [-4, 2],
    [3, 0],
    [4, 2],
    [4, 0],
  ].entries()) {
    await board(x, z)
    await wait((i) => yj.hall.game.moves.length === i + 1 && yj.hall.game.phase !== 'flying', i)
  }
  await wait(() => yj.hall.game.playingMovie && yj.hall.game.endT > 2.5)
  await shot('phoenix')
  await tap('#skip')
  assert.equal(await evaluate(() => yj.hall.game.winner), 2)
  await tap('#leave')
  console.log('Shared board, rotation and phoenix passed')
  for (let i = 0; i < 5; i++) {
    await tap('#new')
    if (!i) await shot('duel')
    await tap('#opponents button:nth-child(' + (i + 1) + ')')
    await tap('[data-side="2"]')
    await tap('[data-mode=game]')
    await wait(() => yj.hall.game.phase === 'ready' && yj.hall.game.moves.length === 1)
    assert.equal((await state()).difficulty, i)
    await shot('rival-' + i)
    if (i < 4) await home()
  }
  await board(1, 0)
  await wait(() => yj.hall.game.phase === 'ready' && yj.hall.game.moves.length === 3)
  await tap('#undo')
  await wait(() => yj.hall.game.moves.length === 1)
  await tap('#hint')
  assert(await evaluate(() => yj.hall.game.marked >= 0))
  await evaluate(() => events.Hide())
  assert(await evaluate(() => yj.doc.hidden && !yj.hall.syncGameplay()))
  await evaluate(() => events.Show({}))
  assert(await evaluate(() => !yj.doc.hidden && yj.hall.syncGameplay()))
  assert(logs.some((m) => m.startsWith('YJ_AI worker 4 ')))
  await start({
    noWorker: true,
    corrupt: 'court/island.bin',
    corruptions: 1,
    failLoads: 1,
    noCrypto: true,
  })
  await shot('resume')
  await tap('#begin')
  await ready()
  assert(logs.some((m) => m.includes('YJ retry court/island.bin')))
  await board(1, 0)
  await wait(() => yj.hall.game.phase === 'ready' && yj.hall.game.moves.length === 3)
  assert(logs.some((m) => m.startsWith('YJ_AI local 4 ')))
  await tap('#undo')
  await wait(() => yj.hall.game.moves.length === 1)
  assert.equal((await state()).difficulty, 4)
  assert.equal((await state()).moves, 1)
  assert.equal(await evaluate(() => yj.gl.getError()), 0)
  assert.deepEqual(errors, [])
  console.log('All five rivals, undo, hint, background handling and cold restore passed')
})

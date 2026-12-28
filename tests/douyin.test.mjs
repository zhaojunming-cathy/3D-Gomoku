import test from 'node:test'
import assert from 'node:assert/strict'
import { runInNewContext } from 'node:vm'
import { build } from 'esbuild'
import { modelAssets } from '../scripts/model-assets.mjs'
import { douyinPlatform } from '../scripts/douyin-platform.mjs'
import { challenge, count, Journey } from '../src/journey.ts'
import { gestures } from '../src/douyin/gestures.ts'
import { saveRound, reviewRound, summon } from '../src/douyin/round.ts'

// Load real GLBs, actors, materials, animation and the native Match in a JS
// context without window, document, Path2D, matchMedia or TextDecoder.
// Only canvas rasterization is a stub. The IDE tests cover actual rendering.
const data = new Map()
modelAssets((name, bytes) => data.set('models/' + name + '.bin', bytes), 1)
const bundle = await build({
  stdin: {
    resolveDir: process.cwd(),
    contents: [
      "export { NativeMatch, audio } from './src/douyin/graphics'",
      "export { loadModels } from './src/models'",
      "export { courtyard, animation } from './src/courtyard'",
      "export { boardPicker } from './src/pick'",
      "export { asPoint } from './src/game'",
    ].join('\n'),
  },
  bundle: true,
  write: false,
  format: 'iife',
  globalName: 'api',
  plugins: [douyinPlatform],
})
const paint = new Proxy(
  {},
  {
    get(_, name) {
      if (name === 'createLinearGradient' || name === 'createRadialGradient')
        return () => ({ addColorStop() {} })
      return () => {}
    },
  },
)
const tt = {
  createCanvas: () => ({ getContext: () => paint }),
  getSystemInfoSync: () => ({ windowWidth: 393, windowHeight: 852, pixelRatio: 2 }),
  getFileSystemManager: () => ({
    readFileSync: (path) => {
      assert.ok(data.has(path), path)
      return data.get(path)
    },
  }),
}
const api = runInNewContext(bundle.outputFiles[0].text + ';api', {
  tt,
  console,
  setTimeout,
  clearTimeout,
})
const { NativeMatch, audio, loadModels, courtyard, animation, boardPicker, asPoint } = api
await loadModels(
  () => {},
  true,
  async () => {},
)
const court = courtyard({ shadowMap: {} }, 1)
const { scene, rig } = court
rig.frameBothPlayers = true
rig.resize(393, 852)
const game = new NativeMatch(scene, rig, audio)
const animate = animation(court, { draw() {} }, game, { index: 0, draw() {} })
const pair = { mode: 'pair', side: 1, fox: 0 }

function solve(round) {
  game.start(round)
  const s = game.puzzle
  for (let tries = 0; tries <= s.line.length + 1 && !game.endedGame; tries++) {
    const next = s.line[game.moves.length - game.base]
    if (game.phase === 'ready') {
      assert.equal(game.suggestion(), next, s.title)
      game.tap(next)
    } else assert.equal(game.intent, next, s.title)
    game.update(0.79)
  }
  assert.equal(game.solved, true, String(round.key))
  assert.equal(game.score, 3)
  if (game.playingMovie) game.skip()
}
test('Douyin 3D Match solves all campaign and transformed daily positions', () => {
  for (let i = 0; i < count; i++) solve(challenge(i))
  for (let day = 0; day < 448; day++) {
    const date = new Date(Date.UTC(2026, 0, day + 1)).toISOString().slice(0, 10)
    solve(challenge(date))
  }
})
test('All five native rivals, restore, hint, undo and duplicate taps', async () => {
  const store = new Map()
  const storage = { getItem: (k) => store.get(k), setItem: (k, v) => store.set(k, v) }
  const j = new Journey(storage)
  for (let fox = 0; fox < 5; fox++) {
    game.start({ mode: 'game', side: 1, fox })
    game.tap(225)
    assert.equal(game.moves.length, 0)
    game.tap(112)
    game.tap(111)
    game.update(0.7)
    assert.equal(game.phase, 'thinking')
    saveRound(game, j)
    const restored = new Journey(storage)
    game.start(restored.current)
    await Promise.resolve()
    await Promise.resolve()
    assert.ok(game.intent >= 0 && game.intent < 225 && game.intent !== 112)
    game.update(1)
    game.update(1)
    assert.equal(game.moves.length, 2)
    assert.equal(game.phase, 'ready')
    game.tap(112)
    assert.equal(game.moves.length, 2)
    assert.ok(game.reveal() >= 0)
    game.undo()
    assert.equal(game.moves.length, 0)
  }
})
test('All 225 crossings are tappable at phone sizes with both characters in frame', () => {
  const pick = boardPicker(game)
  game.start(pair)
  for (const [w, h] of [
    [320, 568],
    [375, 667],
    [393, 852],
    [430, 932],
    [768, 1024],
  ]) {
    rig.resize(w, h)
    for (const shot of ['home', 'top', 'oblique']) {
      rig.preset(shot, undefined, 0)
      animate(0, 1)
      if (shot === 'home') assert.ok(game.hero.root.visible && game.fox.root.visible)
      for (let i = 0; i < 225; i++) {
        const p = asPoint(i).project(rig.camera)
        const x = ((p.x + 1) * w) / 2,
          y = ((1 - p.y) * h) / 2
        assert.ok(x > 0 && x < w && y > 0 && y < h)
        assert.equal(pick(x, y), i, [w, h, shot, i, x, y].join(' '))
      }
    }
  }
  rig.resize(393, 852)
})
test('Both real wins and both shortcuts use live guardian animations, freeze and replay', () => {
  for (const side of [1, 2]) {
    const journal = new Journey({ setItem() {} })
    const moves = side === 1 ? [0, 15, 1, 16, 2, 17, 3, 18, 4] : [15, 0, 16, 1, 17, 2, 18, 3, 36, 4]
    game.start(pair)
    for (const i of moves) {
      game.tap(i)
      game.update(0.7)
    }
    assert.equal(game.winner, side)
    assert.ok(game.playingMovie)
    saveRound(game, journal)
    game.skip()
    const review = reviewRound(game)
    review.seek(0)
    assert.equal(game.moves.length, 0)
    review.seek(moves.length - 1)
    assert.equal(game.moves.length, moves.length - 1)
    review.close()
    assert.equal(game.winner, side)
    game.replay()
    saveRound(game, journal)
    assert.equal(journal.pair.wins + journal.pair.losses, 1)
    const pending = (journal.current = { ...pair, played: [112] })
    summon(game, side)
    for (let i = 0; i < 95; i++) animate(1 / 30, 1)
    assert.ok(game.playingMovie)
    const actor = side === 1 ? game.fx.dragon : game.fx.phoenix
    const other = side === 2 ? game.fx.dragon : game.fx.phoenix
    assert.equal(actor.root.visible, true)
    assert.ok(!other?.root.visible)
    assert.equal(game.winner, side)
    const t = game.endT,
      angle = rig.now.angle,
      distance = rig.now.distance
    game.toggleFreeze()
    rig.orbit(72, 12)
    rig.zoom(0.8)
    animate(0.12, 1)
    assert.equal(game.endT, t)
    assert.notEqual(rig.now.angle, angle)
    assert.ok(rig.now.distance < distance)
    game.toggleFreeze()
    for (let i = 0; i < 135; i++) animate(1 / 30, 1)
    assert.equal(game.playingMovie, false)
    assert.equal(actor.root.visible, false)
    saveRound(game, journal)
    assert.equal(journal.current, pending)
    assert.equal(journal.earned, 0)
  }
})
test('Native drag, pinch, pan and cancellation never send a move', () => {
  const point = (x, y) => ({ clientX: x, clientY: y })
  const a = point(140, 400),
    b = point(240, 400)
  let taps = 0,
    rotated = 0,
    ratio = 1,
    pan = [0, 0]
  const input = gestures({
    button() {},
    touch: () => true,
    lens() {},
    release() {},
    tap() {
      taps++
    },
    orbit(dx) {
      rotated += dx
    },
    pinch(m, x, y) {
      ratio *= m
      pan = [x, y]
    },
  })
  input.start([a])
  input.move([b])
  input.end([], [b])
  assert.equal(rotated, 100)
  input.start([a])
  input.start([a, b])
  const c = point(100, 420),
    d = point(300, 420)
  input.move([point(115, 400), point(265, 400)])
  input.move([c, d])
  input.end([d], [c])
  input.end([], [d])
  assert.equal(ratio, 0.5)
  assert.deepEqual(pan, [10, 20])
  input.start([a])
  input.cancel()
  input.end([], [a])
  assert.equal(taps, 0)
  input.start([a])
  input.end([], [a])
  assert.equal(taps, 1)
})

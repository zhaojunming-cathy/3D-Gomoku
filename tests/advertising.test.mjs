import assert from 'node:assert/strict'
import { test } from 'node:test'
import { supportsAutoHints, allowsMidgame } from '../src/ad-placements.ts'
import { count } from '../src/journey.ts'
import { Advertising } from '../src/platform/advertising.ts'
import { crazyPlatform, fullLaunch } from '../src/platform/crazygames.ts'
import { installPlatform, platform } from '../src/platform/index.ts'

test('ad placements distinguish the tutorial, daily, retries, final level and multiplayer', () => {
  function check(game, hints, midgame) {
    const playing = { ...game, endedGame: false }
    const ended = { ...game, endedGame: true }
    assert.equal(supportsAutoHints(playing), hints)
    assert.equal(supportsAutoHints(ended), false)
    assert.equal(allowsMidgame(playing), false)
    assert.equal(allowsMidgame(ended), midgame)
  }
  for (const mode of ['intro', 'rival', 'friend']) check({ mode }, false, false)
  check({ mode: 'game', master: true }, false, false)
  check({ mode: 'game' }, true, true)
  check({ mode: 'pair' }, false, true)
  for (const solved of [true, false]) {
    check({ mode: 'puzzle', solved, puzzle: { key: '2026-12-28' } }, true, false)
    for (let key = 0; key < count; key++)
      check({ mode: 'puzzle', solved, puzzle: { key } }, key !== 0, solved && key > 0 && key < count - 1)
  }
})

test('Basic, offline and unavailable hosts cannot request either ad even after long play', (t) => {
  const original = platform
  t.after(() => installPlatform(original))
  const sdk = { environment: 'crazygames', game: {} }
  const ads = new Advertising()
  for (const adapter of [
    original,
    crazyPlatform(sdk),
    crazyPlatform(undefined, fullLaunch),
    crazyPlatform({ ...sdk, environment: 'disabled' }, fullLaunch),
    crazyPlatform({ ...sdk, game: { isOfflineMode: true } }, fullLaunch),
  ]) {
    installPlatform(adapter)
    for (const kind of ['rewarded', 'midgame']) assert.equal(ads.ready(kind, 3600), false)
  }
})

function mockAds(t) {
  const original = platform
  t.after(() => installPlatform(original))
  const calls = []
  const states = []
  const ad = { requestAd: (kind, callbacks) => calls.push({ kind, ...callbacks }) }
  installPlatform(crazyPlatform({ environment: 'local', game: {}, ad }, fullLaunch))
  const ads = new Advertising()
  const request = (kind, seconds) =>
    ads.request(
      kind,
      seconds,
      (on) => states.push(on ? 'block' : 'release'),
      (on) => states.push(on ? 'mute' : 'restore'),
    )
  return { ads, calls, states, request }
}

test('60s and 180s gates share the last request time, including a no-fill', async (t) => {
  const { ads, calls, request } = mockAds(t)
  for (const [kind, threshold] of [
    ['rewarded', 60],
    ['midgame', 180],
  ]) {
    assert.equal(ads.ready(kind, threshold - 0.001), false)
    assert.equal(ads.ready(kind, threshold), true)
  }
  const first = request('midgame', 180)
  calls[0].adStarted()
  calls[0].adFinished()
  assert.equal(await first, true)
  assert.equal(await request('rewarded', 239.999), false)
  const second = request('rewarded', 240)
  calls[1].adError()
  assert.equal(await second, false)
  assert.equal(await request('midgame', 419.999), false)
  assert.equal(ads.ready('midgame', 420), true)
  assert.deepEqual(
    calls.map((call) => call.kind),
    ['midgame', 'rewarded'],
  )
})

test('missing start and missing finish time out once, without affecting subsequent ads', async (t) => {
  t.mock.timers.enable({ apis: ['setTimeout'] })
  const { ads, calls, states, request } = mockAds(t)
  const loading = request('rewarded', 60)
  t.mock.timers.tick(14_999)
  assert(ads.busy)
  t.mock.timers.tick(1)
  assert.equal(await loading, false)
  assert.deepEqual(states, ['block', 'restore', 'release'])
  const showing = request('rewarded', 120)
  t.mock.timers.tick(12_000)
  calls[1].adStarted()
  calls[0].adStarted()
  calls[0].adFinished()
  t.mock.timers.tick(179_999)
  assert(ads.busy)
  assert.equal(await request('midgame', 500), false)
  t.mock.timers.tick(1)
  assert.equal(await showing, false)
  calls[1].adFinished()
  calls[1].adError()
  assert.deepEqual(states.slice(3), ['block', 'mute', 'restore', 'release'])
  assert.equal(ads.busy, false)
  const next = request('midgame', 300)
  calls[2].adStarted()
  calls[2].adFinished()
  assert.equal(await next, true)
  t.mock.timers.tick(180_000)
  assert.deepEqual(states.slice(7), ['block', 'mute', 'restore', 'release'])
})

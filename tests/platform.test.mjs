import { test } from 'node:test'
import assert from 'node:assert/strict'
import { Gameplay, installPlatform, platform } from '../src/platform/index.ts'

test('gameplay emits only transitions, one balanced pair for each play interval', () => {
  const original = platform
  const events = []
  try {
    installPlatform({ ...platform, gameplay: (value) => events.push(value) })
    const game = new Gameplay()
    for (const state of [false, true, true, false, false, true, false]) game.set(state)
    assert.deepEqual(events, [true, false, true, false])
    assert.ok(game.seconds >= 0)
  } finally {
    installPlatform(original)
  }
})

import { crazyPlatform, fullLaunch, withDeadline } from '../src/platform/crazygames.ts'
import { Advertising } from '../src/platform/advertising.ts'
test('Basic is offline-capable and excludes rooms, ads and custom fullscreen', async () => {
  const sdk = { environment: 'local', game: {}, data: {}, user: { systemInfo: { locale: 'ko-KR' } } }
  const basic = crazyPlatform(sdk)
  assert.equal(basic.progress, sdk.data)
  assert.equal(basic.channel, 'crazygames')
  assert.equal(basic.fullscreen, false)
  assert.equal(basic.advertise, undefined)
  assert.equal(basic.rooms, undefined)
  sdk.game.isOfflineMode = true
  assert.equal(crazyPlatform(sdk, fullLaunch).friends, false)
  assert.equal(
    crazyPlatform(
      {
        environment: 'disabled',
        get game() {
          throw Error()
        },
      },
      fullLaunch,
    ).friends,
    false,
  )
  assert.equal(await withDeadline(new Promise(() => {}), 5), undefined)
  assert.equal(await withDeadline(Promise.reject(new Error('offline')), 10), undefined)
})
test('Full accepts SDK v3 wrapped links and spoken numbers, rejecting ambiguous and standalone links', () => {
  const { rooms } = crazyPlatform({ environment: 'local', game: {} }, fullLaunch)
  const prefix =
    'https://www.crazygames.com/game/example?czy_invite=true&utm_source=invite&czy_invite_params='
  for (const value of [
    '００３４　２１７８',
    '00342178',
    prefix + 'yjRoom%3D00342178',
    'https://www.crazygames.com/game/example?yjRoom=00342178',
  ])
    assert.equal(rooms.parse(value), '00342178')
  for (const value of [
    '0034-217',
    prefix + 'yjRoom%3D00342178%26yjRoom%3D00342179',
    'https://example.test/#room=00342178',
  ])
    assert.equal(rooms.parse(value), undefined)
})
test('Full ad requests pause once, mute only on start, release on errors and ignore duplicate callbacks', async () => {
  const original = platform
  const events = []
  let callback
  const sdk = {
    environment: 'local',
    game: {},
    ad: {
      requestAd(kind, c) {
        callback = c
        events.push(kind)
      },
    },
  }
  const display = new Advertising()
  const request = (kind, t) =>
    display.request(
      kind,
      t,
      (v) => events.push(v ? 'pause' : 'resume'),
      (v) => events.push(v ? 'mute' : 'unmute'),
    )
  try {
    installPlatform(crazyPlatform(sdk, fullLaunch))
    assert.equal(await request('rewarded', 55), false)
    const first = request('rewarded', 65)
    assert.equal(await request('rewarded', 300), false)
    assert.deepEqual(events, ['pause', 'rewarded'])
    callback.adStarted()
    callback.adStarted()
    callback.adFinished()
    callback.adError()
    assert.equal(await first, true)
    assert.deepEqual(events, ['pause', 'rewarded', 'mute', 'unmute', 'resume'])
    assert.equal(await request('midgame', 180), false)
    const failed = request('midgame', 250)
    callback.adError()
    callback.adStarted()
    callback.adFinished()
    assert.equal(await failed, false)
    assert.equal(display.busy, false)
    assert.deepEqual(events.slice(-4), ['pause', 'midgame', 'unmute', 'resume'])
    sdk.ad.requestAd = () => {
      throw Error('offline')
    }
    assert.equal(await request('rewarded', 320), false)
    assert.equal(display.busy, false)
  } finally {
    installPlatform(original)
  }
})

import { languagePreference } from '../src/platform/language.ts'
test('platform defaults, isolated overrides and reset on a shared origin', () => {
  const values = new Map([['yijing_language', 'ja']])
  const store = {
    getItem: (key) => values.get(key) ?? null,
    setItem: (key, value) => values.set(key, value),
    removeItem: (key) => values.delete(key),
  }
  const prefs = (channel) => languagePreference(channel, store)
  const lang = (channel) => prefs(channel).resolve(['ko-KR']).current
  assert.equal(lang('web'), 'ja')
  assert.equal(lang(crazyPlatform(undefined).channel), 'en')
  assert.equal(lang('douyin'), 'zh')
  prefs('crazygames').choose('zh')
  prefs('douyin').choose('en')
  assert.equal(lang('crazygames'), 'zh')
  assert.equal(lang('douyin'), 'en')
  assert.equal(lang('web'), 'ja')
  for (const key of ['web', 'douyin', 'crazygames']) prefs(key).choose('auto')
  assert.equal(lang('crazygames'), 'en')
  assert.equal(lang('douyin'), 'zh')
  assert.equal(lang('web'), 'ko')
})

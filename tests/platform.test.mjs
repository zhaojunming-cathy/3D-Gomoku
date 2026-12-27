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

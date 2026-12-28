import test from 'node:test'
import assert from 'node:assert/strict'
import { Session } from '../src/douyin/match.ts'
import { challenge, count, Journey } from '../src/journey.ts'
test('Douyin plays every campaign solution with the original opponent', () => {
  for (let k = 0; k < count; k++) {
    const s = new Session(challenge(k))
    for (const i of s.puzzle.line) {
      if (s.outcome) break
      assert.equal(s.suggest(), i, 'level ' + k)
      assert.ok(s.play(i))
    }
    assert.ok(s.outcome?.solved, 'level ' + k)
  }
})
test('Douyin restore, undo, legal moves and same-device win', () => {
  const s = new Session({ mode: 'game', fox: 0, side: 1 })
  assert.ok(s.play(112))
  assert.ok(!s.play(112))
  assert.ok(!s.play(225))
  const store = new Map(),
    j = new Journey({ setItem: (k, v) => store.set(k, v) })
  j.current = s.snapshot()
  j.store()
  const t = new Session(new Journey({ getItem: (k) => store.get(k) }).current)
  assert.ok(!t.human)
  t.play(t.suggest())
  t.undo()
  assert.equal(t.ply, 0)
  const pair = new Session({ mode: 'pair', fox: 0, side: 1 })
  for (const i of [0, 15, 1, 16, 2, 17, 3, 18, 4]) pair.play(i)
  assert.equal(pair.outcome.winner, 1)
  assert.ok(!pair.play(20))
})
test('Douyin daily layouts and all five local rivals return legal moves', () => {
  for (let day = 0; day < 448; day++) {
    const date = new Date(Date.UTC(2026, 0, day + 1)).toISOString().slice(0, 10)
    const s = new Session(challenge(date))
    for (const i of s.puzzle.line) {
      if (s.outcome) break
      assert.equal(s.suggest(), i, date)
      assert.ok(s.play(i))
    }
    assert.ok(s.outcome?.solved, date)
  }
  for (let fox = 0; fox < 5; fox++) {
    const s = new Session({ mode: 'game', fox, side: 1 })
    s.play(112)
    assert.ok(s.play(s.suggest()))
    assert.ok(s.human)
  }
})

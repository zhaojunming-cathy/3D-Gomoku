import { test } from 'node:test'
import assert from 'node:assert/strict'
import { FrameBudget } from '../src/performance.ts'

function run(budget, seconds, rate) {
  for (let frame = 0; frame < Math.round(seconds * rate); frame++) budget.tick(1 / rate)
}

test('高分屏控制像素预算，锁定档不随帧率波动', () => {
  const b = new FrameBudget()
  for (const q of [0, 1, 2]) {
    b.resize(q, 2880, 1800, 2)
    assert(b.ratio ** 2 * 2880 * 1800 <= [960001, 1940001, 5400001][q])
    const start = b.ratio
    run(b, 12, 21)
    if (q === 1) assert.equal(b.ratio, b.floor)
    else assert.equal(b.ratio, start)
  }
  b.resize(2, 1920, 1080, 1)
  assert.equal(b.ratio, 1)
  b.resize(1, 390, 844, 3)
  assert.equal(b.ratio, 1.44)
})

test('忽略长时间挂起和零帧，持续低帧时降档，稳定后逐步恢复', () => {
  const b = new FrameBudget()
  b.resize(1, 1280, 800, 2)
  run(b, 2, 60)
  assert(Math.abs(b.fps - 60) < 0.01)
  for (const dt of [-0.04, 0, 0.33, 1, 4, 77]) assert.equal(b.tick(dt), false)
  assert.equal(b.ratio, b.ceiling)
  b.reset()
  run(b, 2, 27)
  assert(b.ratio < b.ceiling)
  run(b, 6, 24)
  assert.equal(b.ratio, b.floor)
  b.reset()
  run(b, 4, 60)
  assert.equal(b.ratio, b.floor)
  run(b, 4, 60)
  assert(b.ratio > b.floor && b.ratio < b.ceiling)
  run(b, 53, 60)
  assert.equal(b.ratio, b.ceiling)
})

test('连续几百毫秒一帧时仍能降低渲染分辨率', () => {
  const b = new FrameBudget()
  b.resize(1, 1792, 1120, 2)
  for (let i = 0; i < 18; i++) b.tick(0.43)
  assert.equal(b.ratio, b.floor)
  assert(b.fps > 2 && b.fps < 3)
  b.reset()
  const previous = b.ratio
  b.tick(25)
  assert.equal(b.ratio, previous)
})

test('升档后马上卡顿，会暂缓再升档', () => {
  const b = new FrameBudget()
  b.resize(1, 1280, 800, 2)
  run(b, 5, 28)
  run(b, 6.6, 60)
  assert(b.ratio > b.floor)
  run(b, 2, 18)
  assert.equal(b.ratio, b.floor)
  run(b, 19, 60)
  assert.equal(b.ratio, b.floor)
  run(b, 19, 60)
  assert(b.ratio > b.floor)
})

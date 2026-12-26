import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  id,
  readBoard,
  directions,
  through,
  lines,
  winner,
  demo,
  rivalDemo,
  xOf,
  zOf,
} from '../src/rules.ts'
import { rank, candidates } from '../src/ai.ts'
import { play, validTurn } from '../server/opponent.mjs'
for (const [dx, dz] of directions) {
  test('连接方向 ' + dx + ',' + dz, () => {
    const b = new Uint8Array(225)
    for (let i = -2; i < 2; i++) b[id(dx * i, dz * i)] = 1
    assert.equal(winner(b, 112), undefined)
    assert.equal(through(b, 112).find((l) => l.ids.length === 4).open.length, 2)
    b[id(dx * 2, dz * 2)] = 1
    assert.equal(winner(b, 112).ids.length, 5)
    b[id(dx * 3, dz * 3)] = 1
    assert.equal(winner(b, 112).ids.length, 6)
  })
}
test('编号换行与边界不能连线', () => {
  const b = new Uint8Array(225)
  for (let i = 13; i < 18; i++) b[i] = 2
  assert.equal(winner(b, 15), undefined)
  assert.deepEqual(
    lines(b).map((l) => l.open.length),
    [1, 1],
  )
  for (let i = 0; i < 225; i++) assert.equal(id(xOf(i), zOf(i)), i)
  assert.throws(() => readBoard([0, 0]))
})
test('试演合法，可从任一端取胜', () => {
  for (const m of [demo, rivalDemo]) {
    m.forEach((i, k) => assert.equal(winner(readBoard(m.slice(0, k + 1)), i), undefined))
  }
  const b = readBoard(demo)
  const p = id(2, 0)
  b[p] = 1
  for (const { i } of candidates(b, 1)) {
    b[i] = 2
    const free = through(b, p).find((l) => l.ids.length === 4).open
    assert.equal(free.length, 1)
    b[free[0]] = 1
    assert.equal(winner(b, free[0]).side, 1)
    b[free[0]] = b[i] = 0
  }
})
test('所有等级都必须拦截断四，并优先执行自己的必胜着', () => {
  const b = new Uint8Array(225)
  for (const x of [-2, -1, 1, 2]) b[id(x, 0)] = 1
  for (let level = 0; level < 3; level++)
    assert.deepEqual(
      candidates(b, level).map((m) => m.i),
      [112],
    )
  for (let x = -3; x <= 0; x++) b[id(x, 4)] = 2
  for (const m of candidates(b, 1)) assert.ok([id(-4, 4), id(1, 4)].includes(m.i))
})
test('搜索不修改棋局且候选均可用', () => {
  const b = readBoard(demo),
    copy = b.slice()
  const c = candidates(b, 2)
  assert(c.length && c.every((m) => !b[m.i]))
  assert.deepEqual(copy, b)
  assert.equal(rank(readBoard([]), 1)[0].i, 112)
})
test('服务端只发送棋谱，拒绝候选外的落点', async () => {
  const body = { moves: [0], choices: [1, 17] }
  assert.equal(validTurn(body), true)
  for (const m of [[0, 0], [225], ['bad'], [3, 4]]) assert.equal(validTurn({ ...body, moves: m }), false)
  const fake = (i) => async (url, req) => {
    assert.equal(new URL(url).host, 'api.deepseek.com')
    const data = JSON.parse(req.body)
    assert.deepEqual(JSON.parse(data.messages[1].content), body)
    return {
      ok: true,
      json: () => ({ choices: [{ message: { content: JSON.stringify({ i, text: '轮到我啦。' }) } }] }),
    }
  }
  assert.equal((await play({ ...body, other: 'local' }, 'test', fake(17))).i, 17)
  await assert.rejects(play(body, 'test', fake(8)))
})
test('上游请求失败只保留安全的状态标记，不回传原始消息', async () => {
  for (const [status, reason] of [
    [401, 'auth'],
    [402, 'balance'],
    [429, 'busy'],
    [502, 'unavailable'],
  ]) {
    const body = { moves: [112], choices: [111, 113, 97] }
    const mock = async (_url, options) => {
      assert.equal(JSON.parse(options.body).model, 'deepseek-flash')
      assert.equal(options.redirect, 'error')
      return {
        ok: false,
        status,
        json() {
          throw Error('不应读取失败消息')
        },
      }
    }
    await assert.rejects(play(body, 'dummy', mock), { message: 'remote unavailable', reason })
  }
})

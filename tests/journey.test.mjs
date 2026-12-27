import { test } from 'node:test'
import assert from 'node:assert/strict'
import { other, turn, winner, readBoard, lines, demo } from '../src/rules.ts'
import { campaign, dailyPool } from '../src/studies.ts'
import {
  study,
  count,
  keepers,
  perChapter,
  clue,
  response,
  Journey,
  challenge,
  rating,
  today,
} from '../src/journey.ts'
import { finishes, forcingLine } from '../src/tactics.ts'
import { candidates } from '../src/ai.ts'

function solve(s) {
  const m = s.start.slice(),
    b = readBoard(m)
  assert.equal(turn(m), s.side)
  assert.equal(
    lines(b).some((l) => l.ids.length >= 5),
    false,
    s.title,
  )
  assert.ok(s.limit >= 1 && s.limit <= 6 && s.line.length === s.limit * 2 - 1)
  const rival = other(s.side)
  for (const [ply, shown] of s.line.entries()) {
    const player = turn(m) === s.side
    const copy = b.slice()
    const choice = player ? clue(s, m, b) : response(s, m, b)
    assert.deepEqual(b, copy)
    assert.equal(choice, shown, s.title + ' ply ' + ply)
    assert.equal(b[choice], 0)
    if (s.defend && player) assert.deepEqual(finishes(b, rival), [choice])
    if (!player && !s.defend) {
      assert.equal(finishes(b, rival).length, 0, 'defender cannot win before the block')
      const forced = finishes(b, s.side)
      assert.ok(forced.includes(choice))
      if (ply === s.line.length - 2) assert.ok(forced.length > 1)
      else assert.equal(forced.length, 1)
    }
    b[choice] = turn(m)
    m.push(choice)
    const won = winner(b, choice)
    if (ply === s.line.length - 1 && !s.defend) assert.equal(won?.side, s.side)
    else assert.equal(won, undefined)
  }
  if (s.defend) assert.equal(finishes(b, rival).length, 0)
}
test('五卷共 60 关，棋谱不同且均有可验证的解法', () => {
  assert.equal(count, 60)
  assert.equal(count, keepers.length * perChapter)
  assert.equal(new Set(campaign.map(([title]) => title)).size, count)
  assert.equal(
    new Set(
      [...campaign.map((c) => c[2]), ...dailyPool.map((c) => c[1])].map((m) => readBoard(m).join('')),
    ).size,
    count + dailyPool.length,
  )
  for (let i = 0; i < count; i++) {
    const s = study(i)
    solve(s)
    if (!s.defend) {
      const b = readBoard(s.start),
        before = b.slice()
      assert.ok(forcingLine(b, s.side, s.limit).length, s.title)
      assert.equal(forcingLine(b, s.side, s.limit - 1).length, 0, s.title)
      assert.deepEqual(b, before)
    }
  }
})
test('每日 56 个独立局面，八种方位都可走通，按本地日期换题', () => {
  assert.equal(dailyPool.length, 56)
  for (let d = 0; d < 8 * dailyPool.length; d++) {
    const key = new Date((20000 + d) * 86400000).toISOString().slice(0, 10)
    const s = study(key)
    assert.deepEqual(s, study(key))
    solve(s)
  }
  assert.equal(today(new Date(2026, 11, 31, 23, 59)), '2026-12-31')
  assert.equal(today(new Date(2027, 0, 1, 0, 1)), '2027-01-01')
})
test('不照参考顺序走也可以赢，偏离防守路线对手立刻取胜', () => {
  const m = [...demo, 110],
    b = readBoard(m),
    s = study(0)
  const block = response(s, m, b)
  b[block] = 2
  m.push(block)
  const end = clue(s, m, b)
  b[end] = 1
  assert.equal(winner(b, end)?.side, 1)
  const hold = study(12),
    wrong = [...hold.start, 0],
    h = readBoard(wrong)
  const win = response(hold, wrong, h)
  h[win] = other(hold.side)
  assert.equal(winner(h, win)?.side, other(hold.side))
})
test('五档本地棋手都能执黑执白，优先得胜、拦截断四，高段找到连续冲四', () => {
  for (const side of [1, 2])
    for (const [level] of keepers.entries()) {
      const b = new Uint8Array(225)
      for (const i of [110, 111, 113, 114]) b[i] = other(side)
      assert.deepEqual(
        candidates(b, level, side).map((m) => m.i),
        [112],
      )
      for (const i of [154, 155, 157, 158]) b[i] = side
      assert.deepEqual(
        candidates(b, level, side).map((m) => m.i),
        [156],
      )
      assert.equal(candidates(new Uint8Array(225), level, side)[0].i, 112)
    }
  const s = study(59),
    b = readBoard(s.start),
    before = b.slice()
  assert.equal(candidates(b, 4, s.side)[0].i, forcingLine(b, s.side, 6)[0])
  assert.deepEqual(b, before)
})
test('最高星数、连胜日期、双方比分和可恢复棋谱分别保存', () => {
  let raw = ''
  const store = {
    getItem: () => raw,
    setItem: (_, v) => {
      raw = v
    },
  }
  const j = new Journey(store)
  j.complete(challenge(0), 1, true, rating(false, false))
  j.complete(challenge(0), 1, true, rating(true, true))
  assert.equal(j.earned, 3)
  assert.equal(j.next, 1)
  for (const date of ['2026-12-30', '2026-12-31', '2027-01-01']) j.complete(challenge(date), 1, true, 2)
  assert.equal(j.streak('2027-01-01'), 3)
  assert.equal(j.streak('2027-01-02'), 3)
  assert.equal(j.streak('2027-01-03'), 0)
  j.complete({ mode: 'pair', side: 1, fox: 0 }, 2, false, 0)
  j.complete({ mode: 'game', side: 2, fox: 4 }, 2, true, 0)
  j.current = { ...challenge(0), played: [114, 110], hinted: true, rewound: false }
  j.store()
  const reloaded = new Journey(store)
  assert.deepEqual(j.current, reloaded.current)
  assert.equal(reloaded.pair.losses, 1)
  assert.equal(reloaded.rivals[4].wins, 1)
  assert.equal(reloaded.earned, 3)
  const local = { mode: 'game', side: 1, fox: 1, played: [112], online: true }
  for (const value of [
    { ...local, played: [112, 112] },
    { ...local, played: [-1] },
    { ...local, played: [0, 15, 1, 16, 2, 17, 3, 18, 4] },
    { ...challenge(-0), key: 99, played: [] },
    { ...challenge('2026-12-31'), played: [] },
  ]) {
    raw = JSON.stringify({ current: value })
    assert.equal(new Journey(store, '2027-01-01').current, undefined)
  }
  raw = JSON.stringify({ current: local })
  assert.equal(new Journey(store).current?.online, undefined)
  raw = '{}xx'
  assert.equal(new Journey(store).earned, 0)
  assert.doesNotThrow(() =>
    new Journey({
      getItem() {
        throw Error()
      },
      setItem() {
        throw Error()
      },
    }).store(),
  )
})

test('同一点横向成活四、竖向已连五，必须优先取胜', () => {
  const b = new Uint8Array(225)
  for (const i of [110, 111, 113, 82, 97, 127, 142]) b[i] = 1
  for (const i of [150, 151, 152, 153]) b[i] = 2
  for (let level = 0; level < 5; level++) assert.equal(candidates(b, level, 1)[0].i, 112)
})
test('棋谱解说区分限手、漏防、强制应手与最终连五', async () => {
  const { describe } = await import('../src/notation.ts')
  const opening = study(0),
    n = opening.start.length,
    moves = [...opening.start, ...opening.line]
  assert.equal(describe(moves, 1, n, opening).points.length, 2)
  assert.match(describe(moves, 2, n, opening).text, /另一处/)
  assert.equal(describe(moves, 3, n, opening).won.length, 5)
  const one = study(1)
  assert.match(describe([...one.start, 0], 1, one.start.length, one).text, /用尽/)
  for (let i = 0; i < 60; i++) {
    const s = study(i),
      m = [...s.start, ...s.line]
    for (let j = 0; j <= s.line.length; j++) {
      const { text, won, points } = describe(m, j, s.start.length, s)
      assert(text)
      if (j === s.line.length && !s.defend) assert(won.length >= 5)
      assert(points.every((p) => !m.slice(0, s.start.length + j).includes(p)))
    }
  }
})

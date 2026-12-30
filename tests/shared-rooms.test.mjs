import { test } from 'node:test'
import assert from 'node:assert/strict'
import { defineGame, LinkError } from '../packages/online/index.ts'
import { decodeSignal, encodeSignal } from '../packages/online/peer.ts'

const rules = {
  game: 'weiqi',
  version: 2,
  maxPlies: 500,
  validate: (_, size, moves) => size === 19 && moves.every((n) => n >= -1 && n < 361),
}
const game = defineGame(rules)
test('棋种适配器校验版本、预设和棋谱，长棋谱不改变五子棋限制', async () => {
  const invite = game.invitation(1, 19, Array(300).fill(-1))
  assert.deepEqual(invite.moves.slice(0, 3), [2, 19, -1])
  assert.throws(() => game.invitation(2, 9), LinkError)
  assert.throws(() => game.invitation(2, 19, [361]), LinkError)
  assert.throws(() => game.invitation(2, 19, [1.2]), LinkError)
  assert.throws(() => game.invitation(2, 19, Array(501).fill(0)), LinkError)
  assert.throws(() => defineGame({ ...rules, game: 'gomoku' }), RangeError)
  const code = await encodeSignal({
    ...invite,
    type: 'offer',
    sdp: 'v=0\nm=application test\na=fingerprint:test\na=candidate:test',
  })
  await assert.rejects(decodeSignal(code, 'offer'), LinkError)
  assert.deepEqual((await decodeSignal(code, 'offer', 502)).moves, invite.moves)
})
test('拒绝跨游戏恢复、无效邀请码，存档按规则版本分开', () => {
  assert.notEqual(game.storageKey, defineGame({ ...rules, version: 1 }).storageKey)
  assert.throws(() => game.open({}, '12345678', { game: 'xiangqi', id: '12345678' }), LinkError)
  assert.throws(() => game.open({}, '1234'), LinkError)
})

import { test } from 'node:test'
import assert from 'node:assert/strict'
import { FriendRound } from '../src/friend-round.ts'
import { newInvitation, encodeSignal, decodeSignal } from '../src/peer.ts'

const sample = {
  ...newInvitation(2, [112, 128]),
  type: 'offer',
  sdp: 'v=0\r\nm=application 9 UDP/DTLS/SCTP webrtc-datachannel\r\na=fingerprint:sha-256 example\r\na=candidate:1 1 udp 1 192.0.2.1 1234 typ host\r\n',
}

test('邀请码和应答码可互通，能处理换行、网址和错误类型', async () => {
  const code = await encodeSignal(sample)
  assert.match(code, /^YJ1-I-[a-zA-Z0-9_-]+$/)
  assert.deepEqual(await decodeSignal('https://example.test/#invite=' + code, 'offer'), sample)
  assert.deepEqual(await decodeSignal(code.slice(0, 50) + ' \n' + code.slice(50), 'offer'), sample)
  const answer = { ...sample, type: 'answer' }
  const response = await encodeSignal(answer)
  assert.match(response, /^YJ1-A-/)
  assert.deepEqual(await decodeSignal(response, 'answer'), answer)
  await assert.rejects(decodeSignal(response, 'offer'), /邀请码无效/)
  await assert.rejects(decodeSignal(code, 'answer'), /应答码无效/)
  await assert.rejects(decodeSignal(code.slice(0, -10), 'offer'))
})

test('拒绝媒体通道、非法数据、超长连接码和过量解压内容', async () => {
  for (const invalid of [
    { sdp: 'v=0' },
    { sdp: sample.sdp + 'm=audio 9 UDP/TLS/RTP/SAVPF 111\r\n' },
    { sdp: sample.sdp + 'a=abc:' + 'x'.repeat(50000) },
    { side: 3 },
    { id: null },
    { moves: new Array(225).fill(1) },
  ])
    await assert.rejects(decodeSignal(await encodeSignal({ ...sample, ...invalid }), 'offer'))
  await assert.rejects(decodeSignal('YJ1-I-' + 'x'.repeat(20000), 'offer'))
})

test('联机双方拒绝越界、重复、越权或旧版本的落子', () => {
  const r = new FriendRound(1)
  assert(r.myTurn)
  assert.throws(() => r.apply({ action: 'move', rev: 0, point: 112 }, 2))
  assert.throws(() => r.apply({ action: 'accept', rev: 0 }, 1))
  assert.throws(() => r.apply({ action: 'ask', rev: 0 }, 1))
  r.apply({ action: 'move', rev: 0, point: 112 }, 1)
  assert(!r.myTurn)
  assert.throws(() => r.apply({ action: 'move', rev: 0, point: 113 }, 2))
  for (const point of [-1, 1.1, '2', 225, 112, null, undefined, NaN])
    assert.throws(() => r.apply({ action: 'move', rev: 1, point }, 2))
  assert.throws(() => r.apply({ action: 'reset', rev: 1 }, 2))
  assert.deepEqual(r.moves, [112])
  assert.equal(r.rev, 1)
})

test('悔棋需对方同意，回到申请者上次落子之前，版本仍单调递增', () => {
  const r = new FriendRound(2, [112, 111])
  const act = (actor, action) => r.apply({ action, rev: r.rev }, actor)
  act(2, 'ask')
  assert.throws(() => act(2, 'accept'))
  act(1, 'decline')
  assert.deepEqual(r.moves, [112, 111])
  act(2, 'ask')
  assert.equal(act(1, 'accept'), 'undo')
  assert.deepEqual(r.moves, [112])
  assert(!r.canAsk(2))
  act(1, 'ask')
  act(2, 'accept')
  assert.deepEqual(r.moves, [])
  assert.equal(r.rev, 2)
})

test('同时申请和在途落子不会卡住棋局', () => {
  const a = new FriendRound(1, [112, 113])
  const b = new FriendRound(2, [112, 113])
  const ask = { action: 'ask', rev: 0 }
  a.apply(ask, 1)
  b.apply(ask, 2)
  assert.equal(a.apply(ask, 2), 'crossed')
  assert.equal(b.apply(ask, 1), 'crossed')
  assert(a.myTurn)
  const move = { action: 'move', rev: 0, point: 99 }
  b.apply(ask, 2)
  a.apply(move, 1)
  b.apply(move, 1)
  assert.equal(a.apply(ask, 2), 'stale')
  assert.deepEqual(a.moves, b.moves)
  assert(b.myTurn)
})

test('拒绝终局续下和非法续局，换色再战和认输得到相同结果', () => {
  const history = [0, 15, 1, 16, 2, 17, 3, 18]
  for (const illegal of [[112, 112], [-1], [...history, 4], [...history, 4, 19]])
    assert.throws(() => new FriendRound(1, illegal))
  for (const side of [1, 2]) {
    const r = new FriendRound(side, history)
    r.apply({ action: 'move', point: 4, rev: 0 }, 1)
    assert(r.finished)
    assert.throws(() => r.apply({ action: 'move', rev: 1, point: 19 }, 2))
    r.apply({ action: 'ask', rev: 1 }, 1)
    assert.equal(r.apply({ action: 'accept', rev: 1 }, 2), 'rematch')
    assert.equal(r.side, 3 - side)
    assert(!r.finished)
    assert.throws(() => r.apply({ action: 'resign', rev: 2 }, 2))
    r.apply({ action: 'resign', rev: 2 }, 1)
    assert(r.finished)
    assert.equal(r.resigned, 1)
  }
})

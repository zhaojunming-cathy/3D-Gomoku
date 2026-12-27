import { test } from 'node:test'
import assert from 'node:assert/strict'
import { Messages, randomToken, roomId } from '../src/room-link.ts'

test('一条邀请可用链接或房间码分享，凭证不能混入邀请', () => {
  const id = randomToken()
  assert.match(id, /^[0-9a-f]{32}$/)
  assert.equal(roomId('https://example.test/path/#room=' + id), id)
  assert.equal(roomId(' YJ2-' + id + '\n'), id)
  for (const invalid of [
    id + '1',
    id.slice(1),
    'https://example.test/?room=' + id,
    '#room=' + id + '&seat=' + randomToken(),
    'YJ1-I-' + id,
    '',
  ])
    assert.equal(roomId(invalid), undefined)
})
test('重复的直连和云端操作只会处理一次，换色、悔棋也不会回退序号', () => {
  const a = new Messages(),
    b = new Messages()
  const applied = []
  const append = (data) => applied.push(data)
  for (let i = 0; i < 25; i++) {
    const packet = JSON.stringify({ rev: i, action: i % 2 ? 'move' : 'ask' })
    const [seq, data] = JSON.parse(a.record(packet))
    if (i < 18) b.receive({ seq, items: [data] }, append)
  }
  b.receive(a.sent, append)
  b.receive(a.sent, append)
  assert.equal(applied.length, 25)
  assert.equal(b.received, 25)
  assert.equal(a.sent.items.length, 8)
  const saved = new Messages(JSON.parse(JSON.stringify(b)))
  saved.receive(a.sent, append)
  assert.equal(applied.length, 25)
  assert.throws(() => new Messages().receive(a.sent, append))
})
test('跳号、过长或畸形消息不会污染进度', () => {
  const m = new Messages()
  for (const log of [
    { seq: -1, items: [] },
    { seq: 3, items: ['1'] },
    { seq: '1', items: ['1'] },
    { seq: 1, items: [null] },
    { seq: 1, items: ['x'.repeat(161)] },
  ])
    assert.throws(() => m.receive(log, () => {}))
  assert.equal(m.received, 0)
})

import { newRoomCode, wireId, publicBase } from '../src/invite.ts'
test('数字码保留前导零、接受四位分组和全角，长链接继续有效', () => {
  for (const code of [
    '00342178',
    '0034-2178',
    '００３４　２１７８',
    '#room=00342178',
    'https://play.example/game/#room=00342178',
    'https://www.crazygames.com/game/example?yjRoom=00342178',
  ])
    assert.equal(roomId(code), '00342178')
  for (const code of [
    '0034',
    '003421789',
    '+00342178',
    '00342178#seat=1',
    '0034\n2178',
    'file://a#room=00342178',
  ])
    assert.equal(roomId(code), undefined)
  for (let i = 0; i < 100; i++) {
    const code = newRoomCode()
    assert.match(code, /^\d{8}$/)
    assert.match(wireId(code), /^[a-f0-9]{32}$/)
  }
  const old = randomToken()
  assert.equal(wireId(old), old)
})
test('换域名、端口和目录后分享实际游戏路径，离线使用指定备用站点', () => {
  const base = 'https://new.example/game/'
  for (const url of [
    'file:///tmp/index.html',
    'http://localhost:8080/',
    'https://127.0.0.1:5000/',
    'http://[::1]/',
  ])
    assert.equal(publicBase(new URL(url), base), base)
  for (const url of ['https://demo.example/gomoku/', 'http://192.168.0.2:4000/games/play.html'])
    assert.equal(publicBase(new URL(url + '?token=ignored#map'), base), url)
})

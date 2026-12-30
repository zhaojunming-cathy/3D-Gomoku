// Only disposable random rooms, never production player data.
import assert from 'node:assert/strict'
import { randomBytes } from 'node:crypto'
import { roomKey, roomOrigin } from '../packages/online/room-config.ts'

const token = () => randomBytes(16).toString('hex')
const room_id = token(),
  host = token(),
  guest = token()
const games = ['xiangqi', 'weiqi', 'animal_chess', 'gomoku']
async function call(game_id, seat_key, action, payload = {}) {
  const endpoint = game_id ? 'game_room' : 'gomoku_room'
  const response = await fetch(roomOrigin + '/rest/v1/rpc/' + endpoint, {
    method: 'POST',
    headers: { apikey: roomKey, 'Content-Type': 'application/json' },
    body: JSON.stringify({ game_id, room_id, seat_key, action, payload }),
    signal: AbortSignal.timeout(15000),
  })
  assert.equal(response.status, 200)
  return response.json()
}
const offer = { id: token().slice(0, 24), side: 1, code: '', moves: [1] }
try {
  assert.equal((await call('unknown', host, 'create', offer)).error, 'invalid')
  assert.equal(
    (await call('weiqi', host, 'create', { ...offer, moves: Array(1025).fill(1) })).error,
    'invalid',
  )
  for (const [i, game] of games.entries()) {
    const moves = game === 'weiqi' ? Array(361).fill(360) : [i]
    assert.equal((await call(game, guest, 'claim')).error, 'expired')
    assert.equal((await call(game, host, 'create', { ...offer, moves })).mode, 'waiting')
  }
  for (const [i, game] of games.entries()) {
    const { offer: received } = await call(game === 'gomoku' ? undefined : game, guest, 'claim')
    assert.deepEqual(received.moves, game === 'weiqi' ? Array(361).fill(360) : [i])
    assert.equal((await call(game, token(), 'close')).error, 'expired')
    assert.equal(
      (await call(game, host, 'relay', { seq: 1, after: 0, items: [game] })).mode,
      'relay',
    )
  }
  for (const game of games) {
    const { log } = await call(game, guest, 'relay', { seq: 0, after: 0, items: [] })
    assert.deepEqual(log, { seq: 1, items: [game] })
  }
  console.log('Same room and seat IDs isolated across four games, legacy bridge and relay passed')
} finally {
  await Promise.all(games.map((game) => call(game, host, 'close')))
}

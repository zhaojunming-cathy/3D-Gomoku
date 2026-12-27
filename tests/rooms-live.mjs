// Opt-in integration check. Uses only the published API and our disposable room.
import assert from 'node:assert/strict'
import { randomBytes } from 'node:crypto'
import { roomKey, roomOrigin } from '../src/room-config.ts'
const token = () => randomBytes(16).toString('hex')
const room_id = token(),
  host = token(),
  a = token(),
  b = token()
const call = async (seat_key, action, payload = {}) => {
  const res = await fetch(roomOrigin + '/rest/v1/rpc/gomoku_room', {
    method: 'POST',
    headers: { apikey: roomKey, 'Content-Type': 'application/json' },
    body: JSON.stringify({ room_id, seat_key, action, payload }),
    signal: AbortSignal.timeout(12000),
  })
  if (!res.ok) throw Error('Room RPC status ' + res.status + ' ' + (await res.text()).slice(0, 180))
  return res.json()
}
const offer = { id: randomBytes(12).toString('hex'), side: 1, moves: [], code: 'YJ1-I-sample' }
try {
  assert.equal((await call(host, 'create', offer)).mode, 'waiting')
  assert.equal((await call(host, 'create', offer)).mode, 'waiting')
  const seats = await Promise.all([call(a, 'claim'), call(b, 'claim')])
  const [guest, other] = seats[0].mode === 'joining' ? [a, b] : [b, a]
  assert.equal(seats.filter((s) => s.error === 'taken').length, 1)
  assert.deepEqual((await call(guest, 'claim')).offer, offer)
  assert.equal((await call(other, 'read')).error, 'expired')
  assert.equal((await call(other, 'close')).error, 'expired')
  assert.equal((await call(host, 'answer', { code: 'YJ1-A-test' })).error, 'invalid')
  assert.equal((await call(guest, 'answer', { code: 'YJ1-A-test' })).mode, 'answered')
  assert.equal((await call(host, 'read')).answer, 'YJ1-A-test')
  assert.equal((await call(guest, 'direct')).mode, 'direct')
  assert.deepEqual(await call(host, 'read'), { mode: 'direct', answer: null })
  const empty = { after: 0, items: [], seq: 0 }
  const first = { seq: 1, items: ['{"rev":0,"action":"move","point":112}'] }
  assert.equal((await call(host, 'relay', { ...empty, ...first })).age, null)
  assert.equal((await call(host, 'relay', empty)).mode, 'relay')
  assert.equal((await call(guest, 'direct')).mode, 'relay')
  assert.deepEqual((await call(guest, 'relay', empty)).log, first)
  assert.equal((await call(guest, 'relay', { ...empty, after: 1 })).log, null)
  assert.equal((await call(guest, 'relay', { ...empty, seq: 3 })).error, 'invalid')
  console.log(
    'Live room passed: exclusive claim, no foreign reads, answer, direct, relay and duplicate suppression',
  )
} finally {
  await call(host, 'close')
}
assert.equal((await call(a, 'claim')).error, 'expired')
console.log('Closed room cannot be reopened.')

// Offline authoring aid. Emits candidate studies and complete proof lines.
// The selected, named positions ship in src/studies.ts. No generation runs at boot.
import { finishes, threats, forcingLine } from '../src/tactics.ts'
import { id, inside, winner, other, xOf, zOf, directions } from '../src/rules.ts'
let seed = 943016
const random = () => (seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 4294967296
const pick = (a) => a[Math.floor(random() * a.length)]
const int = (n) => Math.floor(random() * n)
function hold(board, side, count) {
  const op = other(side)
  const result = []
  for (let k = 0; k < count; ++k) {
    if (finishes(board, side).length) return []
    const block = finishes(board, op)
    if (block.length !== 1) return []
    result.push(block[0])
    board[block[0]] = side
    if (k === count - 1) break
    // The opponent keeps up the attack, but cannot ignore a counter-threat.
    const att = threats(board, op),
      danger = finishes(board, side)
    if (danger.length > 1) return []
    const possible = [...att].filter(
      ([i, ends]) => ends.length === 1 && (!danger.length || danger[0] === i),
    )
    if (!possible.length) return []
    const [i] = pick(possible)
    board[i] = op
    result.push(i)
  }
  return result
}
function position() {
  const min = 6 + int(10)
  const side = random() < 0.68 ? 1 : 2
  const size = 2 * min + (side === 1 ? 0 : 1)
  const board = new Uint8Array(225),
    moves = []
  const x = int(6) - 3,
    z = int(6) - 3
  let tries = 0
  while (moves.length < size && ++tries < 160) {
    let cx = x + int(9) - 4,
      cz = z + int(9) - 4
    if (moves.length && random() < 0.71) {
      const p = pick(moves),
        [dx, dz] = pick(directions),
        k = pick([-1, 1, -1, 1, -2, 2])
      cx = xOf(p) + k * dx
      cz = zOf(p) + k * dz
    }
    const i = id(cx, cz)
    if (!inside(cx, cz) || board[i] || Math.hypot(cx, cz) > 8.1) continue
    board[i] = 1 + (moves.length % 2)
    if (winner(board, i)) return
    moves.push(i)
  }
  if (moves.length !== size) return
  const wins = finishes(board, side)
  const danger = finishes(board, other(side))
  if (wins.length || danger.length > 1) return
  const line = forcingLine(board, side, 6, 360)
  let tag = ''
  if (line.length) {
    const depth = (line.length + 1) / 2
    const [a, b, c] = line.slice(-3)
    const same = (xOf(b) - xOf(a)) * (zOf(c) - zOf(a)) === (xOf(c) - xOf(a)) * (zOf(b) - zOf(a))
    if (depth === 2 && same && line.slice(1).every((j) => [1, 15, 16, 14].includes(Math.abs(j - a))))
      return
    const kind = same ? 'open' : 'fork'
    tag = (danger.length ? 'counter' : 'win') + depth + kind
    return { tag, moves, line }
  }
  if (danger.length) {
    for (const k of [4, 3, 2]) {
      const path = hold(board.slice(), side, k)
      if (path.length) return { tag: 'hold' + k, moves, line: path }
    }
  }
}
const limit = Number(process.argv[2] || 12000)
const counts = {}
for (let i = 0; i < limit; i++) {
  const p = position()
  if (!p) continue
  if ((counts[p.tag] || 0) >= 120) continue
  counts[p.tag] = (counts[p.tag] || 0) + 1
  console.log(JSON.stringify(p))
}
console.error(counts)

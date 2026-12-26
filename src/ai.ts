import { type Board, type Side, directions, through, inside, id, xOf, zOf, other } from './rules.ts'
const WIN = 1000000
// Score open runs and broken fours that share the hypothetical move.
function score(b: Board, i: number, s: Side) {
  let total = 0,
    threes = 0,
    fours = 0
  for (const l of through(b, i, s)) {
    const n = l.ids.length,
      ends = l.open.length
    if (n >= 5) return WIN
    if (n === 4 && ends === 2) return 110000
    let four = n === 4 && ends === 1,
      three = n === 3 && ends === 2
    let space = 0,
      seq = ''
    for (let t = -4; t <= 4; t++) {
      const x = xOf(i) + l.dx * t,
        z = zOf(i) + l.dz * t
      const v = t === 0 ? s : inside(x, z) ? b[id(x, z)] : 3
      seq += v === s ? 'X' : v === 0 ? '.' : '#'
    }
    for (let j = 0; j <= 4; j++) {
      const a = seq.slice(j, j + 5)
      if (a.includes('#')) continue
      space++
      if (a.split('X').length === 5) four = true
    }
    if (!space) continue
    if (seq.includes('.XX.X.') || seq.includes('.X.XX.')) three = true
    if (four) {
      fours++
      total += 5200
    } else if (three) {
      threes++
      total += 1850
    } else total += (n === 3 ? 300 : n === 2 ? 90 : 7) * ends + space * 3
  }
  if (fours >= 2) return 94000
  if (fours && threes) return 62000
  if (threes >= 2) return 30000
  return total
}
export function rank(b: Board, side: Side) {
  const seen = new Set<number>()
  for (let i = 0; i < 225; i++)
    if (b[i]) {
      for (const [dx, dz] of directions)
        for (const k of [-2, -1, 1, 2]) {
          const x = xOf(i) + k * dx,
            z = zOf(i) + k * dz
          if (inside(x, z) && !b[id(x, z)]) seen.add(id(x, z))
        }
    }
  if (!seen.size && !b[112]) seen.add(112)
  const all = Array.from(seen, (i) => {
    const attack = score(b, i, side),
      defend = score(b, i, other(side))
    const value =
      attack >= WIN
        ? WIN * 3
        : defend >= WIN
          ? WIN * 2 + attack
          : Math.max(attack, defend * 0.93) +
            Math.min(attack, defend) * 0.18 -
            (Math.abs(xOf(i)) + Math.abs(zOf(i))) * 0.8
    return { i, attack, defend, value }
  })
  return all.sort((a, b) => b.value - a.value)
}
export function candidates(b: Board, difficulty: number) {
  const list = rank(b, 2)
  if (!list.length) return []
  if (list[0].attack >= WIN) return list.filter((m) => m.attack >= WIN)
  if (list[0].defend >= WIN) return list.filter((m) => m.defend >= WIN)
  const top = list.slice(0, 8)
  if (difficulty === 0) return top.slice(0, 5)
  if (difficulty === 2) {
    for (const m of top) {
      b[m.i] = 2
      const replies = rank(b, 1).slice(0, 4)
      let worst = 0
      for (const r of replies) {
        b[r.i] = 1
        const answer = rank(b, 2)[0]
        worst = Math.max(
          worst,
          r.attack * 0.78 + r.value * 0.36 - (answer ? Math.min(answer.attack, WIN) * 0.67 : 0),
        )
        b[r.i] = 0
      }
      b[m.i] = 0
      m.value -= worst
    }
    top.sort((a, b) => b.value - a.value)
  }
  return top
    .filter((m, i) => !i || m.value >= top[0].value - Math.max(20, top[0].value * 0.12))
    .slice(0, 3)
}

import { directions, id, inside, other, type Board, type Side } from './rules.ts'

// Every possible run of five, indexed by intersection. The same scanner powers
// the campaign verifier, in-game clues and the strongest local opponents.
const runs: number[][] = []
const touching = Array.from({ length: 225 }, () => [] as number[][])
for (const [dx, dz] of directions)
  for (let z = -7; z <= 7; z++)
    for (let x = -7; x <= 7; x++) {
      if (!inside(x + 4 * dx, z + 4 * dz)) continue
      const run = Array.from({ length: 5 }, (_, k) => id(x + k * dx, z + k * dz))
      runs.push(run)
      for (const i of run) touching[i].push(run)
    }

// Collect distinct points, not windows. A gap on a line of six may belong to
// two windows but can be stopped with a single stone.
export function finishes(board: Board, side: Side, at?: number) {
  const out: number[] = []
  outer: for (const run of at === undefined ? runs : touching[at]) {
    let gap = -1
    for (let k = 0; k < 5; k++) {
      const i = run[k]
      if (board[i] === side) continue
      if (board[i] || gap !== -1) continue outer
      gap = i
    }
    if (gap !== -1 && !out.includes(gap)) out.push(gap)
  }
  return out
}

// A move → the points that will win on the following turn.
export function threats(board: Board, side: Side) {
  const result = new Map<number, number[]>()
  const add = (a: number, b: number) => {
    const list = result.get(a)
    if (!list) result.set(a, [b])
    else if (!list.includes(b)) list.push(b)
  }
  outer: for (const run of runs) {
    let a = -1,
      b = -1
    for (let k = 0; k < 5; k++) {
      const i = run[k]
      if (board[i] === side) continue
      if (board[i] || b !== -1) continue outer
      if (a < 0) a = i
      else b = i
    }
    if (b !== -1) {
      add(a, b)
      add(b, a)
    }
  }
  return result
}

// Find a shortest sequence of consecutive forcing fours, including the forced
// replies. After a fork the defender can stop either point, never both.
// This is a bounded tactical search, not a claim of perfect Gomoku play.
export function forcingLine(board: Board, side: Side, limit: number, maxNodes = 1800): number[] {
  const rival = other(side)
  let budget = maxNodes
  const search = (left: number, danger: number[]): number[] => {
    if (left < 2 || danger.length > 1 || --budget < 0) return []
    const choices = threats(board, side)
    if (danger.length) {
      const required = choices.get(danger[0])
      if (!required) return []
      choices.clear()
      choices.set(danger[0], required)
    }
    for (const [i, next] of choices) if (next.length >= 2) return [i, next[0], next[1]]
    if (left < 3) return []
    let best: number[] = []
    for (const [i, [block]] of choices) {
      if (budget <= 0) break
      board[i] = side
      board[block] = rival
      const rest = search(left - 1, finishes(board, rival, block))
      board[i] = board[block] = 0
      if (rest.length) {
        best = [i, block, ...rest]
        if (best.length <= 5) break
        left = (best.length - 1) / 2
      }
    }
    return best
  }
  if (limit <= 0) return []
  const end = finishes(board, side)[0]
  if (end !== undefined) return [end]
  return search(limit, finishes(board, rival))
}

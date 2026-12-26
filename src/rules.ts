export type Side = 1 | 2
export type Board = Uint8Array
export const N = 15
export const directions = [
  [1, 0],
  [0, 1],
  [1, 1],
  [1, -1],
]
export const id = (x: number, z: number) => x + 7 + (z + 7) * N
export const xOf = (i: number) => (i % N) - 7
export const zOf = (i: number) => Math.floor(i / N) - 7
export const other = (s: Side): Side => (s === 1 ? 2 : 1)
export const inside = (x: number, z: number) => Math.abs(x) <= 7 && Math.abs(z) <= 7
export const turn = (moves: number[]): Side => (moves.length % 2 === 0 ? 1 : 2)
export interface Line {
  ids: number[]
  open: number[]
  side: Side
  dx: number
  dz: number
}
export function readBoard(moves: number[]) {
  const b = new Uint8Array(N * N)
  for (let k = 0; k < moves.length; k++) {
    const i = moves[k]
    if (!Number.isInteger(i) || i < 0 || i >= 225 || b[i]) throw Error('落点无效')
    b[i] = (k % 2) + 1
  }
  return b
}
export function through(b: Board, i: number, side: Side = b[i] as Side): Line[] {
  if (!side) return []
  return directions.map(([dx, dz]) => {
    const ids = [i],
      open: number[] = []
    for (const d of [-1, 1]) {
      let x = xOf(i) + dx * d,
        z = zOf(i) + dz * d
      while (inside(x, z)) {
        const j = id(x, z)
        if (b[j] !== side) {
          if (!b[j]) open.push(j)
          break
        }
        if (d < 0) ids.unshift(j)
        else ids.push(j)
        x += dx * d
        z += dz * d
      }
    }
    return { ids, open, side, dx, dz }
  })
}
export function lines(b: Board) {
  const result: Line[] = []
  for (let i = 0; i < b.length; i++) {
    if (!b[i]) continue
    for (const l of through(b, i)) if (l.ids[0] === i && l.ids.length > 1) result.push(l)
  }
  return result
}
export function winner(b: Board, last: number) {
  return through(b, last).find((l) => l.ids.length >= 5)
}
export function threat(l: Line) {
  if (l.ids.length >= 5) return 5
  if (!l.open.length) return 0
  if (l.ids.length === 4) return 3 + l.open.length * 0.5
  return l.ids.length - 1 + l.open.length * 0.5
}
export const demo = [
  id(0, 0),
  id(0, -1),
  id(-1, 0),
  id(-1, 1),
  id(-2, -1),
  id(1, 1),
  id(1, -2),
  id(2, -1),
  id(2, 2),
  id(-2, 2),
  id(1, 0),
  id(-1, -2),
]
// Arm the opponent with an open four. A player can defend either end, never both.
export const rivalDemo = [
  id(0, 1),
  id(0, 0),
  id(-1, -1),
  id(-1, 0),
  id(2, -1),
  id(1, 0),
  id(3, 2),
  id(2, 0),
  id(1, 2),
  id(-2, 2),
]

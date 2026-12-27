import { readBoard, turn, other, through, winner } from './rules.ts'
import { finishes } from './tactics.ts'
import { sideName, teaching, type Study } from './journey.ts'

// Describe the position reached, including unplanned moves. The player can
// compare a missed block with the example, even after winning another way.
export function describe(moves: number[], ply: number, base: number, s?: Study) {
  if (!ply) return { text: s ? teaching(s) : '从天元附近起手，观察双方怎样争夺棋路。', points: [] }
  const before = moves.slice(0, base + ply - 1)
  const point = moves[base + ply - 1],
    board = readBoard(before),
    side = turn(before)
  const defender = other(side)
  const stopped = finishes(board, defender).includes(point)
  board[point] = side
  const won = winner(board, point)
  const name = sideName(side) + '棋'
  if (won)
    return {
      text:
        name +
        (won.dx === 0 ? '纵向' : won.dz === 0 ? '横向' : '斜向') +
        '连成' +
        (won.ids.length > 5 ? '长连' : '五子') +
        '，取胜。',
      points: [],
      won: won.ids,
    }
  const danger = finishes(board, defender)
  if (danger.length)
    return {
      text: stopped ? '挡住了一端，另一处仍可成五。' : '漏掉了对方的成五点，下一手就有危险。',
      points: danger,
    }
  const points = finishes(board, side)
  if (s && ply === s.line.length && !s.defend)
    return {
      text: points.length
        ? '手数已用尽。红圈里还差一子，试试更快的走法。'
        : '手数已用尽，看看参考解法怎样抢先连五。',
      points,
    }
  if (s?.defend && side === s.side && ply === s.line.length)
    return { text: '最后一处缺口也封住了，对手已无法直接成五。', points: [] }
  if (points.length >= 2) return { text: '同时留下两个成五点，对方一手无法封住。', points }
  if (points.length)
    return {
      text: stopped
        ? '封住对手，又留下自己的成五点，反守为攻。'
        : '再下一子就能连五，迫使对方立刻封堵。',
      points,
    }
  if (stopped) return { text: name + '封住成五点，挡下了对方的攻势。', points }
  const line = through(board, point)
  const alive = line.filter((l) => l.ids.length === 3 && l.open.length === 2).length
  if (alive)
    return {
      text: alive > 1 ? '两条活三交会，接下来可以从两个方向进攻。' : '三子相连，两端都还有空位。',
      points,
    }
  if (ply === 1 && !base)
    return {
      text: point === 112 ? '黑棋落在天元，向四个方向展开。' : '黑棋先行，争夺可以向外延伸的空间。',
      points,
    }
  return {
    text: line.some((l) => l.ids.length > 1) ? name + '接上了同色棋子。' : name + '在这里布下一子。',
    points,
  }
}

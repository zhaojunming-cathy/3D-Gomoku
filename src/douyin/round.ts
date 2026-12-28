import type { Match } from '../game'
import type { Journey } from '../journey'
import { id, type Side } from '../rules.ts'

// An exhibition is a real final move and follows Match.arrive -> victory.
// It never touches the current round, stats or campaign stars.
export function summon(game: Match, side: Side) {
  const line = [-2, -1, 0, 1].map((x) => id(x, 0))
  const others = [id(-1, 1), id(0, 1), id(1, -1), id(0, -1), id(2, 2)]
  const moves: number[] = []
  for (let i = 0; i < line.length; i++)
    moves.push(...(side === 1 ? [line[i], others[i]] : [others[i], line[i]]))
  if (side === 2) moves.push(others[4])
  game.begin(side === 1 ? 'intro' : 'rival', moves)
  game.speech = ''
  game.update(0)
  game.launch(id(2, 0))
}
export function saveRound(game: Match, journal: Journey) {
  if (game.demo || game.flying || game.settled) return
  if (game.endedGame) {
    journal.complete(game.snapshot(), game.winner, game.solved, game.score)
    game.settled = true
  } else {
    journal.current = game.snapshot()
    journal.store()
  }
}

// Use the same 3D stones and threat effects when stepping through the review.
// Restore the end state without firing a second victory or granting stars.
export function reviewRound(game: Match) {
  const { moves, phase, winner, win, held, message } = game
  const actual = moves.slice()
  let line = actual,
    ply = actual.length - game.base
  function seek(n: number) {
    ply = Math.max(0, Math.min(line.length - game.base, n))
    game.reset(line.slice(0, game.base + ply))
  }
  return {
    get ply() {
      return ply
    },
    get total() {
      return line.length - game.base
    },
    get example() {
      return line !== actual
    },
    seek,
    switchLine() {
      if (!game.puzzle) return
      line = line === actual ? [...game.puzzle.start, ...game.puzzle.line] : actual
      seek(line === actual ? line.length : 1)
    },
    close() {
      game.reset(actual)
      Object.assign(game, {
        phase,
        winner,
        win,
        held,
        message,
        settled: true,
        ended: game.t - 6.12,
        endT: 6.12,
      })
    },
  }
}

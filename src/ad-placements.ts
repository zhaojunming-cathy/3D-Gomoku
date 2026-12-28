import type { Match } from './game'
import { count } from './journey.ts'

// These choices belong to Gomoku. The platform only manages timing and playback.
type Game = Pick<Match, 'mode' | 'master' | 'puzzle' | 'endedGame'>

export function supportsAutoHints(game: Game) {
  if (game.endedGame || game.master) return false
  if (game.mode === 'game') return true
  const key = game.puzzle?.key
  return game.mode === 'puzzle' && key !== undefined && key !== 0
}

export function allowsMidgame(game: Game & Pick<Match, 'solved'>) {
  if (!game.endedGame || game.master) return false
  if (game.mode === 'game' || game.mode === 'pair') return true
  const key = game.puzzle?.key
  return game.mode === 'puzzle' && game.solved && typeof key === 'number' && key > 0 && key < count - 1
}

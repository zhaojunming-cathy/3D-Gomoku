import { readBoard, turn, other, winner, type Side } from '../rules.ts'
import { study, clue, response, type Round } from '../journey.ts'
import { finishes } from '../tactics.ts'
import { candidates } from '../ai.ts'

export class Session {
  readonly puzzle
  readonly start
  moves: number[]
  outcome?: { winner: number; solved: boolean; line: number[] }
  constructor(publicRound: Round) {
    this.round = { ...publicRound }
    this.puzzle = publicRound.key === undefined ? undefined : study(publicRound.key)
    this.start = this.puzzle?.start ?? []
    this.moves = this.start.concat(publicRound.played ?? [])
  }
  round: Round
  get board() {
    return readBoard(this.moves)
  }
  get side() {
    return turn(this.moves)
  }
  get human() {
    return this.round.mode === 'pair' || this.side === this.round.side
  }
  get ply() {
    return this.moves.length - this.start.length
  }
  get remaining() {
    return (this.puzzle?.limit ?? 0) - Math.ceil(this.ply / 2)
  }
  snapshot(): Round {
    return { ...this.round, played: this.moves.slice(this.start.length) }
  }
  undo() {
    if (!this.ply || this.outcome) return
    const n = this.round.mode === 'pair' || !this.human ? 1 : 2
    this.moves.length -= Math.min(n, this.ply)
    this.round.rewound = true
  }
  suggest() {
    const s = this.puzzle,
      b = this.board
    const move = s ? (this.human ? clue(s, this.moves, b) : response(s, this.moves, b)) : undefined
    if (move !== undefined && move >= 0 && !b[move]) return move
    if (!this.moves.length) return 112
    const choices = candidates(b, this.human ? 2 : this.round.fox, this.side)
    return choices[0]?.i ?? b.indexOf(0)
  }
  play(i: number) {
    if (this.outcome || !Number.isInteger(i) || this.board[i] !== 0) return false
    const side: Side = this.side,
      human = this.human
    this.moves.push(i)
    const b = this.board,
      win = winner(b, i)
    if (win) this.outcome = { winner: side, solved: human, line: win.ids }
    else if (this.moves.length === 225) this.outcome = { winner: 0, solved: false, line: [] }
    else if (this.puzzle && human && this.remaining <= 0) {
      if (!this.puzzle.defend) this.outcome = { winner: 0, solved: false, line: [] }
      else if (!finishes(b, other(side)).length) this.outcome = { winner: 0, solved: true, line: [] }
    }
    return true
  }
}

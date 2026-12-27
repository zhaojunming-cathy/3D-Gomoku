import { other, readBoard, turn, winner, type Side } from './rules.ts'

// One reliable, ordered channel per match. The revision does not go backwards
// on undo or rematch. A late packet must never apply to a new position.
export type Action = 'move' | 'ask' | 'accept' | 'decline' | 'resign'
export type Packet = { rev: number; action: Action; point?: number }

export class FriendRound {
  side: Side
  moves: number[] = []
  rev = 0
  asking?: Side
  resigned?: Side
  finished = false

  constructor(side: Side, history: number[] = []) {
    if ((side !== 1 && side !== 2) || !Array.isArray(history) || history.length >= 225)
      throw Error('棋局无效')
    this.side = side
    for (const point of history) this.place(point)
    if (this.finished) throw Error('棋局已结束')
  }

  private place(point: number) {
    if (this.finished) throw Error('棋局已结束')
    const board = readBoard([...this.moves, point])
    this.moves.push(point)
    this.finished = !!winner(board, point) || this.moves.length === 225
  }

  get myTurn() {
    return !this.finished && !this.asking && turn(this.moves) === this.side
  }

  // Return to just before the requester's most recent move.
  undoCount(side: Side) {
    return turn(this.moves) === side ? 2 : 1
  }

  canAsk(side: Side) {
    return !this.asking && (this.finished || this.moves.length >= this.undoCount(side))
  }

  apply(packet: Packet, actor: Side) {
    const { action, rev, point } = packet
    // A request and the opponent's next move can cross in transit.
    if (action === 'ask' && rev === this.rev - 1 && this.rev > 0) return 'stale'
    if (rev !== this.rev) throw Error('棋局版本不同')
    if (action === 'ask') {
      if (this.asking === other(actor)) {
        this.asking = undefined
        return 'crossed'
      }
      if (!this.canAsk(actor)) throw Error('请求无效')
      this.asking = actor
      return 'asked'
    }
    if (action === 'accept' || action === 'decline') {
      if (this.asking !== other(actor)) throw Error('没有待处理的请求')
      const requester = this.asking
      this.asking = undefined
      if (action === 'decline') return 'declined'
      this.rev++
      if (this.finished) {
        this.side = other(this.side)
        this.moves = []
        this.finished = false
        this.resigned = undefined
        return 'rematch'
      }
      this.moves.splice(-this.undoCount(requester))
      return 'undo'
    }
    if (this.finished || turn(this.moves) !== actor || this.asking === actor) throw Error('回合无效')
    if (action === 'move' && point !== undefined) this.place(point)
    else if (action === 'resign') {
      this.resigned = actor
      this.finished = true
    } else throw Error('操作无效')
    this.asking = undefined
    this.rev++
    return action
  }
}

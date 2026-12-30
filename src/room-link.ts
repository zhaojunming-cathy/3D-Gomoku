import { GameRoom, type Events, type RoomResume } from '../packages/online/room-link.ts'
export { Messages, randomToken, roomId, type Log, type RoomResume } from '../packages/online/room-link.ts'

// friends.ts validates the replay against the current board and rules.
export class RoomLink extends GameRoom {
  constructor(id: string, events: Events, saved?: RoomResume, hosted = false) {
    super({ game: 'gomoku', maxMoves: 224, validate: () => true }, id, events, saved, hosted)
  }
}

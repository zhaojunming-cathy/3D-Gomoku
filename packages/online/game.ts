import { newRoomCode, roomId } from './invite.ts'
import { LinkError, newInvitation, type Invitation } from './peer.ts'
import { GameRoom, type Events, type GameId, type RoomResume } from './room-link.ts'

// V1 for new games. The invitation array is [protocol version, rule preset, ...replay].
// Gomoku uses its original unframed replay via src/room-link.ts.
export type Rules = {
  game: Exclude<GameId, 'gomoku'>
  version: number
  maxPlies: number
  validate(side: 1 | 2, preset: number, replay: readonly number[]): boolean
}
const integer = (n: number) => Number.isSafeInteger(n) && Math.abs(n) <= 999999999

export function defineGame({ game, version, maxPlies, validate }: Rules) {
  if (
    !['xiangqi', 'weiqi', 'animal_chess'].includes(game) ||
    !integer(version) ||
    version < 1 ||
    !integer(maxPlies) ||
    maxPlies < 0 ||
    maxPlies > 1022
  )
    throw new RangeError('联机配置无效')
  const check = ({ side, moves }: Invitation) => {
    if (
      !Array.isArray(moves) ||
      moves.length < 2 ||
      moves.length > maxPlies + 2 ||
      moves[0] !== version ||
      !moves.every(integer) ||
      JSON.stringify(moves).length + moves.length - 1 > 5500
    )
      return false
    return validate(side, moves[1], moves.slice(2))
  }
  const profile = { game, version, maxMoves: maxPlies + 2, validate: check }
  const invalid = () => new LinkError('邀请信息无效，请重新邀请。')
  return {
    storageKey: 'yijing:' + game + ':v' + version,
    invitation(side: 1 | 2, preset: number, replay: readonly number[] = []) {
      const offer = newInvitation(side, [version, preset, ...replay])
      if ((side !== 1 && side !== 2) || !check(offer)) throw invalid()
      return offer
    },
    open(events: Events, input = newRoomCode(), saved?: RoomResume, relayOnly = false) {
      const id = roomId(input)
      if (!id || id.length !== 8) throw invalid()
      return new GameRoom(profile, id, events, saved, relayOnly)
    },
  }
}

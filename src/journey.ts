import { campaign, dailyPool } from './studies.ts'
import { id, other, readBoard, turn, winner, xOf, zOf, type Board, type Side } from './rules.ts'
import { finishes, forcingLine } from './tactics.ts'

export const keepers = [
  {
    name: '阿绯',
    rank: '初识',
    scene: '春日云庭',
    chapter: '云庭初会',
    style: '先学连子，再学封路',
    greeting: '先让你一手，可别小看我呀。',
  },
  {
    name: '青篁',
    rank: '入门',
    scene: '竹溪听雨',
    chapter: '竹影回锋',
    style: '稳守棋路，见隙进攻',
    greeting: '听，竹叶落在棋盘上了。',
  },
  {
    name: '金栗',
    rank: '进阶',
    scene: '枫渡晚灯',
    chapter: '枫桥双杀',
    style: '擅长双杀，喜欢抢攻',
    greeting: '灯火亮起前，分个高下吧！',
  },
  {
    name: '霜铃',
    rank: '高手',
    scene: '霁雪千峰',
    chapter: '雪岭追击',
    style: '推演应手，步步紧逼',
    greeting: '看清每一条斜线。',
  },
  {
    name: '星阑',
    rank: '宗师',
    scene: '星河月海',
    chapter: '星河问鼎',
    style: '深算连攻，提前封堵',
    greeting: '愿与你下到星河尽头。',
  },
] as const
export const perChapter = 12
export const count = campaign.length
export const digits = (v: number) => String(v).padStart(2, '0')
export const sideName = (side: Side) => (side === 1 ? '黑' : '白')
export const today = (d = new Date()) =>
  d.getFullYear() + '-' + digits(d.getMonth() + 1) + '-' + digits(d.getDate())
const epochDay = (s: string) => Math.floor(Date.parse(s + 'T00:00:00Z') / 86400000)
export interface Study {
  key: number | string
  title: string
  kind: string
  start: number[]
  line: number[]
  limit: number
  side: Side
  fox: number
  defend: boolean
}
export function study(key: number | string): Study {
  let title: string, kind: string, start: number[], line: number[], fox: number
  if (typeof key === 'number') {
    ;[title, kind, start, line] = campaign[key]
    fox = Math.floor(key / perChapter)
  } else {
    const day = epochDay(key)
    const pool = dailyPool.length
    // Cycle through all base positions before reflecting or rotating a repeat.
    const symmetry = Math.floor(day / pool) & 7
    const transform = (i: number) => {
      const x = xOf(i) * (symmetry & 1 ? -1 : 1)
      const z = zOf(i) * (symmetry & 2 ? -1 : 1)
      return symmetry & 4 ? id(z, x) : id(x, z)
    }
    const base = dailyPool[(((day * 23) % pool) + pool) % pool]
    title = '每日一局'
    kind = base[0]
    start = base[1].map(transform)
    line = base[2].map(transform)
    fox = ((day % 5) + 5) % 5
  }
  return {
    key,
    title,
    kind,
    start,
    line,
    fox,
    limit: (line.length + 1) / 2,
    side: turn(start),
    defend: kind === '守阵',
  }
}

export const goalText = (s: Study, left = s.limit) =>
  s.defend ? '守住 ' + left + ' 手' : left + ' 手内连五'

export function puzzleStatus(s: Study, left: number) {
  // A one-move puzzle's category and objective would both say "Win in 1".
  const cue = s.kind === '一手胜' ? '执' + sideName(s.side) : s.kind
  return cue + ' · ' + (left > 0 ? goalText(s, left) : '最后一手')
}

export function teaching(s: Study) {
  if (s.key === 0) return '先连成两端都空的四子，再从另一端取胜。'
  if (s.defend) return '挡住对手每一次冲四，守到最后一手。'
  if (s.kind === '双杀') return '让两条棋路交在一起，留出两个取胜点。'
  if (s.kind === '反击') return '挡住对方的必胜点，同时给自己造出冲四。'
  if (s.kind === '一手胜') return '看准缺口，横、竖或斜向连成五子。'
  if (s.kind === '活四') return '四子连成一线，两端都要留有空位。'
  return '连续冲四，让对手每一步都只能防守。'
}

function onLine(s: Study, moves: number[]) {
  return moves.slice(s.start.length).every((i, k) => s.line[k] === i)
}

// The line is a reproducible example, never a required sequence. On another
// variation the defender still wins immediately or blocks a real threat.
export function response(s: Study, moves: number[], board: Board) {
  const win = finishes(board, other(s.side))[0]
  if (win !== undefined) return win
  const block = finishes(board, s.side)
  if (onLine(s, moves)) {
    const shown = s.line[moves.length - s.start.length]
    if (shown !== undefined && !board[shown] && (!block.length || block.includes(shown))) return shown
  }
  return block[0] ?? forcingLine(board, other(s.side), 4, 180)[0]
}

export function clue(s: Study, moves: number[], board: Board) {
  const ply = moves.length - s.start.length
  if (onLine(s, moves)) return s.line[ply] ?? -1
  if (s.defend) return finishes(board, other(s.side))[0] ?? -1
  return forcingLine(board, s.side, s.limit - ply / 2)[0] ?? -1
}

export type Round = {
  mode: 'game' | 'pair' | 'puzzle'
  fox: number
  side: Side
  key?: number | string
  played?: number[]
  hinted?: boolean
  rewound?: boolean
  online?: boolean
  master?: boolean
}
export function challenge(key: number | string): Round {
  const s = study(key)
  return { mode: 'puzzle', key, fox: s.fox, side: s.side }
}
export const rating = (hinted: boolean, rewound: boolean) => 3 - Number(hinted) - Number(rewound)
type Stats = { wins: number; losses: number; draws: number }
const blank = (): Stats => ({ wins: 0, losses: 0, draws: 0 })
const finiteCount = (n: unknown) => (typeof n === 'number' && Number.isSafeInteger(n) && n > 0 ? n : 0)
const stars = (v: unknown) => Math.min(3, finiteCount(v))

function restore(raw: Round | undefined, date: string) {
  if (
    !raw ||
    !['game', 'pair', 'puzzle'].includes(raw.mode) ||
    !Array.isArray(raw.played) ||
    ![1, 2].includes(raw.side) ||
    !Number.isInteger(raw.fox) ||
    !keepers[raw.fox] ||
    raw.played.length > 224
  )
    return
  let moves: number[] = []
  const round: Round = { mode: raw.mode, side: raw.side, fox: raw.fox, played: raw.played }
  if (raw.mode === 'puzzle') {
    if (raw.key === undefined) return
    if (
      typeof raw.key === 'number' ? !Number.isInteger(raw.key) || !campaign[raw.key] : raw.key !== date
    )
      return
    const s = study(raw.key)
    if (raw.played.length >= s.line.length) return
    Object.assign(round, challenge(raw.key), { hinted: !!raw.hinted, rewound: !!raw.rewound })
    moves = s.start
  }
  try {
    const b = readBoard(moves)
    let next = turn(moves)
    for (const i of raw.played) {
      if (!Number.isInteger(i) || i < 0 || i >= 225 || b[i]) return
      b[i] = next
      if (winner(b, i)) return
      next = other(next)
    }
  } catch {
    return
  }
  // Network play is always opt-in. A restored game is local.
  return round
}

const storageKey = 'yijing_journey_v1'
export class Journey {
  stars = Array<number>(count).fill(0)
  selected = 0
  rivals = keepers.map(blank)
  pair = blank()
  days: Record<string, number> = {}
  current?: Round
  writable = true
  private storage?: Pick<Storage, 'getItem' | 'setItem'>
  constructor(storage?: Pick<Storage, 'getItem' | 'setItem'>, date = today()) {
    this.storage = storage
    try {
      const r = JSON.parse(storage?.getItem(storageKey) || '{}')
      this.stars = this.stars.map((_, i) => stars(r?.stars?.[i]))
      this.selected = Math.min(count - 1, finiteCount(r?.selected))
      for (const [i, s] of [...this.rivals, this.pair].entries()) {
        const old = i === keepers.length ? r?.pair : r?.rivals?.[i]
        for (const key of ['wins', 'losses', 'draws'] as const) s[key] = finiteCount(old?.[key])
      }
      for (const [day, n] of Object.entries(r?.days ?? {}))
        if (/^\d{4}-\d{2}-\d{2}$/.test(day) && stars(n)) this.days[day] = stars(n)
      this.current = restore(r?.current, date)
    } catch {
      /* Recover from a malformed or inaccessible save. */
    }
    if (!storage) this.writable = false
  }
  store() {
    const { stars, selected, rivals, pair, days, current } = this
    try {
      this.storage?.setItem(storageKey, JSON.stringify({ stars, selected, rivals, pair, days, current }))
    } catch {
      this.writable = false
    }
  }
  get earned() {
    return this.stars.reduce((a, b) => a + b, 0)
  }
  get cleared() {
    return this.stars.filter(Boolean).length
  }
  get next() {
    const empty = this.stars.indexOf(0)
    return this.stars[this.selected] ? (empty < 0 ? this.selected : empty) : this.selected
  }
  streak(date = today()) {
    let day = epochDay(date) - (this.days[date] ? 0 : 1),
      total = 0
    while (this.days[new Date(day * 86400000).toISOString().slice(0, 10)]) {
      day--
      total++
    }
    return total
  }
  complete(round: Round, winner: number, solved: boolean, score: number) {
    this.current = undefined
    if (round.mode === 'puzzle') {
      const { key } = round
      if (solved && typeof key === 'number') {
        this.stars[key] = Math.max(this.stars[key], score)
        this.selected = Math.min(count - 1, key + 1)
      } else if (solved && typeof key === 'string') this.days[key] = Math.max(this.days[key] || 0, score)
    } else {
      const pair = round.mode === 'pair'
      const stats = pair ? this.pair : this.rivals[round.fox]
      if (!winner) stats.draws++
      else if (winner === (pair ? 1 : round.side)) stats.wins++
      else stats.losses++
    }
    this.store()
  }
}

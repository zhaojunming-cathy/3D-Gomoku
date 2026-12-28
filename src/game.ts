import * as T from 'three'
import { V } from './art'
import {
  demo,
  rivalDemo,
  turn,
  type Side,
  type Line,
  lines,
  other,
  id,
  readBoard,
  threat,
  through,
  winner,
  xOf,
  zOf,
} from './rules.ts'
import { candidates, rank } from './ai.ts'
import { clue, keepers, rating, response, sideName, study, type Round, type Study } from './journey.ts'
import { finishes, forcingLine } from './tactics.ts'
import { Spirits, type Stone, accent } from './spirits'
import { Tinglan } from './tinglan'
import { Fox } from './fox'
import { Magic } from './effects'
import { CameraRig } from './view'
import { localRival } from './local-rival'
import type { Sound } from './audio'
export type GameAudio = Pick<
  Sound,
  'cancel' | 'tone' | 'pluck' | 'land' | 'win' | 'chatter' | 'greeting' | 'unlock' | 'frozen' | 'ctx'
> & { music: Pick<Sound['music'], 'pause'> }
export type FriendStart = Omit<Round, 'mode'> & { mode: 'friend' }
export type Mode = Round['mode'] | 'intro' | 'rival' | 'friend'
export const asPoint = (i: number) => (i >= 0 ? new V(xOf(i), 0, zOf(i)) : new V())
export class Match {
  hero: Tinglan
  fox: Fox
  fx: Magic
  team: Spirits
  audio: GameAudio
  rig: CameraRig
  t = 0
  hover = -1
  pressed = false
  difficulty = 1
  board = readBoard([])
  moves: number[] = []
  mode: Mode = 'game'
  phase: 'ready' | 'flying' | 'thinking' | 'win' | 'draw' | 'limit' | 'held' = 'ready'
  flying?: Stone
  win?: Line
  ended = -1
  endT = -1
  winner = 0
  cue = -1
  cueEnd = -1
  thinkUntil = 0
  intent = -1
  human: Side = 1
  puzzle?: Study
  usedHint = false
  rewound = false
  marked = -1
  settled = false
  held = false
  get keeper() {
    return keepers[this.difficulty]
  }
  get used() {
    return Math.ceil((this.moves.length - this.base) / 2)
  }
  get remaining() {
    return this.puzzle ? this.puzzle.limit - this.used : 0
  }
  get solved() {
    return this.held || this.winner === this.human
  }
  get score() {
    return this.solved ? rating(this.usedHint, this.rewound) : 0
  }
  friendMove?: (point: number) => void
  get canUndo() {
    if (this.mode === 'friend') return false
    return (
      this.moves.length > this.base &&
      !(this.mode === 'game' && this.human === 2 && this.moves.length === 1)
    )
  }
  snapshot(): Round {
    return {
      mode: this.mode === 'pair' ? 'pair' : this.puzzle ? 'puzzle' : 'game',
      fox: this.difficulty,
      side: this.human,
      key: this.puzzle?.key,
      played: this.moves.slice(this.base),
      hinted: this.usedHint,
      rewound: this.rewound,
    }
  }
  speech = ''
  speechUntil = 0
  message = ''
  cinema = true
  directing = false
  frozen = false
  reduced: boolean
  online = false
  master = false
  remote = false
  networkInfo = ''
  setOnline(enabled: boolean) {
    this.online = !!localRival && this.master && enabled
    this.networkInfo = ''
    if (!enabled) {
      this.abort?.abort()
      this.abort = undefined
      this.remote = false
      this.aiWords = ''
    }
    this.change()
  }
  aiWords = ''
  requestId = 0
  private stopSearch?: () => void
  abort?: AbortController
  lastTouch = -10
  change = () => {}
  constructor(scene: T.Scene, rig: CameraRig, audio: GameAudio, reduced = false) {
    this.reduced = reduced
    this.audio = audio
    this.fox = new Fox(scene)
    this.hero = new Tinglan(scene)
    this.fx = new Magic(scene)
    this.team = new Spirits(scene)
    this.rig = rig
    this.cinema = !this.reduced
  }
  get demo() {
    return this.mode === 'intro' || this.mode === 'rival'
  }
  get base() {
    if (this.puzzle) return this.puzzle.start.length
    return this.mode === 'intro' ? demo.length : this.mode === 'rival' ? rivalDemo.length : 0
  }
  get next() {
    return turn(this.moves)
  }
  get last() {
    return this.moves[this.moves.length - 1] ?? -1
  }
  get hint() {
    if (this.phase !== 'ready') return -1
    if (this.marked >= 0) return this.marked
    if (this.puzzle?.key === 0) return this.suggestion()
    if (this.mode !== 'intro') return -1
    if (this.moves.length === demo.length) return id(2, 0)
    if (this.moves.length !== demo.length + 2) return -1
    const i = through(this.board, this.moves[this.moves.length - 2]!).find(
      (l) => l.ids.length === 4 && l.open.length,
    )
    return i?.open[0] ?? -1
  }
  suggestion() {
    if (this.phase !== 'ready') return -1
    if (this.puzzle) return clue(this.puzzle, this.moves, this.board)
    return forcingLine(this.board, this.next, 4, 280)[0] ?? rank(this.board, this.next)[0]?.i ?? -1
  }
  reveal() {
    const i = this.suggestion()
    if (i >= 0) {
      this.marked = i
      if (this.puzzle?.key !== 0) this.usedHint = true
      this.audio.pluck(659.25, 0, 0.08)
      if (this.puzzle?.defend) this.say('封住这个缺口，我就连不成五子了。', 2.61)
      else this.change()
    }
    return i
  }
  get endedGame() {
    return (
      this.phase === 'win' || this.phase === 'draw' || this.phase === 'limit' || this.phase === 'held'
    )
  }
  get playingMovie() {
    return this.phase === 'win' && this.endT < 5.9
  }
  get focus() {
    return asPoint(this.win ? this.win.ids[Math.floor(this.win.ids.length / 2)] : this.last)
  }
  say(text: string, seconds = 3.1) {
    this.speech = text
    this.speechUntil = this.t + seconds
    this.change()
  }
  start(round: Round | FriendStart) {
    this.mode = round.mode
    this.puzzle = round.mode === 'puzzle' ? study(round.key!) : undefined
    this.human = this.puzzle?.side ?? round.side
    this.difficulty = this.puzzle?.fox ?? round.fox
    this.master = !!localRival && round.mode === 'game' && !!round.master
    this.online = this.master && !!round.online
    this.usedHint = !!round.hinted
    this.rewound = !!round.rewound
    if (this.cinema && this.puzzle?.limit === 1 && !this.puzzle.defend) this.fx.prepare(this.human)
    this.fox.dress(this.difficulty)
    this.hero.hold(this.mode === 'pair' ? 1 : this.human)
    this.reset([...(this.puzzle?.start ?? []), ...(round.played ?? [])])
    this.rig.preset('home', new V(), this.reduced ? 0 : 0.54)
    if (round.mode === 'friend') return
    if (!round.played?.length && round.mode !== 'pair') this.audio.greeting(this.difficulty)
    this.say(
      round.played?.length
        ? '接着上一手吧。'
        : this.online
          ? '请赐教。'
          : round.mode === 'pair'
            ? '黑方先行，我来观棋。'
            : this.puzzle?.key === 0
              ? '瞧，金色花印亮了！'
              : this.puzzle?.defend
                ? '我来进攻，你来守。'
                : this.puzzle
                  ? '你执' + sideName(this.human) + '，请落子。'
                  : this.human === 2
                    ? '我执黑，先行一步。'
                    : this.keeper.greeting,
      3.35,
    )
    if (this.mode !== 'pair' && this.next !== this.human) void this.think()
  }
  // Scripted positions are kept for the two short films and the model gallery.
  begin(mode: Exclude<Mode, 'puzzle' | 'friend'>, game?: number[]) {
    this.mode = mode
    this.puzzle = undefined
    this.usedHint = this.rewound = false
    this.human = 1
    this.master = false
    if (mode !== 'game') {
      this.online = false
      this.difficulty = 0
    }
    this.fox.dress(0)
    this.hero.hold(1)
    this.reset(game ?? (mode === 'intro' ? demo : mode === 'rival' ? rivalDemo : []))
    this.rig.preset('home', new V(), this.reduced ? 0 : 0.72)
    this.say(
      mode === 'intro'
        ? '敢再靠近一步吗？'
        : mode === 'rival'
          ? '我有两条路，你能守住吗？'
          : '黑方先手。',
      3,
    )
  }
  cancelReply() {
    this.requestId++
    this.stopSearch?.()
    this.abort?.abort()
    this.abort = undefined
    this.remote = false
  }
  reset(moves: number[]) {
    if (this.frozen) this.toggleFreeze()
    this.cancelReply()
    this.networkInfo = ''
    this.aiWords = ''
    this.audio.cancel()
    this.phase = 'ready'
    this.marked = -1
    this.settled = this.held = false
    this.lastTapped = -1
    this.lastTouch = -10
    this.win = undefined
    this.ended = -1
    this.endT = -1
    this.winner = 0
    this.flying = undefined
    this.hover = -1
    this.pressed = false
    this.directing = false
    this.fox.thinking = false
    this.hero.action = this.hero.tapped = -20
    this.fox.dizzy = this.fox.action = this.fox.happy = this.fox.worried = this.fox.tapped = -20
    this.speech = ''
    this.message = ''
    this.cue = -1
    this.intent = -1
    this.speechUntil = 0
    this.moves = moves.slice()
    this.board = readBoard(moves)
    this.team.clear()
    this.fx.reset()
    moves.forEach((i, k) => this.team.add(i, ((k % 2) + 1) as Side))
    this.fx.connect(lines(this.board), this.team, this.last)
    this.change()
  }
  undo() {
    if (!this.canUndo) return
    const n = this.mode === 'pair' ? 1 : this.next !== this.human ? 1 : 2
    this.rewound = true
    const wasEnd = this.endedGame
    this.reset(this.moves.slice(0, Math.max(this.base, this.moves.length - n)))
    if (wasEnd) this.rig.preset('home')
    this.audio.tone(356, 0.47, 0.11, 0, 794)
    this.say('再想一步。', 1.3)
  }
  tapFox() {
    this.fox.tapped = this.t
    this.audio.chatter(true)
    const phrases = ['耳朵也会痒呀。', '嘘，我在听棋子说话。', '你在看我，还是在看棋？']
    this.say(phrases[Math.floor(Math.random() * phrases.length)], 2.2)
  }
  tap(i: number) {
    if (i < 0 || i >= 225 || this.phase !== 'ready') return
    if (this.board[i]) {
      this.cue = i
      this.cueEnd = this.t + 1.2
      const s = this.team.byIndex.get(i)!
      s.wave = this.t
      this.audio.chatter(s.side === 2)
      // A touch propagates through the connected group once, in distance order.
      const seen = new Set([s.i]),
        queue = [s]
      const notes = [293.66, 329.63, 369.99, 440, 493.88]
      for (let k = 0; k < queue.length; k++) {
        const current = queue[k]
        const delay = Math.min(k, 9) * 0.126
        current.wave = this.t + delay
        if (k < 5 && s.linked.length) this.audio.pluck(notes[k] * (s.side === 1 ? 1 : 1.5), delay, 0.074)
        for (const index of current.linked)
          if (!seen.has(index)) {
            seen.add(index)
            queue.push(this.team.byIndex.get(index)!)
          }
      }
      this.fx.burst(asPoint(i).setY(0.75), accent[s.side], 12, 0.51)
      if (this.t - this.lastTouch < 0.38 && this.lastTapped === i) this.rig.preset('close', asPoint(i))
      this.lastTouch = this.t
      this.lastTapped = i
      return
    }
    if (this.mode === 'friend') this.friendMove?.(i)
    else this.launch(i)
  }
  lastTapped = -1
  launch(i: number) {
    if (this.board[i] || i < 0 || i >= 225) return
    const s = this.next
    if (
      this.cinema &&
      ((this.puzzle && !this.puzzle.defend && s === this.human) ||
        (this.moves.length >= 4 && through(this.board, i, s).some((l) => l.ids.length >= 3)))
    )
      this.fx.prepare(s)
    this.marked = -1
    this.moves.push(i)
    this.phase = 'flying'
    this.hover = -1
    this.fox.thinking = false
    this.flying = this.team.add(i, s, true)
    this.cue = i
    this.cueEnd = this.t + 1.73
    const player = this.mode === 'pair' ? s === 1 : s === this.human
    if (!player) this.fox.action = this.t
    else this.hero.action = this.t
    const origin = player ? this.hero.held : this.fox.arms[0]
    this.flying.origin = origin.localToWorld(player ? new V() : new V(0, -1.61, 0.34))
    this.change()
  }
  arrive(stone: Stone) {
    const { i, side } = stone
    const busted = lines(this.board).filter(
      (l) => l.side !== side && l.ids.length >= 3 && l.open.includes(i),
    )
    this.board[i] = side
    stone.landed = true
    stone.inFlight = false
    this.flying = undefined
    const all = lines(this.board)
    this.fx.land(i, this.t, side)
    this.fx.connect(all, this.team, i)
    if (busted.length) {
      this.fx.guardAt = this.t
      this.fx.barrier.position.copy(asPoint(i))
    }
    for (const l of busted) {
      for (const j of l.ids) {
        const s = this.team.byIndex.get(j)!
        s.whacked = this.t + 0.076 * Math.hypot(xOf(j) - xOf(i), zOf(j) - zOf(i))
        this.fx.burst(s.point.clone().setY(0.48), accent[s.side], 8, 0.8)
      }
    }
    const self = all.filter((l) => l.ids.includes(i)).sort((a, b) => threat(b) - threat(a))[0]
    const n = self && threat(self) ? self.ids.length : 1
    this.audio.land(side, n, busted.length > 0)
    if (self && n >= 2)
      self.ids.forEach((j, k) => {
        if (n >= 3)
          this.fx.dust.burst(
            asPoint(j).setY(0.29),
            accent[side],
            n === 3 ? 10 : n === 4 ? 19 : 32,
            0.48,
            this.t + 0.096 * k,
          )
        this.team.byIndex.get(j)!.wave = this.t + 0.096 * k
      })
    this.message = busted.length
      ? '破势'
      : n === 4
        ? self.open.length === 2
          ? '活四'
          : '冲四'
        : n === 3
          ? self.open.length === 2
            ? '活三'
            : '眠三'
          : n === 2
            ? '相连'
            : ''
    const victory = winner(this.board, i)
    if (victory) {
      this.victory(victory)
      return
    }
    if (this.moves.length === 225) {
      this.phase = 'draw'
      this.say('平分秋色。')
      return
    }
    if (this.puzzle && side === this.human && this.remaining <= 0) {
      if (this.puzzle.defend && !finishes(this.board, other(side)).length) {
        this.phase = 'held'
        this.held = true
        this.audio.pluck(440)
        this.audio.pluck(659.25, 0.14)
        this.audio.pluck(880, 0.32)
        this.fx.burst(asPoint(i), '#ffe28c', 105, 1.2)
        this.speech = ''
        this.change()
        return
      }
      if (!this.puzzle.defend) {
        this.phase = 'limit'
        this.speech = ''
        this.audio.tone(360, 0.69, 0.14, 0, 184)
        this.change()
        return
      }
    }
    if (this.mode === 'pair' || this.mode === 'friend') {
      this.speech = ''
      this.phase = 'ready'
      this.change()
      return
    }
    if (side === this.human) {
      if (n >= 3 || busted.some((l) => l.ids.length === 4)) this.fox.worried = this.t
      this.say(
        n === 4
          ? self.open.length === 2
            ? '两头都空着，我只能守一边！'
            : '我可看见那个空位了。'
          : busted.length
            ? '竟然被你拦住了。'
            : n === 3
              ? '三只了？得想想办法。'
              : '',
        2.4,
      )
    } else {
      this.fox.happy = n >= 3 || busted.length ? this.t : -10
      this.say(
        this.aiWords ||
          (busted.length
            ? (this.mode === 'intro' || this.puzzle?.key === 0) && this.hintAfterBlock()
              ? '糟了，另一头还空着！'
              : '这条路，我守住了！'
            : n === 4
              ? side === 2
                ? '再走一步，凤凰就要醒了。'
                : '我的墨团就差一步啦。'
              : n === 3
                ? side === 2
                  ? '小玉兔们，靠拢！'
                  : '小墨团们，靠拢！'
                : ''),
        this.aiWords ? 3.68 : 2.54,
      )
      this.aiWords = ''
    }
    if (side === this.human) void this.think()
    else {
      this.phase = 'ready'
      this.change()
    }
  }
  hintAfterBlock() {
    return through(this.board, this.moves[this.moves.length - 2]!).some(
      (l) => l.ids.length === 4 && l.open.length,
    )
  }
  async search() {
    const fallback = () => candidates(this.board, 2, this.next)
    let url = ''
    try {
      url = URL.createObjectURL(new Blob([WORKER_CODE], { type: 'text/javascript' }))
      const worker = new Worker(url)
      return await new Promise<ReturnType<typeof candidates>>((resolve) => {
        let closed = false
        const finish = (result?: ReturnType<typeof candidates>) => {
          if (closed) return
          closed = true
          clearTimeout(timer)
          worker.terminate()
          this.stopSearch = undefined
          resolve(result ?? fallback())
        }
        const timer = window.setTimeout(() => finish(), 1800)
        // Explicit cancellation also clears the timeout and releases the blob
        // URL. It must never run a fallback search on a replacement board.
        this.stopSearch = () => finish([])
        worker.onmessage = (e) => finish(e.data?.length ? e.data : undefined)
        worker.onerror = () => finish()
        try {
          worker.postMessage({ board: this.board, level: this.difficulty, side: this.next })
        } catch {
          finish()
        }
      })
    } catch {
      return fallback()
    } finally {
      if (url) URL.revokeObjectURL(url)
    }
  }
  async think() {
    this.phase = 'thinking'
    this.networkInfo = ''
    this.fox.thinking = true
    this.thinkUntil = this.t + (this.puzzle ? 0.36 : this.demo ? 1.06 : 0.48 + Math.random() * 0.31)
    this.intent = -1
    this.change()
    const level = this.demo ? 1 : this.difficulty
    const seq = ++this.requestId
    if (this.puzzle) {
      const choice = response(this.puzzle, this.moves, this.board)
      this.intent = choice ?? candidates(this.board, 2, this.next)[0]?.i ?? -1
      return
    }
    if (this.online && localRival && !this.demo) {
      const ctrl = (this.abort = new AbortController())
      const timeout = setTimeout(() => ctrl.abort(), 11000)
      this.remote = true
      this.change()
      let why = '连接失败'
      try {
        const response = await fetch(localRival.endpoint, {
          redirect: 'error',
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({ moves: this.moves, lang: document.documentElement.lang.split('-')[0] }),
          signal: ctrl.signal,
        })
        const reply = await response.json()
        if (seq !== this.requestId) return
        if (this.abort !== ctrl) throw Error()
        if (!response.ok) {
          const reason: Record<string, string> = {
            busy: '请求频繁',
            balance: '余额不足',
            timeout: '超时',
            auth: '密钥无效',
            invalid: '落点无效',
          }
          if (Object.hasOwn(reason, reply.reason)) why = reason[reply.reason]
          throw Error('remote')
        }
        if (!Number.isInteger(reply.i) || reply.i < 0 || reply.i >= 225 || this.board[reply.i]) {
          why = '落点无效'
          throw Error('illegal')
        }
        this.intent = reply.i
        this.aiWords = String(reply.text || '').slice(0, 64)
        this.networkInfo = localRival.name + ' · 高手落子'
        return
      } catch {
        if (this.abort === ctrl)
          this.networkInfo = (ctrl.signal.aborted ? '超时' : why) + ' · 本手由本地 AI 选择'
      } finally {
        clearTimeout(timeout)
        if (this.abort === ctrl) {
          this.remote = false
          this.abort = undefined
          this.change()
        }
      }
    }
    if (seq !== this.requestId) return
    const moves = level >= 3 ? await this.search() : candidates(this.board, level, this.next)
    if (seq !== this.requestId) return
    if (!moves.length) {
      this.phase = 'draw'
      this.change()
      return
    }
    const pick =
      level === 0
        ? Math.floor(Math.random() * moves.length)
        : level === 1 && moves.length > 1 && Math.random() < 0.18
          ? 1
          : 0
    this.intent = moves[pick].i
  }
  reframe() {
    // Refit the current shot if a player turns the phone during a summoning.
    if (this.playingMovie && this.directing && this.endT < 4.8) {
      this.victoryShot(this.endT < 0.76 ? 0 : this.endT < 2.28 ? 1 : 2, 0)
    } else if (this.rig.mode !== 'free') this.rig.preset(this.rig.mode, this.focus, 0)
    this.rig.update(0)
  }
  private victoryShot(beat: number, time: number) {
    const { dx, dz, ids, side } = this.win!
    const yaw = Math.atan2(-dz, dx)
    const center = asPoint(ids[0]).lerp(asPoint(ids[ids.length - 1]), 0.5)
    const w = Math.hypot(dx, dz) * (ids.length - 1) + 1
    // The dragon sweeps sideways beyond both end stones while the phoenix rises vertically.
    // Compensate for the depth of the dragon's arc on narrow screens.
    const aspect = this.rig.camera.aspect
    const span = side === 1 ? 1.94 - 0.24 * aspect : 1.24
    const fit = Math.max(1, span / aspect, w / (7.88 * aspect))
    const higher = Math.max(0, 1 - aspect) * 10
    const at = side === 1 ? 3.037 : 3.509
    if (beat === 0)
      this.rig.go(
        yaw + 0.059,
        12,
        Math.max(6.83, w * 1.11, (w * 1.56) / aspect),
        center.setY(0.991),
        time,
      )
    if (beat === 1)
      this.rig.go(yaw + 0.231, 6.9 + higher, (side === 1 ? 11.424 : 12.341) * fit, center.setY(at), time)
    if (beat === 2)
      this.rig.go(
        yaw + 0.012,
        8.3 + higher,
        (side === 1 ? 11.786 : 12.184) * fit,
        center.setY(at + 0.187),
        time,
      )
  }
  victory(line: Line, replay = false) {
    const show = this.cinema || replay
    if (show) this.fx.prepare(line.side)
    this.phase = 'win'
    this.endT = show ? 0 : 6.12
    this.ended = this.t - this.endT
    this.win = line
    this.winner = line.side
    this.directing = show && (!this.reduced || this.cinema)
    this.fox.thinking = false
    this.speech = ''
    if (line.side === this.human) {
      this.fox.worried = this.t
      this.fox.dizzy = this.t + 2.29
    } else this.fox.happy = this.t
    if (show) this.audio.win()
    else this.audio.pluck(880, 0.07, 0.09)
    if (this.directing) this.victoryShot(0, 0.716)
    this.change()
  }
  endByResignation(side: Side) {
    this.phase = 'win'
    this.endT = 6.12
    this.ended = this.t - this.endT
    this.winner = other(side)
    this.speech = ''
    this.change()
  }
  replay() {
    if (!this.win) return
    this.fx.dust.clear()
    this.audio.cancel()
    this.victory(this.win, true)
  }
  toggleFreeze() {
    if (!this.playingMovie) return
    this.audio.frozen = this.frozen = !this.frozen
    if (this.frozen) {
      this.directing = false
      this.rig.free()
      this.audio.music.pause()
      void this.audio.ctx?.suspend()
    } else this.audio.unlock()
    this.change()
  }
  skip() {
    if (this.frozen) this.toggleFreeze()
    this.audio.cancel()
    this.ended = this.t - 6.12
    this.endT = 6.12
    this.directing = false
    this.fx.dust.clear()
    this.rig.preset('home', new V(), 0.31)
    this.change()
  }
  update(dt: number) {
    if (this.frozen) {
      this.rig.update(dt)
      return
    }
    this.t += dt
    const t = this.t
    if (this.cueEnd < t) this.cue = -1
    if (this.speech && t > this.speechUntil) {
      this.speech = ''
      this.change()
    }
    if (this.phase === 'thinking' && this.intent >= 0 && !this.remote && t >= this.thinkUntil)
      this.launch(this.intent)
    if (this.flying && this.flying.age + dt >= (this.flying.side === 1 ? 0.52 : 0.64))
      this.arrive(this.flying)
    if (this.phase === 'win') {
      const old = this.endT
      this.endT = t - this.ended
      if (this.directing) {
        if (old < 0.76 && this.endT >= 0.76) this.victoryShot(1, 0.833)
        if (old < 2.28 && this.endT >= 2.28) this.victoryShot(2, 2.016)
        if (old < 4.8 && this.endT >= 4.8) this.rig.preset('home', new V(), 1.12)
      }
      if (old < 5.9 && this.endT >= 5.9) {
        this.directing = false
        this.change()
      }
    }
    this.rig.update(dt)
    const watch = asPoint(
      this.hover >= 0
        ? this.hover
        : this.phase === 'thinking' && this.intent >= 0
          ? this.intent
          : this.last,
    )
    if (this.phase === 'win' && this.endT > 1 && this.endT < 5.33)
      (this.winner === 1 ? this.fx.dragon?.head : this.fx.phoenix?.root)?.getWorldPosition(watch)
    if (this.phase === 'ready' && this.t - this.fox.tapped < 1.47) watch.copy(this.rig.camera.position)
    this.fox.update(t, dt, watch)
    const greet = this.t - this.hero.tapped < 1.26
    this.hero.update(
      t,
      dt,
      greet ? this.rig.camera.position : watch,
      !!this.winner && this.winner !== this.human,
    )
    const wins = this.win?.ids ?? []
    this.team.update(
      t,
      this.rig.camera,
      this.hover,
      this.cue,
      wins,
      this.endT,
      this.winner,
      dt,
      this.rig.now.distance,
    )
    this.fx.update(
      t,
      dt,
      this.team,
      this.phase === 'ready' ? this.hover : -1,
      this.pressed,
      this.hint,
      this.flying ? (this.moves[this.moves.length - 2] ?? -1) : this.last,
      wins,
      this.endT,
      this.winner,
    )
  }
}

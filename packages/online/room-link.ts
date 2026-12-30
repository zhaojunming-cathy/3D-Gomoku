import { newRoomCode, wireId } from './invite.ts'
export { roomId } from './invite.ts'
import {
  decodeSignal,
  LinkError,
  PeerLink,
  rtcSupported,
  type Invitation,
  type Listener,
} from './peer.ts'
import { roomKey, roomOrigin } from './room-config.ts'

type Offer = Invitation & { code?: string }
type ResponseData = {
  error?: 'invalid' | 'taken' | 'busy' | 'expired'
  mode: 'waiting' | 'joining' | 'answered' | 'direct' | 'relay' | 'closed'
  offer?: Offer
  answer?: string
  age?: number | null
  log?: Log
}
export type Log = { seq: number; items: string[] }
export type RoomResume = {
  game?: GameId
  version?: number
  relayOnly?: boolean
  id: string
  seat: string
  sent: Log
  received: number
}
export type Events = Listener & { progress(text: string): void }
const errors = {
  invalid: '邀请信息无效，请重新邀请。',
  taken: '这份邀请已有人使用，请好友重新邀请。',
  busy: '暂时无法联机，请稍后再试。',
  expired: '房间已关闭或邀请已过期，请重新邀请。',
}
const unreachable = rtcSupported ? '暂时无法联机，请重试或选择「手动联机」。' : errors.busy
export const randomToken = () =>
  Array.from(crypto.getRandomValues(new Uint8Array(16)), (n) =>
    n.toString(16).padStart(2, '0'),
  ).join('')
// Each player owns one small append-only sequence. Relay snapshots may overlap
// with the last few DataChannel packets, including an undo or a rematch.
export class Messages {
  sent: Log
  received: number
  constructor(saved?: Pick<RoomResume, 'sent' | 'received'>) {
    this.sent = saved?.sent ?? { seq: 0, items: [] }
    this.received = saved?.received ?? 0
  }
  record(data: string) {
    const { sent } = this
    sent.seq++
    sent.items.push(data)
    if (sent.items.length > 8) sent.items.shift()
    return JSON.stringify([sent.seq, data])
  }
  receive({ seq, items }: Log, accept: (msg: string) => void) {
    if (
      !Number.isSafeInteger(seq) ||
      seq < 0 ||
      !Array.isArray(items) ||
      items.length > 8 ||
      seq - items.length > this.received ||
      items.length > seq
    )
      throw Error('棋局版本不同')
    for (let i = 0; i < items.length; i++) {
      const next = seq - items.length + i + 1
      if (next <= this.received) continue
      if (typeof items[i] !== 'string' || items[i].length > 160)
        throw Error('棋局无法继续，请重新邀请好友。')
      accept(items[i])
      this.received = next
    }
  }
}

// Only setup and recovery use REST. A successful WebRTC game uses no cloud
// polling. A blocked UDP path can still play via a bounded per-seat mailbox.
export type GameId = 'gomoku' | 'xiangqi' | 'weiqi' | 'animal_chess'
export type GameProfile = {
  game: GameId
  version?: number
  maxMoves: number
  // Reject incompatible versions, illegal positions and invalid rule options.
  validate(invitation: Invitation): boolean
}
export class GameRoom {
  id: string
  private seat: string
  private events: Events
  private messages: Messages
  private peer?: PeerLink
  private state: 'setup' | 'direct' | 'relay' = 'setup'
  private ended = false
  private joined = false
  private live = false
  private waitingSince = Date.now()
  private attemptDeadline = 0
  private contact = 0
  private next = 0
  private polling = false
  private again = false
  private deadline = 0
  private failures = 0
  private lastAction = Date.now()
  private uploaded = -1
  private lastDirect = 0
  private heartbeat = 0
  private interrupted = false
  private controller?: AbortController
  private registered = false
  private hosted: boolean

  private profile: GameProfile
  constructor(
    profile: GameProfile,
    id: string,
    events: Events,
    saved?: RoomResume,
    hosted = false,
  ) {
    if (
      saved &&
      ((saved.game ?? 'gomoku') !== profile.game ||
        saved.id !== id ||
        saved.version !== profile.version ||
        (saved.relayOnly !== undefined && saved.relayOnly !== hosted))
    )
      throw new LinkError(errors.invalid)
    this.profile = { ...profile }
    this.hosted = hosted
    this.events = events
    this.id = id
    this.seat = saved?.seat ?? randomToken()
    this.messages = new Messages(saved)
    addEventListener('online', this.wake)
    document.addEventListener('visibilitychange', this.wake)
  }
  get relayed() {
    return this.state === 'relay'
  }
  snapshot(): RoomResume {
    return {
      game: this.profile.game,
      version: this.profile.version,
      relayOnly: this.hosted,
      id: this.id,
      seat: this.seat,
      sent: this.messages.sent,
      received: this.messages.received,
    }
  }
  private wake = () => {
    if (document.hidden || this.ended) return
    if (this.state === 'direct') {
      this.lastDirect = Date.now()
      this.peer?.send('ping')
    } else if (this.deadline) {
      // A suspended mobile tab may wake after its timers have been throttled.
      // Give the server a chance to validate the room before expiring locally.
      if (this.live) this.deadline = Math.max(this.deadline, Date.now() + 10000)
      this.schedule(0)
    }
  }
  private async rpc(action: string, payload: unknown = {}): Promise<ResponseData> {
    const closing = action === 'close'
    const ac = new AbortController()
    if (!closing) this.controller = ac
    const timer = window.setTimeout(() => ac.abort(), 6500)
    try {
      const legacy = this.profile.game === 'gomoku'
      const endpoint = legacy ? 'gomoku_room' : 'game_room'
      const res = await fetch(roomOrigin + '/rest/v1/rpc/' + endpoint, {
        method: 'POST',
        headers: { apikey: roomKey, 'Content-Type': 'application/json' },
        cache: 'no-store',
        credentials: 'omit',
        referrerPolicy: 'no-referrer',
        redirect: 'error',
        body: JSON.stringify({
          ...(!legacy && { game_id: this.profile.game }),
          room_id: this.hosted ? '79696a696e672d63672d7631' + this.id : wireId(this.id),
          seat_key: this.seat,
          action,
          payload,
        }),
        signal: ac.signal,
        keepalive: closing,
      })
      if (!res.ok) throw Error()
      const result: ResponseData = await res.json()
      if (result.error) throw new LinkError(errors[result.error] || errors.invalid)
      if (!result.mode) throw Error()
      return result
    } finally {
      clearTimeout(timer)
      if (this.controller === ac) this.controller = undefined
    }
  }
  private async setup(action: string, payload?: unknown) {
    // Repeating with the same seat is safe even if only the reply was lost.
    for (let i = 0; !this.ended; i++) {
      try {
        return await this.rpc(action, payload)
      } catch (e) {
        if (e instanceof LinkError) throw e
        if (i || !navigator.onLine) throw new LinkError(this.hosted ? errors.busy : unreachable)
      }
    }
    throw new LinkError(unreachable)
  }
  private makePeer(invitation: Invitation) {
    if (!rtcSupported) return
    try {
      this.peer = new PeerLink(invitation, {
        connected: () => this.direct(),
        message: (data) => this.directMessage(data),
        unstable: (value) => this.freeze(value),
        lost: () => {
          this.peer = undefined
          if (this.joined) this.switchToRelay()
        },
      })
    } catch {
      this.peer = undefined
    }
    return this.peer
  }
  private check(invitation: Invitation) {
    if (
      !Array.isArray(invitation.moves) ||
      invitation.moves.length > this.profile.maxMoves ||
      !this.profile.validate(invitation)
    )
      throw new LinkError(errors.invalid)
  }
  async host(invitation: Invitation) {
    this.check(invitation)
    // Portal rooms use the HTTPS mailbox only. Neither participant
    // exchanges their network address or a manual connection string.
    const peer = this.hosted ? undefined : this.makePeer(invitation)
    let code = ''
    if (peer) {
      try {
        code = await peer.offer()
      } catch {
        peer.close()
        this.peer = undefined
      }
    }
    if (this.ended) return
    this.registered = true
    // A reserved code is rejected atomically by the room primary key.
    // Network retries keep their id and seat. Only a rejected new code is redrawn.
    for (let attempt = 0; ; attempt++) {
      try {
        await this.setup('create', { ...invitation, code })
        break
      } catch (error) {
        if (
          this.ended ||
          attempt >= 3 ||
          this.id.length !== 8 ||
          !(error instanceof LinkError) ||
          error.message !== errors.invalid
        )
          throw error
        this.id = newRoomCode()
      }
    }
    if (this.ended) return
    this.waitingSince = Date.now()
    this.deadline = this.waitingSince + 600000
    this.schedule(1200)
  }
  async join(prepare: (invitation: Invitation) => void) {
    this.registered = true
    const { offer } = await this.setup('claim')
    if (this.ended) return
    if (!offer || !/^[0-9a-f]{24}$/.test(offer.id) || (offer.side !== 1 && offer.side !== 2))
      throw new LinkError(errors.invalid)
    this.check(offer)
    prepare(offer)
    this.joined = true
    this.deadline = Date.now() + 90000
    if (this.hosted || !offer.code || !rtcSupported) return this.switchToRelay()
    const signal = await decodeSignal(offer.code, 'offer', this.profile.maxMoves)
    if (this.ended) return
    if (
      signal.id !== offer.id ||
      signal.side !== offer.side ||
      JSON.stringify(signal.moves) !== JSON.stringify(offer.moves)
    )
      throw new LinkError(errors.invalid)
    const peer = this.makePeer(signal)
    if (!peer) return this.switchToRelay()
    this.events.progress('正在连接好友…')
    let code: string
    try {
      code = await peer.answer(signal)
    } catch {
      return this.switchToRelay()
    }
    if (this.ended || this.state !== 'setup') return
    const result = await this.setup('answer', { code })
    if (this.ended || this.state !== 'setup') return
    if (result.mode === 'relay') return this.switchToRelay()
    this.attemptDeadline = Date.now() + 17000
    this.schedule(1800)
  }
  resume() {
    this.registered = this.joined = true
    this.switchToRelay()
  }
  private freeze(value: boolean) {
    if (this.ended || this.interrupted === value) return
    this.interrupted = value
    if (this.live) this.events.unstable(value)
  }
  private ready() {
    if (this.ended) return
    this.freeze(false)
    if (this.live) return
    this.live = true
    this.events.connected()
  }
  private direct() {
    if (this.ended || this.state !== 'setup') return
    this.state = 'direct'
    clearTimeout(this.next)
    this.lastDirect = Date.now()
    this.heartbeat = window.setInterval(() => {
      if (document.hidden) return
      if (Date.now() - this.lastDirect > 34000) this.switchToRelay()
      else this.peer?.send('ping')
    }, 9000)
    this.ready()
    // Best effort: once the peers are connected, loss of Supabase does not
    // prevent a direct game. Scrub signalling data and retain only seats.
    void this.setup('direct')
      .then((r) => {
        if (r.mode === 'relay') this.switchToRelay()
      })
      .catch(() => {})
  }
  private directMessage(data: string) {
    if (this.state !== 'direct' || this.ended) return
    this.lastDirect = Date.now()
    if (data === 'ping') {
      this.peer?.send('pong')
      return
    }
    if (data === 'pong') return
    try {
      const [seq, item] = JSON.parse(data)
      this.messages.receive({ seq, items: [item] }, this.events.message)
    } catch {
      this.fail('双方棋局不一致，请重新邀请。')
    }
  }
  private switchToRelay() {
    if (this.ended || this.relayed) return
    this.state = 'relay'
    clearInterval(this.heartbeat)
    this.peer?.close()
    this.peer = undefined
    this.freeze(true)
    this.events.progress('正在准备对局…')
    this.contact = Date.now()
    this.deadline = this.contact + 90000
    this.schedule(0)
  }
  private schedule(ms: number) {
    if (this.ended || this.state === 'direct') return
    if (this.polling) {
      this.again = true
      return
    }
    clearTimeout(this.next)
    this.next = window.setTimeout(() => void this.poll(), ms)
  }
  private async handshake() {
    const result = await this.rpc('read')
    if (this.state !== 'setup' || this.ended) return
    if (result.mode === 'relay') return this.switchToRelay()
    if (result.mode === 'waiting') return
    if (!this.joined) {
      this.joined = true
      this.deadline = Date.now() + 90000
      this.events.progress('好友已加入，准备开局…')
    }
    if (!this.peer) return this.switchToRelay()
    if (result.answer && !this.attemptDeadline) {
      this.attemptDeadline = Date.now() + 10500
      try {
        await this.peer.finish(await decodeSignal(result.answer, 'answer', this.profile.maxMoves))
      } catch {
        return this.switchToRelay()
      }
    }
    if (this.attemptDeadline && Date.now() >= this.attemptDeadline) this.switchToRelay()
  }
  private async relay() {
    const { sent, received } = this.messages
    const seq = sent.seq
    // Send the window once per new action. A zero sequence is a read/heartbeat
    // and cannot replace a newer window at the server. Never acknowledge a
    // move added while this request was in flight.
    const update = this.uploaded === seq ? { seq: 0, items: [] } : sent
    const { age, log } = await this.rpc('relay', { ...update, after: received })
    if (this.ended) return
    this.uploaded = seq
    if (typeof age === 'number' && age <= 35) {
      this.contact = Date.now()
      this.deadline = this.contact + 90000
      this.ready()
    } else if (this.live) this.freeze(true)
    if (log && this.live) {
      try {
        this.messages.receive(log, this.events.message)
        this.lastAction = Date.now()
      } catch {
        this.fail('双方棋局不一致，请重新邀请。')
      }
    }
  }
  private async poll() {
    if (this.ended || this.state === 'direct') return
    if (Date.now() > this.deadline)
      return this.fail(
        this.live
          ? '连接已断开，棋局仍在本页。'
          : this.joined
            ? '好友未能连上，请重新邀请。'
            : errors.expired,
      )
    this.polling = true
    const requested = this.state
    try {
      if (this.relayed) await this.relay()
      else await this.handshake()
      this.failures = 0
    } catch (e) {
      // A late signalling error must never freeze a healthy DataChannel.
      if (this.ended) return
      if (this.state !== requested) return
      if (e instanceof LinkError) return this.fail(e.message)
      this.failures++
      if (this.live) this.freeze(true)
      else this.events.progress('网络波动，正在重试…')
      if (!this.live && this.failures >= 4)
        return this.fail(this.hosted ? errors.busy : unreachable)
      if (this.live && Date.now() - this.contact > 45000)
        return this.fail('连接已断开，棋局仍在本页。')
    } finally {
      this.polling = false
      this.schedule(this.again ? 0 : this.delay())
      this.again = false
    }
  }
  private delay() {
    const idle = Date.now() - this.lastAction
    return this.failures
      ? Math.min(10000, 850 * 2 ** this.failures)
      : document.hidden
        ? 6000
        : this.relayed
          ? !this.live
            ? 850
            : idle > 90000
              ? 4500
              : idle > 15000
                ? 2200
                : 1100
          : this.joined
            ? 1250
            : Math.min(6200, 1500 + Math.floor((Date.now() - this.waitingSince) / 15000) * 900)
  }
  send(data: string) {
    if (!this.live || this.ended || this.interrupted) return false
    // Keep a full eight-item retry window inside the REST and DataChannel limits.
    if (
      this.profile.game !== 'gomoku' &&
      (data.length > 160 || new TextEncoder().encode(JSON.stringify(data)).length > 220)
    )
      return false
    const packet = this.messages.record(data)
    this.lastAction = Date.now()
    if (this.relayed) this.schedule(0)
    else if (!this.peer?.send(packet)) this.switchToRelay()
    return true
  }
  fail(reason = '连接已断开，棋局仍在本页。') {
    if (this.ended) return
    this.close()
    this.events.lost(reason)
  }
  close(keep = false) {
    if (this.ended) return
    this.ended = true
    this.controller?.abort()
    clearTimeout(this.next)
    clearInterval(this.heartbeat)
    document.removeEventListener('visibilitychange', this.wake)
    removeEventListener('online', this.wake)
    this.peer?.close()
    if (this.registered && !keep) void this.rpc('close').catch(() => {})
  }
}

import { platform } from './platform'
import { put, attribute } from './language'
import type { Hall } from './hall'
import { $, by, button, notice, plate } from './ui'
import { other, type Side } from './rules.ts'
import { sideName } from './journey.ts'
import { FriendRound, type Packet, type Action } from './friend-round.ts'
import { decodeSignal, LinkError, newInvitation, PeerLink, rtcSupported, type Listener } from './peer.ts'
import { RoomLink, roomId, type RoomResume } from './room-link.ts'
import { newRoomCode, publicBase } from './invite.ts'
import qrcode from 'qrcode-generator'

const input = () => $<HTMLTextAreaElement>('#friendInput')
const output = () => $<HTMLTextAreaElement>('#friendOutput')
const base = publicBase(new URL(location.href), SHARE_BASE)
const publicPage = publicBase(new URL(location.href), '') !== ''
const resumeKey = () => (platform.rooms ? 'yijing_portal_return' : 'yijing_friend_return')
const parseRoom = (value: string) => (platform.rooms ? platform.rooms.parse(value) : roomId(value))
type Saved = {
  time: number
  room: RoomResume
  round: Pick<FriendRound, 'side' | 'moves' | 'rev' | 'asking'>
}

export class Friends {
  private hall: Hall
  private side: Side = 1
  private hosting = true
  private manual = false
  private code = ''
  private shareText = ''
  private attempt = 0
  private instant = false
  private published = false
  opponent = ''
  get names() {
    if (!platform.rooms) return ''
    return [platform.rooms.username, this.opponent].filter(Boolean).join(' · ')
  }
  private withdraw() {
    if (this.published) platform.rooms?.leave()
    this.published = false
    this.opponent = ''
  }
  private link?: PeerLink | RoomLink
  private interrupted = false
  private message = ''
  private returning?: Saved
  round?: FriendRound
  connected = false

  constructor(hall: Hall) {
    this.hall = hall
    by('friends').onclick = by('duelFriends').onclick = () => this.open()
    by('reconnect').onclick = () => {
      if (!this.connected) return this.open()
      if (this.interrupted)
        hall.confirm('重新邀请会关闭原连接，保留当前棋局。', '重新邀请', () => {
          hall.close()
          if (!this.interrupted) return
          this.link?.fail()
          this.open()
        })
    }
    by('hostTab').onclick = () => this.setup(true, this.manual)
    by('joinTab').onclick = () => this.setup(false, this.manual)
    by('manualLink').onclick = () => this.setup(this.hosting, !this.manual)
    by('hostBlack').onclick = () => this.choose(1)
    by('hostWhite').onclick = () => this.choose(2)
    by('peerAction').onclick = () => {
      const connecting = this.submit()
      if (platform.channel === 'douyin')
        void connecting.catch(() => {
          // A host without secure random bytes must never issue a weak invitation.
          this.setup(this.hosting, this.manual)
          this.status('暂时无法联机，请稍后再试。', true)
        })
    }
    by('peerReset').onclick = () => this.setup(this.hosting, this.manual)
    by('copySignal').onclick = () => void this.copy(this.shareText)
    by('copyCode').onclick = () => void this.copy(this.code)
    by('roomDigits').onclick = () => void this.copy(this.code)
    input().onkeydown = (e) => {
      if (e.key !== 'Enter' || e.isComposing || e.shiftKey || this.manual || this.hosting) return
      e.preventDefault()
      if (!by('peerAction').hidden && !button('peerAction').disabled) button('peerAction').click()
    }
    by('showQR').onclick = () => this.toggleQR()
    by('shareRoom').onclick = async () => {
      try {
        await navigator.share({ url: this.shareText })
      } catch (e) {
        if (!(e instanceof DOMException && e.name === 'AbortError')) await this.copy(this.shareText)
      }
    }
    output().onclick = () => output().select()
    output().onblur = () => {
      output().value = this.shareText
      output().hidden = !this.shareText
    }
    by('peerYes').onclick = () => this.respond(true)
    by('peerNo').onclick = () => this.respond(false)
    by('resign').onclick = () => {
      hall.confirm('认输后本局结束，双方仍可换色再战。', '确认认输', () => {
        hall.close()
        if (this.canMove) this.act('resign')
      })
    }
    addEventListener('pagehide', () => {
      if (this.connected && this.link instanceof RoomLink && this.round && !this.round.finished) {
        try {
          const data: Saved = { time: Date.now(), room: this.link.snapshot(), round: this.round }
          sessionStorage.setItem(resumeKey(), JSON.stringify(data))
          this.link.close(true)
          this.connected = false
          this.link = undefined
          return
        } catch {}
      }
      if (this.connected) this.link?.fail()
      else if (this.link) this.link.fail('原连接已关闭，请重新交换邀请。')
    })
    if (platform.rooms) {
      const rooms = platform.rooms
      const receive = (code: string) => {
        if (!/^\d{8}$/.test(code)) return
        if (this.hall.adBusy || this.hall.pending || !by('collection').hidden) return
        if (this.link instanceof RoomLink && this.link.id === code) return
        if (this.hall.active || this.link) {
          hall.confirm('离开当前对局并打开好友邀请？', '加入对局', () => {
            hall.home()
            this.open(code)
          })
        } else this.open(code)
      }
      rooms.listen(receive)
      if (rooms.initial && /^\d{8}$/.test(rooms.initial)) receive(rooms.initial)
      else if (rooms.instant) {
        this.open()
        this.instant = true
      } else this.recover()
      return
    }
    const incoming = () => {
      const match = /^#(invite|room)=(.*)$/.exec(location.hash)
      if (!match) return false
      const code = match[2].slice(0, 16384)
      try {
        history.replaceState(history.state, '', location.href.split('#')[0])
      } catch {}
      if (!hall.pending && !this.link && (hall.atTitle || this.round)) this.open(code)
      return true
    }
    addEventListener('hashchange', incoming)
    addEventListener('pageshow', (e) => {
      if (e.persisted) this.recover()
    })
    if (!incoming() && !location.hash) this.recover()
  }

  // Keep credentials off localStorage and out of the share link. Only an
  // unfinished game in the same tab can be resumed, with explicit consent.
  private recover() {
    if (this.link || this.hall.pending) return
    try {
      const saved: Saved = JSON.parse(sessionStorage.getItem(resumeKey()) || 'null')
      sessionStorage.removeItem(resumeKey())
      if (
        !saved ||
        Date.now() - saved.time > 90000 ||
        parseRoom(saved.room.id) !== saved.room.id ||
        !saved.room.id ||
        !/^[a-f0-9]{32}$/.test(saved.room.seat)
      )
        return
      this.open()
      this.returning = saved
      by('friendTabs').hidden = by('friendSides').hidden = by('manualLink').hidden = true
      by('peerReset').hidden = false
      put(
        by('friendTip'),
        '上局尚未结束，重新连接后将从第 ' + (saved.round.moves.length + 1) + ' 手继续。',
      )
      plate(by('peerAction'), '恢复好友对局')
    } catch {}
  }

  private open(code?: string) {
    this.hall.show('friend')
    this.setup(code === undefined, !!code?.startsWith('YJ1-I-'))
    if (code !== undefined) {
      input().value = code
      if (parseRoom(code)) {
        by('friendTabs').hidden = by('incoming').hidden = by('manualLink').hidden = true
        by('peerReset').hidden = false
        put(by('friendTip'), '好友邀你下一局五子棋。')
      } else if (this.manual && rtcSupported) put(by('friendTip'), '生成应答码，发回给邀请你的好友。')
      else if (!this.manual) this.status('邀请信息无效，请重新邀请。', true)
    }
  }

  private status(text: string, error = false) {
    put(by('peerState'), text)
    by('peerState').classList.toggle('error', error)
  }

  private choose(side: Side) {
    this.side = side
    by('hostBlack').setAttribute('aria-pressed', String(side === 1))
    by('hostWhite').setAttribute('aria-pressed', String(side === 2))
  }

  private setup(host: boolean, manual = false) {
    this.cancelSetup()
    this.hosting = host
    this.manual = manual
    const resume = this.round && !this.round.finished ? this.round : undefined
    this.choose(resume?.side ?? this.side)
    by('hostTab').setAttribute('aria-pressed', String(host))
    by('joinTab').setAttribute('aria-pressed', String(!host))
    const supported = !manual || rtcSupported
    by('friendTabs').hidden = by('peerAction').hidden = !supported
    by('friendSides').hidden = !host || !!resume || !supported
    by('peerReset').hidden = by('outgoing').hidden = by('shareRoom').hidden = true
    by('incoming').hidden = host || !supported
    by('manualLink').hidden =
      !!platform.rooms || (!rtcSupported && !manual && platform.channel !== 'douyin')
    by('roomPrivacy').hidden = !platform.rooms
    by('copySignal').hidden = output().hidden = false
    put($('#manualLink span'), manual ? '一键联机' : '手动联机')
    put(
      by('friendTip'),
      !supported
        ? '当前浏览器不支持手动联机，请换个浏览器再试。'
        : host
          ? resume
            ? '保留当前 ' +
              resume.moves.length +
              ' 手，你仍执' +
              sideName(resume.side) +
              '。请把新邀请发给原来的好友。'
            : manual
              ? '选择你的棋色，把邀请发给好友，再填入好友发回的应答码。'
              : '选好棋色，生成 8 位房间码和邀请链接。'
          : manual
            ? '粘贴好友的邀请，生成应答码发回给对方。请保持此页面打开。'
            : '也可以直接打开好友发来的邀请链接。',
    )
    put(by('inLabel'), '好友的邀请')
    input().inputMode = manual ? 'text' : 'numeric'
    input().enterKeyHint = manual ? 'enter' : 'go'
    attribute(input(), 'placeholder', manual ? '粘贴邀请链接或邀请码' : '输入 8 位房间码或粘贴邀请链接')
    plate(
      by('peerAction'),
      host
        ? resume
          ? '生成续局邀请'
          : manual
            ? '生成邀请'
            : '创建房间'
        : manual
          ? '生成应答码'
          : '加入对局',
    )
    button('peerAction').disabled = !this.hall.game
    this.status(!this.hall.game && supported ? '正在准备棋盘…' : '')
  }

  loaded() {
    if (this.hall.panel === 'friend' && this.hall.dialog.open) {
      button('peerAction').disabled = false
      this.status('')
      if (this.instant) {
        this.instant = false
        void this.automatic()
      }
    }
  }

  cancelSetup() {
    this.attempt++
    this.instant = false
    const canvas = $<HTMLCanvasElement>('#roomQR')
    canvas.width = 0
    canvas.hidden = by('showQR').hidden = true
    by('showQR').setAttribute('aria-expanded', 'false')
    this.returning = undefined
    if (!this.connected) {
      this.withdraw()
      this.link?.close()
      this.link = undefined
    }
    by('roomDigits').hidden = true
    by('roomDigits').textContent = ''
    this.code = this.shareText = input().value = output().value = ''
  }

  private toggleQR() {
    const canvas = $<HTMLCanvasElement>('#roomQR')
    if (canvas.hidden) {
      // The URL is a private invite. Encode it entirely on this device.
      const qr = qrcode(0, 'M')
      qr.addData(this.shareText, 'Byte')
      qr.make()
      const n = qr.getModuleCount()
      const scale = 6
      canvas.width = canvas.height = (n + 8) * scale
      const ctx = canvas.getContext('2d')!
      ctx.fillStyle = '#fff'
      ctx.fillRect(0, 0, canvas.width, canvas.height)
      ctx.fillStyle = '#0d3432'
      for (let y = 0; y < n; y++)
        for (let x = 0; x < n; x++) {
          if (qr.isDark(y, x)) ctx.fillRect((x + 4) * scale, (y + 4) * scale, scale, scale)
        }
    }
    canvas.hidden = !canvas.hidden
    by('showQR').setAttribute('aria-expanded', String(!canvas.hidden))
    if (!canvas.hidden) canvas.scrollIntoView({ block: 'nearest' })
  }

  leave() {
    this.connected = false
    this.interrupted = false
    this.round = undefined
    this.cancelSetup()
    by('peerAsk').hidden = true
  }

  private async copy(value: string) {
    const attempt = this.attempt
    try {
      await navigator.clipboard.writeText(value)
      if (attempt === this.attempt) this.status('已复制，请私发给好友。')
    } catch {
      if (attempt !== this.attempt) return
      output().hidden = false
      output().value = value
      output().focus()
      output().select()
      this.status('请手动复制选中的内容。')
    }
  }

  private async automatic() {
    const attempt = ++this.attempt
    const saved = this.returning
    const id = saved?.room.id ?? (this.hosting ? newRoomCode() : parseRoom(input().value))
    if (!id || (platform.rooms && id.length !== 8)) {
      this.status('请粘贴完整的邀请链接或房间码。', true)
      return
    }
    by('friendTabs').hidden =
      by('friendSides').hidden =
      by('incoming').hidden =
      by('peerAction').hidden =
        true
    by('peerReset').hidden = false
    this.status(saved ? '尝试恢复连接' : this.hosting ? '正在创建房间…' : '正在加入房间…')
    let round: FriendRound
    const link = new RoomLink(
      id,
      {
        ...this.listener(() => round),
        progress: (text) => {
          if (!this.connected && this.link === link) this.status(text)
        },
      },
      saved?.room,
      !!platform.rooms,
    )
    this.link = link
    try {
      if (saved) {
        round = new FriendRound(saved.round.side, saved.round.moves)
        round.rev = saved.round.rev
        round.asking = saved.round.asking
        link.resume()
        return
      }
      if (!this.hosting) {
        await link.join((offer) => {
          round = new FriendRound(other(offer.side), offer.moves)
        })
        return
      }
      const moves = this.round && !this.round.finished ? this.round.moves : []
      round = new FriendRound(this.side, moves)
      await link.host(newInvitation(round.side, moves))
      if (attempt !== this.attempt) return
      this.code = link.id
      if (platform.rooms) {
        platform.rooms.update(link.id, true)
        this.published = true
      }
      this.shareText = output().value = platform.rooms
        ? platform.rooms.invite(link.id)
        : base + '#room=' + link.id
      by('copySignal').hidden = output().hidden = !this.shareText
      by('roomDigits').hidden = false
      by('roomDigits').textContent = link.id.slice(0, 4) + ' ' + link.id.slice(4)
      by('outgoing').hidden = false
      by('showQR').hidden = !!platform.rooms || this.shareText.length > 1024
      by('copyCode').hidden = false
      by('shareRoom').hidden = !this.shareText || typeof navigator.share !== 'function'
      put($('#copySignal span'), '复制链接')
      put(by('outLabel'), '邀请链接 · 10 分钟内有效')
      put(
        by('friendTip'),
        '你执' + sideName(round.side) + '。只把房间码或链接告诉一位好友，保持本页打开。',
      )
      this.status('等待好友加入…')
    } catch (e) {
      if (attempt !== this.attempt) return
      const msg = e instanceof LinkError ? e.message : '暂时无法联机，请稍后再试。'
      const old = input().value
      this.setup(this.hosting)
      input().value = old
      this.status(msg, true)
    }
  }

  private async submit() {
    if (!this.manual) {
      if (
        !platform.rooms &&
        !this.hosting &&
        rtcSupported &&
        /(?:^|#invite=)YJ1-I-/.test(input().value.trim())
      ) {
        const old = input().value
        this.setup(false, true)
        input().value = old
      } else return this.automatic()
    }
    const attempt = ++this.attempt
    const active = button('peerAction')
    active.disabled = true
    const waiting = this.link instanceof PeerLink ? this.link : undefined
    try {
      if (waiting) {
        const answer = await decodeSignal(input().value, 'answer')
        if (attempt !== this.attempt) return
        await waiting.finish(answer)
        if (attempt !== this.attempt || this.connected) return
        by('incoming').hidden = by('outgoing').hidden = active.hidden = true
        put(by('friendTip'), '已收到应答，请双方保持页面打开。')
        this.status('正在连接好友…')
        return
      }
      const resume = this.round && !this.round.finished ? this.round.moves : []
      const offer = this.hosting ? undefined : await decodeSignal(input().value, 'offer')
      if (attempt !== this.attempt) return
      const invitation = offer ?? newInvitation(this.side, resume)
      const round = new FriendRound(offer ? other(offer.side) : this.side, invitation.moves)
      by('friendTabs').hidden = by('friendSides').hidden = by('incoming').hidden = true
      active.hidden = true
      by('peerReset').hidden = false
      this.status(this.hosting ? '正在准备邀请…' : '正在生成应答码…')
      const link = new PeerLink(
        invitation,
        this.listener(() => round),
      )
      this.link = link
      const code = offer ? await link.answer(offer) : await link.offer()
      if (attempt !== this.attempt) return
      this.code = code
      const linkMode = publicPage && this.hosting
      output().value = this.shareText = linkMode
        ? location.origin + location.pathname + '#invite=' + code
        : code
      by('outgoing').hidden = false
      by('copyCode').hidden = !linkMode
      const label = this.hosting ? (linkMode ? '邀请链接' : '邀请码') : '应答码'
      put($('#copySignal span'), '复制' + label)
      put(by('outLabel'), this.hosting ? '第一步 · 私发' + label + '给好友' : '把应答码发回给邀请人')
      put(
        by('friendTip'),
        '你执' +
          sideName(round.side) +
          (round.moves.length ? ' · 续接 ' + round.moves.length + ' 手' : ' · 黑方先行') +
          ' · 请保持本页打开' +
          (this.hosting && !linkMode ? ' · 好友在「好友联机 → 加入对局」粘贴邀请码。' : ''),
      )
      if (this.hosting) {
        put(by('inLabel'), '第二步 · 填入好友的应答码')
        attribute(input(), 'placeholder', '粘贴好友发来的应答码')
        by('incoming').hidden = active.hidden = active.disabled = false
        plate(active, '连接好友')
      }
      this.status(this.hosting ? '' : '等待邀请人填入应答码…')
    } catch (e) {
      if (attempt !== this.attempt) return
      const msg = e instanceof LinkError ? e.message : '未能加入对局，请重新邀请。'
      if (!waiting && this.link) this.link.fail(msg)
      else {
        if (active.hidden) this.setup(this.hosting, this.manual)
        this.status(msg, true)
        active.disabled = false
      }
    }
  }

  private listener(round: () => FriendRound): Listener {
    return {
      connected: () => {
        this.connected = true
        this.interrupted = false
        this.round = round()
        if (platform.rooms && this.link instanceof RoomLink) {
          platform.rooms.update(this.link.id, false)
          this.published = true
          const name = platform.rooms.username
          if (name) this.link.send(JSON.stringify({ player: Array.from(name).slice(0, 24).join('') }))
        }
        this.enter()
        notice('好友已连接')
      },
      message: (data) => {
        try {
          const packet = JSON.parse(data)
          if (platform.rooms && typeof packet?.player === 'string') {
            this.opponent = Array.from(packet.player.replace(/[\p{Cc}\p{Cf}]/gu, ''))
              .slice(0, 24)
              .join('')
            this.hall.game?.change()
            return
          }
          this.apply(packet, false)
        } catch {
          this.link?.fail('双方棋局不一致，请重新邀请。')
        }
      },
      unstable: (value) => {
        this.interrupted = value
        this.hall.game?.change()
      },
      lost: (reason) => {
        this.withdraw()
        this.link = undefined
        if (!this.connected) {
          this.setup(this.hosting, this.manual)
          this.status(reason, true)
          return
        }
        this.connected = false
        this.interrupted = false
        this.round!.asking = undefined
        this.message = reason
        this.hall.game?.change()
        notice(reason)
      },
    }
  }

  private enter() {
    const { side, moves } = this.round!
    this.hall.enter({ mode: 'friend', side, played: moves, fox: 0 })
  }

  get available() {
    return this.connected && !this.interrupted
  }

  get canMove() {
    return this.available && this.round?.myTurn && this.hall.game?.phase === 'ready'
  }

  get canAsk() {
    return this.available && this.round?.canAsk(this.round.side) && this.hall.game?.phase !== 'flying'
  }

  get invitedAgain() {
    const r = this.round
    return !!(r?.finished && r.asking && r.asking !== r.side)
  }

  get state() {
    if (!this.connected) return '已断开'
    if (this.interrupted) return '尝试恢复连接'
    if (this.invitedAgain) return '好友邀你换色再战'
    if (this.round?.asking)
      return this.round.asking === this.round.side ? '等待好友答复' : '好友发来请求'
    return ''
  }

  get pauseNote() {
    return this.connected ? '好友仍可落子。返回主庭将断开连接，本地进度不受影响。' : this.message
  }

  ask() {
    if (this.canAsk) this.act('ask')
  }

  respond(accept: boolean) {
    const r = this.round
    if (r && r.asking === other(r.side)) this.act(accept ? 'accept' : 'decline')
  }

  move(point: number) {
    if (
      this.canMove &&
      Number.isInteger(point) &&
      point >= 0 &&
      point < 225 &&
      !this.round!.moves.includes(point)
    )
      this.act('move', point)
  }

  private act(action: Action, point?: number) {
    if (!this.available || !this.round || !this.link) return
    const packet = { rev: this.round.rev, action, point }
    if (this.link.send(JSON.stringify(packet))) this.apply(packet, true)
  }

  private apply(packet: Packet, local: boolean) {
    const r = this.round!
    const event = r.apply(packet, local ? r.side : other(r.side))
    if (event === 'rematch' || event === 'undo') {
      this.enter()
      notice(event === 'undo' ? '已悔棋' : '换色再战 · 你执' + sideName(r.side))
    } else {
      if (event === 'crossed') notice('双方同时发起请求，请由一方重试。')
      if (event === 'declined' && !local) notice('好友谢绝了请求')
      this.hall.game!.change()
    }
  }

  // A reply can arrive before the local landing animation finishes (e.g. a
  // background tab). Keep the authoritative move list independent of the 3D clock.
  sync() {
    const r = this.round!,
      g = this.hall.game!
    if (g.phase === 'ready' && g.moves.length < r.moves.length) {
      g.launch(r.moves[g.moves.length])
      return true
    }
    if (r.resigned && g.phase === 'ready') {
      g.endByResignation(r.resigned)
      return true
    }
    by('peerAsk').hidden =
      !this.available || !r.asking || r.asking === r.side || g.endedGame || g.phase === 'flying'
    put($('#peerAsk b'), '好友想撤回 ' + r.undoCount(other(r.side)) + ' 手')
    button('resign').disabled = !this.canMove
    if (this.hall.panel === 'pause') put(by('saveInfo'), this.pauseNote)
    return false
  }
}

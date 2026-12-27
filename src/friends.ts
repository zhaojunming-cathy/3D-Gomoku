import type { Hall } from './hall'
import { $, by, button, notice, plate } from './ui'
import { other, type Side } from './rules.ts'
import { sideName } from './journey.ts'
import { FriendRound, type Packet, type Action } from './friend-round.ts'
import { decodeSignal, newInvitation, PeerLink, type Invitation } from './peer.ts'

const input = () => $<HTMLTextAreaElement>('#friendInput')
const output = () => $<HTMLTextAreaElement>('#friendOutput')
const publicPage =
  location.protocol === 'https:' && !['localhost', '127.0.0.1', '[::1]'].includes(location.hostname)
const supported =
  typeof RTCPeerConnection !== 'undefined' &&
  typeof CompressionStream !== 'undefined' &&
  typeof DecompressionStream !== 'undefined'

export class Friends {
  private hall: Hall
  private side: Side = 1
  private hosting = true
  private code = ''
  private shareText = ''
  private attempt = 0
  private link?: PeerLink
  private interrupted = false
  private message = ''
  round?: FriendRound
  connected = false

  constructor(hall: Hall) {
    this.hall = hall
    by('friends').onclick = by('duelFriends').onclick = by('reconnect').onclick = () => this.open()
    by('hostTab').onclick = () => this.setup(true)
    by('joinTab').onclick = () => this.setup(false)
    by('hostBlack').onclick = () => this.choose(1)
    by('hostWhite').onclick = () => this.choose(2)
    by('peerAction').onclick = () => void this.submit()
    by('peerReset').onclick = () => this.setup(this.hosting)
    by('copySignal').onclick = () => void this.copy(this.shareText)
    by('copyCode').onclick = () => void this.copy(this.code)
    output().onclick = () => output().select()
    by('peerYes').onclick = () => this.respond(true)
    by('peerNo').onclick = () => this.respond(false)
    by('resign').onclick = () => {
      hall.confirm('认输后本局结束，双方仍可换色再战。', '确认认输', () => {
        hall.close()
        if (this.canMove) this.act('resign')
      })
    }
    addEventListener('pagehide', () => {
      if (this.connected) this.link?.fail()
      else if (this.link) this.link.fail('原连接已关闭，请重新交换邀请。')
    })
    const incoming = () => {
      if (!location.hash.startsWith('#invite=')) return
      const code = location.hash.slice(8, 8 + 16384)
      try {
        history.replaceState(history.state, '', location.href.split('#')[0])
      } catch {}
      if (!hall.pending && !this.link && (hall.atTitle || this.round)) this.open(code)
    }
    addEventListener('hashchange', incoming)
    incoming()
  }

  private open(code?: string) {
    this.hall.show('friend')
    this.setup(code === undefined)
    if (code !== undefined && supported) {
      input().value = code
      by('friendTip').textContent = '邀请已填入。确认来自好友后，生成应答码发回给对方。'
    }
  }

  private status(text: string, error = false) {
    by('peerState').textContent = text
    by('peerState').classList.toggle('error', error)
  }

  private choose(side: Side) {
    this.side = side
    by('hostBlack').setAttribute('aria-pressed', String(side === 1))
    by('hostWhite').setAttribute('aria-pressed', String(side === 2))
  }

  private setup(host: boolean) {
    this.cancelSetup()
    this.hosting = host
    const resume = this.round && !this.round.finished ? this.round : undefined
    this.choose(resume?.side ?? this.side)
    by('hostTab').setAttribute('aria-pressed', String(host))
    by('joinTab').setAttribute('aria-pressed', String(!host))
    by('friendTabs').hidden = by('peerAction').hidden = !supported
    by('friendSides').hidden = !host || !!resume || !supported
    by('peerReset').hidden = by('outgoing').hidden = true
    by('incoming').hidden = host || !supported
    by('friendTip').textContent = !supported
      ? '请使用支持 WebRTC 和压缩流的新版浏览器。'
      : host
        ? resume
          ? '保留当前 ' +
            resume.moves.length +
            ' 手，你仍执' +
            sideName(resume.side) +
            '。请把新邀请发给原来的好友。'
          : '选择你的棋色，把邀请发给好友，再填入好友发回的应答码。'
        : '粘贴好友的邀请，生成应答码发回给对方。请保持此页面打开。'
    by('inLabel').textContent = '好友的邀请'
    input().placeholder = '粘贴邀请链接或 YJ1-I- 开头的邀请码'
    plate(by('peerAction'), host ? (resume ? '生成续局邀请' : '生成邀请') : '生成应答码')
    button('peerAction').disabled = !this.hall.game
    this.status(!this.hall.game && supported ? '正在准备棋盘…' : '')
  }

  loaded() {
    if (this.hall.panel === 'friend' && this.hall.dialog.open) {
      button('peerAction').disabled = false
      this.status('')
    }
  }

  // Keep asynchronous completions from a cancelled dialog out of the next one.
  cancelSetup() {
    this.attempt++
    if (!this.connected) {
      this.link?.close()
      this.link = undefined
    }
    this.code = this.shareText = input().value = output().value = ''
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
    output().value = value
    try {
      await navigator.clipboard.writeText(value)
      if (attempt === this.attempt) this.status('已复制，请私发给好友。')
    } catch {
      if (attempt !== this.attempt) return
      output().focus()
      output().select()
      this.status('请手动复制选中的内容。')
    }
  }

  private async submit() {
    const attempt = ++this.attempt
    const active = button('peerAction')
    active.disabled = true
    const waiting = this.link
    try {
      if (waiting) {
        const answer = await decodeSignal(input().value, 'answer')
        if (attempt !== this.attempt) return
        await waiting.finish(answer)
        if (attempt !== this.attempt || this.connected) return
        by('incoming').hidden = by('outgoing').hidden = active.hidden = true
        by('friendTip').textContent = '已收到应答，请双方保持页面打开。'
        this.status('正在建立直连…')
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
      this.status('正在收集网络地址…')
      const link = this.createLink(invitation, round)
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
      $('#copySignal span').textContent = '复制' + label
      by('outLabel').textContent = this.hosting
        ? '第一步 · 私发' + label + '给好友'
        : '把应答码发回给邀请人'
      by('friendTip').textContent =
        '你执' +
        sideName(round.side) +
        (round.moves.length ? ' · 续接 ' + round.moves.length + ' 手' : ' · 黑方先行') +
        '。请勿刷新或关闭本页。' +
        (this.hosting && !linkMode ? '好友在「好友联机 → 加入对局」粘贴邀请码。' : '')
      if (this.hosting) {
        by('inLabel').textContent = '第二步 · 填入好友的应答码'
        input().placeholder = '粘贴 YJ1-A- 开头的应答码'
        by('incoming').hidden = active.hidden = active.disabled = false
        plate(active, '连接好友')
      }
      this.status(this.hosting ? '' : '等待邀请人填入应答码…')
    } catch (e) {
      if (attempt !== this.attempt) return
      const msg =
        e instanceof Error && !(e instanceof DOMException)
          ? e.message
          : '无法处理连接信息，请重新生成邀请。'
      if (!waiting && this.link) this.link.fail(msg)
      else {
        if (active.hidden) this.setup(this.hosting)
        this.status(msg, true)
        active.disabled = false
      }
    }
  }

  private createLink(invitation: Invitation, round: FriendRound) {
    return new PeerLink(invitation, {
      connected: () => {
        this.connected = true
        this.interrupted = false
        this.round = round
        this.enter()
        notice('好友已连接')
      },
      message: (data) => {
        try {
          this.apply(JSON.parse(data), false)
        } catch {
          this.link?.fail('双方棋局不一致，请重新邀请。')
        }
      },
      unstable: (value) => {
        this.interrupted = value
        this.hall.game?.change()
      },
      lost: (reason) => {
        this.link = undefined
        if (!this.connected) {
          this.setup(this.hosting)
          this.status(reason, true)
          return
        }
        this.connected = false
        this.interrupted = false
        round.asking = undefined
        this.message = reason
        this.hall.game?.change()
        notice(reason)
      },
    })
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
    $('#peerAsk b').textContent = '好友想撤回 ' + r.undoCount(other(r.side)) + ' 手'
    button('resign').disabled = !this.canMove
    if (this.hall.panel === 'pause') by('saveInfo').textContent = this.pauseNote
    return false
  }
}

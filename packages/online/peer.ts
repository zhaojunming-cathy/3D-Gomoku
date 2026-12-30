type Side = 1 | 2

// Independent STUN providers. A network blocking one must not block the other.
export const stun = ['stun:stun.cloudflare.com:3478', 'stun:global.stun.twilio.com:3478']
export const rtcSupported =
  typeof RTCPeerConnection !== 'undefined' &&
  typeof CompressionStream !== 'undefined' &&
  typeof DecompressionStream !== 'undefined'
const maxLength = 16384
// Only these messages are intended for players. Browser errors can contain
// protocol details that do not tell a player how to get back in the game.
export class LinkError extends Error {}
const failed = '没能连上好友，请换个网络后重新邀请。'
export type Invitation = { id: string; side: Side; moves: number[] }
type Signal = Invitation & { type: 'offer' | 'answer'; sdp: string }

export function newInvitation(side: Side, moves: number[]): Invitation {
  const bytes = crypto.getRandomValues(new Uint8Array(12))
  return {
    id: Array.from(bytes, (n) => n.toString(16).padStart(2, '0')).join(''),
    side,
    moves: moves.slice(),
  }
}

export async function encodeSignal(data: Signal) {
  const bytes = new Blob([JSON.stringify(data)]).stream().pipeThrough(new CompressionStream('gzip'))
  const compressed = new Uint8Array(await new Response(bytes).arrayBuffer())
  if (compressed.length > 12000) throw new LinkError('暂时无法生成联机码，请换个网络再试。')
  const base64 = btoa(String.fromCharCode(...compressed))
    .replaceAll('+', '-')
    .replaceAll('/', '_')
    .replace(/=+$/, '')
  return (data.type === 'offer' ? 'YJ1-I-' : 'YJ1-A-') + base64
}

export async function decodeSignal(
  input: string,
  type: Signal['type'],
  maxMoves = 224,
): Promise<Signal> {
  const name = type === 'offer' ? '邀请' : '应答'
  try {
    if (input.length > maxLength) throw Error()
    const code = input.replace(/\s+/g, '').split('#invite=').at(-1)!
    if (!code.startsWith(type === 'offer' ? 'YJ1-I-' : 'YJ1-A-')) throw Error()
    const raw = atob(code.slice(6).replaceAll('-', '+').replaceAll('_', '/'))
    const data = Uint8Array.from(raw, (c) => c.charCodeAt(0))
    const reader = new Blob([data])
      .stream()
      .pipeThrough(new DecompressionStream('gzip'))
      .getReader()
    const output = new Uint8Array(32768)
    let pos = 0
    for (;;) {
      const { done, value } = await reader.read()
      if (done) break
      if (pos + value.length > output.length) {
        await reader.cancel()
        throw Error()
      }
      output.set(value, pos)
      pos += value.length
    }
    const signal = JSON.parse(new TextDecoder().decode(output.subarray(0, pos)))
    const { id, side, moves, sdp } = signal
    if (
      signal.type !== type ||
      typeof id !== 'string' ||
      !/^[0-9a-f]{24}$/.test(id) ||
      (side !== 1 && side !== 2) ||
      !Array.isArray(moves) ||
      moves.length > maxMoves ||
      typeof sdp !== 'string' ||
      !sdp.startsWith('v=0') ||
      sdp.match(/^m=/gm)?.length !== 1 ||
      !/^m=application /m.test(sdp) ||
      !/^a=fingerprint:/m.test(sdp) ||
      !/^a=candidate:/m.test(sdp)
    )
      throw Error()
    return { id, side, moves, sdp, type }
  } catch {
    throw new LinkError(name + '码无效，请粘贴完整的' + name + '码。')
  }
}

export type Listener = {
  connected(): void
  message(data: string): void
  unstable(value: boolean): void
  lost(reason: string): void
}

export class PeerLink {
  private pc = new RTCPeerConnection({ iceServers: stun.map((urls) => ({ urls })) })
  private channel = this.pc.createDataChannel('yijing-v1', { negotiated: true, id: 0 })
  private listener: Listener
  private invitation: Invitation
  private timer = 0
  private closed = false
  private ready = false
  private finishGathering?: () => void

  constructor(invitation: Invitation, listener: Listener) {
    this.listener = listener
    this.invitation = invitation
    const { pc, channel } = this
    const hello = JSON.stringify([invitation.id, invitation.side, invitation.moves])
    channel.onopen = () => this.send(hello)
    channel.onmessage = ({ data }) => {
      if (this.closed) return
      if (!this.ready) {
        if (data !== hello) return this.fail('邀请信息不一致，请重新邀请。')
        this.ready = true
        clearTimeout(this.timer)
        listener.connected()
      } else if (typeof data === 'string' && data.length <= 256) listener.message(data)
      else this.fail('棋局无法继续，请重新邀请好友。')
    }
    channel.onerror = channel.onclose = () => this.fail()
    pc.onconnectionstatechange = () => {
      if (this.closed) return
      if (pc.connectionState === 'failed' || pc.connectionState === 'closed') this.fail()
      else if (this.ready && pc.connectionState === 'disconnected') {
        this.timeout(15000)
        listener.unstable(true)
      } else if (this.ready && pc.connectionState === 'connected') {
        clearTimeout(this.timer)
        listener.unstable(false)
      }
    }
    pc.oniceconnectionstatechange = () => {
      if (pc.iceConnectionState === 'failed') this.fail()
    }
    this.timeout(10 * 60 * 1000, '邀请已过期，请重新生成。')
  }

  private timeout(ms: number, message?: string) {
    clearTimeout(this.timer)
    this.timer = window.setTimeout(() => this.fail(message), ms)
  }

  // Non-trickle ICE: ship candidates in the same code as the description.
  // A blocked STUN endpoint should not prevent a same-LAN connection.
  private async gather(type: Signal['type']) {
    const { pc } = this
    if (pc.iceGatheringState !== 'complete') {
      await new Promise<void>((resolve) => {
        let grace = 0
        const done = () => {
          clearTimeout(timer)
          clearTimeout(grace)
          pc.onicecandidate = null
          pc.onicegatheringstatechange = null
          this.finishGathering = undefined
          resolve()
        }
        const timer = window.setTimeout(done, 3600)
        // Non-trickle peers still need a moment for the other interface or
        // address family. Do not wait out a blocked provider's full timeout.
        const check = () => {
          if (!grace && / typ srflx\b/.test(pc.localDescription?.sdp ?? ''))
            grace = window.setTimeout(done, 450)
        }
        pc.onicecandidate = check
        check()
        this.finishGathering = done
        pc.onicegatheringstatechange = () => {
          if (pc.iceGatheringState === 'complete') done()
        }
      })
    }
    const sdp = pc.localDescription?.sdp
    if (this.closed || !sdp || !/^a=candidate:/m.test(sdp))
      throw new LinkError('暂时无法联机，请检查网络或换个浏览器。')
    const { id, side, moves } = this.invitation
    return encodeSignal({ type, id, side, moves, sdp })
  }

  async offer() {
    await this.pc.setLocalDescription(await this.pc.createOffer())
    return this.gather('offer')
  }

  async answer(offer: Signal) {
    await this.pc.setRemoteDescription({ type: 'offer', sdp: offer.sdp })
    await this.pc.setLocalDescription(await this.pc.createAnswer())
    return this.gather('answer')
  }

  async finish(answer: Signal) {
    const { id, side, moves } = this.invitation
    if (
      answer.id !== id ||
      answer.side !== side ||
      JSON.stringify(answer.moves) !== JSON.stringify(moves)
    )
      throw new LinkError('应答码与这次邀请不匹配，请好友打开最新邀请。')
    await this.pc.setRemoteDescription({ type: 'answer', sdp: answer.sdp })
    if (!this.ready) this.timeout(30000)
  }

  send(text: string) {
    try {
      if (this.channel.readyState !== 'open') throw Error()
      this.channel.send(text)
      return true
    } catch {
      this.fail()
      return false
    }
  }

  fail(reason = this.ready ? '连接已断开，棋局仍在本页。' : failed) {
    if (this.closed) return
    this.close()
    this.listener.lost(reason)
  }

  close() {
    this.closed = true
    clearTimeout(this.timer)
    this.finishGathering?.()
    this.channel.close()
    this.pc.close()
  }
}

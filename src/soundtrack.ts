import { bytes } from './files'
import { pieces, type MusicMode } from './score-data'

type Voice = {
  track: number
  node: AudioBufferSourceNode
  gain: GainNode
  start: number
  buffer: AudioBuffer
}

// Keep only the current performance and its fading predecessor decoded.
// A full album of decoded stereo audio would be much larger than the board.
export class Soundtrack {
  mode: MusicMode = 'scene'
  index = 0
  volume = 60
  paused = true
  loading = false
  failed = false
  changed?: () => void
  private scene = 0
  private ctx?: AudioContext
  private output?: GainNode
  private current?: Voice
  private retiring?: Voice
  private resume?: { track: number; buffer: AudioBuffer; offset: number }
  private request?: AbortController
  private debounce = 0
  private advance = 0
  private missed = 0
  private encoded = new Map<number, Uint8Array>()

  get sounding() {
    return this.current?.track
  }
  visit(scene: number) {
    this.scene = scene
    if (this.mode === 'scene') this.select('scene')
  }
  select(mode: MusicMode, track = this.index) {
    this.missed = 0
    this.choose(mode, track)
  }
  private choose(mode: MusicMode, track: number) {
    const next = mode === 'scene' ? this.scene : track
    if (!pieces[next]) return
    this.mode = mode
    if (this.index !== next || this.failed) {
      this.index = next
      this.failed = false
      this.prepare()
    } else this.schedule()
    this.changed?.()
  }
  setVolume(percent: number) {
    this.volume = Math.max(0, Math.min(100, percent))
    if (this.output && this.ctx)
      this.output.gain.setTargetAtTime(this.level, this.ctx.currentTime, 0.025)
  }
  private get level() {
    return 0.94 * Math.pow(this.volume / 100, 1.5)
  }
  play(ctx: AudioContext) {
    if (!this.paused) return
    if (!this.output) {
      this.ctx = ctx
      this.output = ctx.createGain()
      this.output.gain.value = this.level
      this.output.connect(ctx.destination)
    }
    this.paused = false
    this.failed = false
    this.missed = 0
    this.prepare()
    this.changed?.()
  }
  pause() {
    if (this.paused) return
    this.paused = true
    this.cancelLoad()
    const now = this.ctx!.currentTime
    if (this.current) {
      const { track, buffer, start } = this.current
      this.resume = { track, buffer, offset: (now - start) % buffer.duration }
      this.fadeOut(this.current, 0.07)
      this.current = undefined
    }
    this.changed?.()
  }
  private cancelLoad() {
    clearTimeout(this.debounce)
    clearTimeout(this.advance)
    this.request?.abort()
    this.request = undefined
    this.loading = false
  }
  private prepare() {
    this.cancelLoad()
    if (this.paused) return
    const track = this.index
    if (this.current?.track === track) {
      this.missed = 0
      return this.schedule()
    }
    const saved = this.resume
    this.resume = undefined
    if (saved?.track === track) return this.start(track, saved.buffer, saved.offset)
    // A single tap can both unlock audio and enter a match. Let the last
    // scene selection win before requesting a file, including on slow phones.
    this.loading = true
    const request = (this.request = new AbortController())
    this.debounce = window.setTimeout(() => void this.load(track, request), 140)
  }
  private async load(track: number, request: AbortController) {
    const timer = window.setTimeout(() => request.abort(), 25000)
    try {
      const data = this.encoded.get(track) ?? (await bytes('music' + track, request.signal))
      if (this.request !== request) return
      // Decoding detaches the input ArrayBuffer. Cache the small compressed
      // originals so changing back to a map doesn't download it a second time.
      const buffer = await this.ctx!.decodeAudioData(data.slice().buffer)
      if (this.request !== request) return
      this.encoded.set(track, data)
      this.start(track, buffer)
    } catch {
      if (this.request !== request) return
      // Keep the previous track playing. A tap on the unavailable piece retries.
      this.request = undefined
      this.loading = false
      this.failed = true
      this.missed++
      this.changed?.()
      this.schedule()
    } finally {
      clearTimeout(timer)
    }
  }
  private start(track: number, buffer: AudioBuffer, offset = 0) {
    const c = this.ctx!
    const node = c.createBufferSource()
    const gain = c.createGain()
    node.buffer = buffer
    node.loop = true
    node.connect(gain)
    gain.connect(this.output!)
    const now = c.currentTime
    const previous = this.current
    gain.gain.setValueAtTime(0, now)
    gain.gain.linearRampToValueAtTime(1, now + (previous ? 1.4 : 0.12))
    node.start(now, offset)
    this.current = { track, node, gain, start: now - offset, buffer }
    if (previous) this.fadeOut(previous, 1.4)
    this.request = undefined
    this.loading = this.failed = false
    this.missed = 0
    this.changed?.()
    this.schedule()
  }
  private fadeOut(voice: Voice, seconds: number) {
    const now = this.ctx!.currentTime
    // Even when tapping rapidly, never accumulate a stack of fading songs.
    if (this.retiring) this.stop(this.retiring, now, 0.035)
    this.retiring = voice
    this.stop(voice, now, seconds)
  }
  private stop(voice: Voice, now: number, seconds: number) {
    const { gain, node } = voice
    const value = gain.gain.value
    gain.gain.cancelScheduledValues(now)
    gain.gain.setValueAtTime(value, now)
    gain.gain.linearRampToValueAtTime(0, now + seconds)
    node.onended = () => {
      node.disconnect()
      gain.disconnect()
      if (voice === this.retiring) this.retiring = undefined
    }
    node.stop(now + seconds)
  }
  private schedule() {
    clearTimeout(this.advance)
    if (this.paused || this.loading || this.mode !== 'list') return
    const next = () => this.choose('list', (this.index + 1) % pieces.length)
    if (this.failed) {
      // Try each song at most once if the whole album is unavailable.
      if (this.missed < pieces.length) this.advance = window.setTimeout(next, 1500)
      return
    }
    if (!this.current) return
    const { buffer, start } = this.current
    const elapsed = (this.ctx!.currentTime - start) % buffer.duration
    const remaining = buffer.duration - elapsed
    // If the next track takes longer to arrive the looping source bridges
    // the gap. AudioContext time also stops during a frozen victory replay.
    this.advance = window.setTimeout(
      () => {
        if (this.ctx?.state !== 'running') return this.schedule()
        next()
      },
      Math.max(1, remaining - 1.8) * 1000,
    )
  }
}

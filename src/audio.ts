import { Soundtrack } from './soundtrack'
import { Notes } from './notes'
export class Sound extends Notes {
  ctx?: AudioContext
  music = new Soundtrack()
  bus?: GainNode
  effects?: GainNode
  muted = false
  platformMuted = false
  adMuted = false
  get silent() {
    return this.muted || this.platformMuted || this.adMuted
  }
  sfx = true
  bgm = true
  playing = false
  frozen = false
  constructor() {
    super()
    // On iOS, a foregrounded AudioContext can require a fresh user gesture.
    document.addEventListener(
      'touchend',
      () => {
        if (this.playing && this.ctx?.state !== 'running') this.unlock()
      },
      { passive: true },
    )
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) {
        this.music.pause()
        void this.ctx?.suspend().catch(() => {})
      } else if (this.playing) this.unlock()
    })
  }
  unlock() {
    if (this.silent || this.frozen || document.hidden) return
    if (!window.AudioContext) return
    if (!this.ctx) {
      this.ctx = new AudioContext()
      this.bus = this.ctx.createGain()
      this.bus.gain.value = 0.72
      this.bus.connect(this.ctx.destination)
      this.effects = this.ctx.createGain()
      this.effects.connect(this.bus)
    }
    if (this.ctx.state !== 'running') void this.ctx.resume().catch(() => {})
    if (this.bgm && this.music.volume) this.music.play(this.ctx)
    this.playing = true
  }
  update() {
    if (this.silent || !this.bgm || !this.music.volume) this.music.pause()
    if (this.bus) this.bus.gain.value = this.silent ? 0 : 0.72
    if (!this.silent) this.unlock()
  }
  cancel() {
    if (!this.ctx || !this.bus) return
    this.effects?.disconnect()
    this.effects = this.ctx.createGain()
    this.effects.connect(this.bus)
  }
  tone(
    freq: number,
    duration = 0.45,
    volume = 0.1,
    delay = 0,
    to = freq,
    type: OscillatorType = 'sine',
  ) {
    if (!this.ctx || this.silent || !this.sfx || !this.effects) return
    const c = this.ctx,
      n = c.currentTime + delay,
      osc = c.createOscillator(),
      g = c.createGain()
    osc.type = type
    osc.frequency.setValueAtTime(freq, n)
    osc.frequency.exponentialRampToValueAtTime(to, n + duration * 0.86)
    g.gain.setValueAtTime(0.00001, n)
    g.gain.exponentialRampToValueAtTime(volume, n + 0.008)
    g.gain.exponentialRampToValueAtTime(0.00001, n + duration)
    osc.connect(g)
    g.connect(this.effects)
    osc.start(n)
    osc.stop(n + duration + 0.02)
  }
}

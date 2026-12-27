import { Soundtrack } from './soundtrack'
export class Sound {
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
  pluck(f: number, delay = 0, volume = 0.127) {
    this.tone(f, 1.4, volume, delay)
    this.tone(f * 2.001, 0.71, volume * 0.4, delay)
    this.tone(f * 3.005, 0.48, volume * 0.19, delay)
    this.tone(f, 1.35, volume * 0.16, delay + 0.23)
  }
  land(side: number, strength: number, defended: boolean) {
    this.tone(side === 1 ? 315 : 478, 0.18, 0.28, 0, side === 1 ? 117 : 207, 'triangle')
    this.tone(1738, 0.09, 0.1, 0, 624)
    if (defended) {
      this.tone(1134, 0.49, 0.082, 0.02, 244)
      this.pluck(293.66, 0.15)
    } else if (strength === 3) {
      this.pluck(440, 0.05)
      this.pluck(587.33, 0.18)
    } else if (strength === 4) {
      this.pluck(293.66, 0.05)
      this.pluck(440, 0.17)
      this.pluck(739.99, 0.34)
      this.tone(98, 1.82, 0.23, 0, 61)
    }
  }
  // The same pentatonic palette as the stones, with a short signature for
  // each rival. A resumed or rewound round doesn't retrigger this phrase.
  greeting(index: number) {
    const theme = [
      [440, 493.88, 659.25],
      [587.33, 493.88, 440],
      [369.99, 587.33, 740],
      [880, 739.99, 587.33],
      [293.66, 440, 880],
    ]
    theme[index].forEach((note, i) => this.pluck(note, 0.08 + i * 0.115, 0.046))
  }
  chatter(white = false) {
    const p = white ? 1.25 : 1
    this.tone(666 * p, 0.237, 0.073, 0, 990 * p)
    this.tone(813 * p, 0.28, 0.057, 0.152, 630 * p)
  }
  win() {
    ;[293.66, 329.63, 369.99, 440, 493.88].forEach((n, i) => this.pluck(n, i * 0.16, 0.23))
    this.pluck(587.33, 0.96, 0.22)
    this.pluck(880, 1.14, 0.125)
    this.tone(81, 2.36, 0.19, 0.91, 219, 'triangle')
    this.tone(124, 2.33, 0.38, 2.16, 35)
    for (let j = 0; j < 9; j++) this.tone(740 + Math.random() * 1830, 0.3, 0.045, 2.26 + j * 0.074, 304)
    this.pluck(587.33, 3.9)
    this.pluck(740, 4.11)
    this.pluck(880, 4.32)
    this.pluck(1174, 4.58)
  }
}

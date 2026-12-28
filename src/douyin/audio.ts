import type { GameAudio } from '../game'
import { pieces } from '../score-data'
import { loadPackage, toast } from './runtime'

// InnerAudioContext can play packaged files on both the simulator and phones.
// Keep the short cues independent of the optional six-track music download.
export class NativeSound implements GameAudio {
  enabled = false
  frozen = false
  hidden = false
  private track = 0
  private playing = -1
  private theme?: InnerAudio
  private active = new Set<InnerAudio>()
  private timers = new Set<ReturnType<typeof setTimeout>>()
  private sequence = 0
  music = {
    pause: () => {
      this.sequence++
      this.theme?.pause()
      this.active.forEach((a) => a.pause())
    },
  }
  visit(index: number) {
    this.track = index
    this.unlock()
  }
  unlock() {
    if (!this.enabled || this.frozen || this.hidden) return
    this.active.forEach((a) => a.play())
    const token = ++this.sequence
    void loadPackage('music')
      .then(() => {
        if (token !== this.sequence) return
        if (this.playing !== this.track) {
          this.theme?.destroy()
          const player = (this.theme = tt.createInnerAudioContext())
          player.loop = true
          player.volume = 0.35
          player.onError((e) => console.warn('音乐载入失败', e))
          player.src = 'music/' + pieces[this.track].id + '.mp3'
          this.playing = this.track
        }
        this.theme?.play()
      })
      .catch((err) => {
        console.warn('音乐分包', err)
        if (token === this.sequence) toast('音乐未下载完成，可稍后重试')
      })
  }
  cancel() {
    for (const t of this.timers) clearTimeout(t)
    this.timers.clear()
    for (const a of this.active) a.destroy()
    this.active.clear()
  }
  private clip(key: string, volume = 1, delay = 0) {
    if (!this.enabled || this.frozen || this.hidden) return
    if (delay > 0) {
      const timer = setTimeout(() => {
        this.timers.delete(timer)
        this.clip(key, volume)
      }, delay * 1000)
      this.timers.add(timer)
      return
    }
    try {
      const a = tt.createInnerAudioContext()
      this.active.add(a)
      const close = () => {
        if (this.active.delete(a)) a.destroy()
      }
      a.onEnded(close)
      a.onError(close)
      a.volume = Math.min(1, volume)
      a.src = 'cues/' + key + '.mp3'
      a.play()
    } catch (error) {
      console.warn('音效', error)
    }
  }
  tone(f: number) {
    this.clip(f === 356 ? 'undo' : 'limit')
  }
  pluck(f: number, delay = 0, volume = 0.127) {
    this.clip('note' + Math.round(f), volume / 0.127, delay)
  }
  greeting(i: number) {
    this.clip('hi' + i)
  }
  land(side: number, n: number, defended: boolean) {
    this.clip('land' + side + (defended ? 'block' : n === 3 || n === 4 ? n : 0))
  }
  chatter(white = false) {
    this.clip(white ? 'fox' : 'ink')
  }
  win() {
    this.clip('win')
  }
}

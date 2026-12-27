import { platform, type Ad } from './index.ts'

// A break owns its pause until the vendor resolves. Advertising never
// changes a player's own mute, music or effects preferences.
export class Advertising {
  busy = false
  private last = 0
  ready(kind: Ad, played: number) {
    return !!platform.advertise && !this.busy && played - this.last >= (kind === 'midgame' ? 180 : 60)
  }
  async request(
    kind: Ad,
    played: number,
    block: (active: boolean) => void,
    mute: (muted: boolean) => void,
  ) {
    if (!this.ready(kind, played) || !platform.advertise) return false
    this.busy = true
    this.last = played
    block(true)
    try {
      return await platform.advertise(kind, () => mute(true))
    } catch {
      return false
    } finally {
      mute(false)
      this.busy = false
      block(false)
    }
  }
}

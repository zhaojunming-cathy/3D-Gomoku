// Keep the game independent of vendor SDKs. Each build installs one adapter
// before constructing any UI or loading player progress.
export type Store = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>
export type RoomHost = {
  initial?: string
  instant: boolean
  invite(code: string): string
  parse(input: string): string | undefined
  update(code: string, open: boolean): void
  leave(): void
  listen(join: (code: string) => void): void
  username?: string
}
export type Ad = 'midgame' | 'rewarded'
export interface Platform {
  fullscreen: boolean
  friends: boolean
  channel?: import('./language.ts').Channel
  progress?: Store
  rooms?: RoomHost
  onMute?(listener: (muted: boolean) => void): void
  gameplay?(playing: boolean): void
  attachRenderer?(renderer: import('three').WebGLRenderer, hall: import('../hall').Hall): void
  loading?(busy: boolean): void
  completed?(percent: number): void
  advertise?(kind: Ad, started: () => void): Promise<boolean>
}

export function deviceStore(): Store | undefined {
  try {
    return window.localStorage
  } catch {
    return undefined
  }
}

export let platform: Platform = { fullscreen: true, friends: true, progress: deviceStore() }
export function installPlatform(adapter: Platform) {
  platform = adapter
}

// Repainting a label, a landing animation or a peer update is not a new play.
export class Gameplay {
  private started?: number
  private elapsed = 0
  get seconds() {
    return (this.elapsed + (this.started === undefined ? 0 : performance.now() - this.started)) / 1000
  }
  set(playing: boolean) {
    if (playing === (this.started !== undefined)) return
    const now = performance.now()
    if (this.started !== undefined) this.elapsed += now - this.started
    this.started = playing ? now : undefined
    platform.gameplay?.(playing)
  }
}

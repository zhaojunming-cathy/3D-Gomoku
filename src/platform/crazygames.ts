import { deviceStore, type Platform, type RoomHost, type Store } from './index.ts'

type Params = Record<string, string>
type Settings = { muteAudio: boolean }
export type SDK = {
  init(): Promise<void>
  environment: 'disabled' | 'uninitialized' | 'local' | 'crazygames'
  data: Store
  user: {
    systemInfo: { locale: string }
    isUserAccountAvailable: boolean
    getUser(): Promise<{ username: string } | null>
  }
  game: {
    settings: Settings
    addSettingsChangeListener(fn: (s: Settings) => void): void
    isOfflineMode: boolean
    isInstantMultiplayer: boolean
    inviteParams: Params | null
    inviteLink(params: Params): string
    updateRoom(params: { roomId: string; isJoinable: boolean; inviteParams: Params | null }): void
    addJoinRoomListener(join: (p: Params) => void): void
    leftRoom(): void
    loadingStart(): void
    loadingStop(): void
    gameplayStart(): void
    gameplayStop(): void
    reportGameCompletedPercentage(value: number): void
  }
  ad: {
    requestAd(
      kind: 'midgame' | 'rewarded',
      handlers: {
        adStarted(): void
        adFinished(): void
        adError(): void
      },
    ): void
  }
}

// A missing host or a disabled optional module must never strand a player.
function guarded<T>(fn: () => T) {
  try {
    return fn()
  } catch {
    return undefined
  }
}

export async function withDeadline<T>(work: Promise<T>, ms: number) {
  let timer: ReturnType<typeof setTimeout> | undefined
  try {
    return await Promise.race([
      work,
      new Promise<undefined>((resolve) => {
        timer = setTimeout(() => resolve(undefined), ms)
      }),
    ])
  } catch {
    return undefined
  } finally {
    clearTimeout(timer)
  }
}

// SDK v3 wraps invite data in an encoded query string. Only consume the
// room number, never navigate to a pasted URL or forward tracking data.
function parseInvite(input: string) {
  const value = input.normalize('NFKC').trim()
  const digits = /^(\d{4})[ -]?(\d{4})$/.exec(value)
  if (digits) return digits[1] + digits[2]
  if (!/^https:\/\//i.test(value)) return
  try {
    const query = new URL(value).searchParams
    const nested = query.get('czy_invite_params')
    const data = nested === null ? query : new URLSearchParams(nested)
    const codes = data.getAll('yjRoom')
    if (codes.length === 1 && /^\d{8}$/.test(codes[0])) return codes[0]
  } catch {}
}

function multiplayer(sdk: SDK): RoomHost {
  const game = sdk.game
  const rooms: RoomHost = {
    initial: game.inviteParams?.yjRoom,
    instant: game.isInstantMultiplayer,
    parse: parseInvite,
    invite: (code) => guarded(() => game.inviteLink({ yjRoom: code })) || '',
    update: (code, open) =>
      guarded(() =>
        game.updateRoom({
          roomId: code,
          isJoinable: open,
          inviteParams: open ? { yjRoom: code } : null,
        }),
      ),
    leave: () => guarded(() => game.leftRoom()),
    listen: (join) =>
      guarded(() =>
        game.addJoinRoomListener((params) => {
          if (params?.yjRoom) join(params.yjRoom)
        }),
      ),
  }
  if (guarded(() => sdk.user.isUserAccountAvailable)) {
    void guarded(() =>
      sdk.user
        .getUser()
        .then((user) => {
          rooms.username = user?.username
        })
        .catch(() => {}),
    )
  }
  return rooms
}

export function crazyPlatform(sdk: SDK | undefined, configure?: typeof fullLaunch): Platform {
  const fallback = { fullscreen: false, friends: false, progress: deviceStore(), locale: 'en' }
  if (!sdk || !['local', 'crazygames'].includes(sdk.environment)) return fallback
  const game = sdk.game
  const data = guarded(() => sdk.data)
  const adapter: Platform = {
    ...fallback,
    locale: guarded(() => sdk.user.systemInfo.locale) || 'en',
    onMute(listener) {
      guarded(() => listener(game.settings.muteAudio))
      guarded(() => game.addSettingsChangeListener((s) => listener(s.muteAudio)))
    },
    gameplay: (playing) => guarded(() => (playing ? game.gameplayStart() : game.gameplayStop())),
    loading: (busy) => guarded(() => (busy ? game.loadingStart() : game.loadingStop())),
    completed: (value) => guarded(() => game.reportGameCompletedPercentage(value)),
    // The SDK owns the entire journey, including guest data. Never copy a
    // fallback local save over a signed-in account's preloaded progress.
    progress: data || fallback.progress,
  }
  if (configure && !game.isOfflineMode) configure(adapter, sdk)
  return adapter
}

// Only the Full entry references this function. The Basic build must carry
// neither the room implementation nor an SDK ad request.
export function fullLaunch(adapter: Platform, sdk: SDK) {
  adapter.friends = true
  adapter.rooms = multiplayer(sdk)
  adapter.advertise = (kind, started) =>
    new Promise<boolean>((resolve) => {
      let done = false,
        showing = false
      const finish = (ok: boolean) => {
        if (done) return
        done = true
        clearTimeout(timer)
        resolve(ok)
      }
      let timer = setTimeout(() => finish(false), 15000)
      try {
        sdk.ad.requestAd(kind, {
          adStarted() {
            if (done || showing) return
            showing = true
            clearTimeout(timer)
            // Recover if the vendor loses the final callback while a tab sleeps.
            timer = setTimeout(() => finish(false), 180000)
            started()
          },
          adFinished: () => finish(true),
          adError: () => finish(false),
        })
      } catch {
        finish(false)
      }
    })
}

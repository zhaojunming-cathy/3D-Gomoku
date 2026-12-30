import './compat'
import { DOMParser, Element, Node, Event, EventTarget } from 'linkedom'
import { gunzipSync, strFromU8, strToU8 } from 'fflate'
import { setupCanvases, InkPath } from './canvas'
import { compositor } from './present'
import {
  storage,
  session,
  navigation,
  secureRandom,
  request,
  Cancel,
  Address,
  WorkerFile,
  SearchWorker,
  audioContext,
} from './host'
import { read, load } from './package'
import { display } from './display'
import { bindInput } from './touch'

// Re-enter on the same native display in runtimes that cannot restart
// the VM. Retire animation callbacks and native listeners from the old Hall.
const screen = tt.createCanvas()
let retire = () => {}
async function launch() {
  retire()
  let live = true,
    interrupted = false,
    interval,
    renderer,
    ui
  const cleanups = []
  function on(key, listener) {
    if (!tt['on' + key]) return
    const callback = (...args) => {
      if (!live || interrupted) return
      // Native events can arrive before the next frame or context-loss event.
      if (gl.isContextLost?.()) return lost()
      listener(...args)
    }
    tt['on' + key](callback)
    cleanups.push(() => tt['off' + key]?.(callback))
  }
  retire = () => {
    live = false
    clearInterval(interval)
    for (const fn of cleanups) fn()
    ui?.dispose()
    // Lost contexts invalidate all GPU handles. Deleting those handles
    // against the restored WebKit context raises INVALID_OPERATION.
    if (!interrupted) renderer?.dispose()
  }
  const info = tt.getSystemInfoSync()
  const gl = screen.getContext('webgl2', {
    antialias: true,
    alpha: false,
    powerPreference: 'high-performance',
  })
  if (!gl) throw Error('此设备需要支持 WebGL 2 才能运行弈境')
  const doc = new DOMParser().parseFromString(MARKUP, 'text/html')
  const bus = new EventTarget()
  const nav = navigation(info)
  const location = new Address(SHARE_BASE)
  location.reload = () => {
    try {
      if (tt.restartMiniProgramSync) {
        tt.restartMiniProgramSync({})
        return
      }
    } catch {}
    if (gl.isContextLost?.()) {
      // Give the native canvas a chance to restore before rebuilding Three.
      const deadline = Date.now() + 3000
      const waitForRestore = () => {
        if (!live) return
        if (!gl.isContextLost()) return restart()
        if (Date.now() < deadline) return setTimeout(waitForRestore, 100)
        promptRecovery()
      }
      waitForRestore()
      return
    }
    restart()
  }
  // A Douyin canvas already fills the game window. Leave the web command
  // and its translated unsupported-window response available in native mode.
  doc.fullscreenEnabled = true
  doc.documentElement.requestFullscreen = async () => {
    if (!screen.requestFullscreen || !screen.exitFullscreen) throw Error('Fullscreen unavailable')
    await screen.requestFullscreen()
    doc.fullscreenElement = screen
    doc.onfullscreenchange?.()
  }
  doc.exitFullscreen = async () => {
    if (!screen.exitFullscreen) throw Error('Fullscreen unavailable')
    await screen.exitFullscreen()
    doc.fullscreenElement = null
    doc.onfullscreenchange?.()
  }
  const setRoom = (opts) => {
    const code = opts?.query?.room
    if (!/^\d{8}$/.test(code)) return
    location.hash = '#room=' + code
    bus.dispatchEvent(new Event('hashchange'))
  }
  setRoom(tt.getLaunchOptionsSync?.())
  const time = tt.getPerformance?.()
  const now = () => (time ? time.now() / 1000 : Date.now())
  const perf = {
    now,
    mark(name) {
      if (TT_DEBUG) console.log('YJ', name, Math.round(now()))
    },
  }
  const win = {
    document: doc,
    navigator: nav,
    performance: perf,
    location,
    localStorage: {
      getItem: storage.getItem,
      setItem: (key, value) => {
        if (live && !interrupted) storage.setItem(key, value)
      },
      removeItem: (key) => {
        if (live && !interrupted) storage.removeItem(key)
      },
    },
    AudioContext: audioContext,
    setTimeout: (...args) => setTimeout(...args),
    clearTimeout: (id) => clearTimeout(id),
    setInterval: (...args) => setInterval(...args),
    clearInterval: (id) => clearInterval(id),
    requestAnimationFrame: (fn) =>
      requestAnimationFrame(() => {
        if (live && !interrupted) fn(now())
      }),
    cancelAnimationFrame: (id) => cancelAnimationFrame(id),
    addEventListener: bus.addEventListener.bind(bus),
    removeEventListener: bus.removeEventListener.bind(bus),
  }
  function size() {
    const sys = tt.getSystemInfoSync()
    const w = (win.innerWidth = sys.windowWidth),
      h = (win.innerHeight = sys.windowHeight)
    const d = (win.devicePixelRatio = sys.pixelRatio || 1)
    win.safe = { top: 0, bottom: h, left: 0, right: w, ...sys.safeArea }
    win.capsule = tt.getMenuButtonBoundingClientRect?.()
    const ratio = Math.max(Math.min(d, 2), Math.min(d, Math.sqrt(3600000 / (w * h))))
    screen.width = Math.ceil(w * ratio)
    screen.height = Math.ceil(h * ratio)
  }
  size()
  const surface = setupCanvases(doc, screen, gl)
  const dictionary = async (path) => JSON.parse(strFromU8(gunzipSync(new Uint8Array(await read(path)))))
  // Only hint the first resource read. The engine resolves the real
  // preference and translations once, then drives documentElement.lang.
  let lang = 'zh-CN'
  try {
    const saved = storage.getItem('yijing_language_douyin')
    if (['en', 'ja', 'ko'].includes(saved)) lang = saved
  } catch {}
  const loadProfiles = (language) => dictionary('art/layout-' + language + '.bin')
  const [layout, profiles] = await Promise.all([dictionary('art/layout.bin'), loadProfiles(lang)])
  ui = display(doc, win, { ...layout, profiles, lang, loadProfiles }, screen, location.reload)
  const output = compositor(gl, screen, surface, ui, now)
  win.attachRenderer = (value) => {
    renderer = value
    output.attach(value)
  }
  cleanups.push(() => {
    if (!interrupted) output.dispose()
  })
  const by = (id) => doc.getElementById(id)
  for (const dialog of doc.querySelectorAll('dialog')) {
    dialog.open = false
    dialog.showModal = () => {
      dialog.setAttribute('open', '')
      dialog.open = true
      ui.invalidate()
    }
    dialog.close = () => {
      dialog.removeAttribute('open')
      dialog.open = false
      ui.invalidate()
    }
  }
  const proto = Element.prototype
  proto.scrollIntoView = proto.setPointerCapture = proto.releasePointerCapture = () => {}
  proto.getBoundingClientRect = function () {
    return ui.rect(this)
  }
  for (const [key, field] of Object.entries({
    clientHeight: 'height',
    clientWidth: 'width',
    offsetHeight: 'height',
    offsetWidth: 'width',
  }))
    Object.defineProperty(proto, key, {
      get() {
        return ui.rect(this)[field]
      },
      configurable: true,
    })
  for (const el of doc.querySelectorAll('input[type=range]'))
    Object.defineProperty(el, 'valueAsNumber', {
      get: () => +el.value,
      set: (v) => (el.value = String(v)),
    })
  const picker = by('chooseItem')
  picker.add = (opt) => picker.append(opt)
  by('friendOutput').select = () => tt.setClipboardData({ data: by('friendOutput').value })
  const Option = function (label, value) {
    const o = doc.createElement('option')
    o.value = value
    o.textContent = label
    return o
  }
  const history = {
    replaceState: () => {
      location.hash = ''
    },
  }
  doc.hidden = false
  const nativeStreams =
    globalThis.Blob?.prototype?.stream && globalThis.Response && globalThis.DecompressionStream
  const env = {
    RTCPeerConnection:
      nativeStreams && globalThis.btoa && globalThis.atob ? globalThis.RTCPeerConnection : undefined,
    CompressionStream: nativeStreams ? globalThis.CompressionStream : undefined,
    DecompressionStream: nativeStreams || undefined,
    ...win,
    window: win,
    self: win,
    Option,
    history,
    sessionStorage: session(),
    Node,
    Element,
    Event,
    Path2D: InkPath,
    AbortController: Cancel,
    AbortSignal: {},
    fetch: request,
    URL: Address,
    Blob: WorkerFile,
    Worker: SearchWorker,
    TextDecoder: class {
      decode(data) {
        return strFromU8(new Uint8Array(data))
      }
    },
    TextEncoder: class {
      encode(text) {
        return strToU8(text)
      }
    },
    DOMException: globalThis.DOMException || Error,
    crypto: secureRandom(),
    matchMedia: (query) => ({ matches: query.includes('pointer:coarse') }),
    getComputedStyle: () => ({
      left: Math.max(12, win.safe.left) + 'px',
      right: Math.max(12, win.innerWidth - win.safe.right) + 'px',
    }),
  }
  // On cold launch the host can report the capsule only after the first frame.
  function refreshCapsule() {
    const rect = tt.getMenuButtonBoundingClientRect?.()
    if (!rect?.bottom || (rect.bottom === win.capsule?.bottom && rect.left === win.capsule?.left)) return
    win.capsule = rect
    ui.resize()
  }
  win.requestAnimationFrame(refreshCapsule)
  const cancelTouches = bindInput(doc, win, ui, surface, Event, on)
  const hidden = () => {
    cancelTouches()
    doc.hidden = true
    bus.dispatchEvent(new Event('blur'))
    doc.dispatchEvent(new Event('visibilitychange'))
  }
  on('Hide', hidden)
  on('MemoryWarning', () => ui.trim(0))
  cleanups.push(hidden)
  on('Show', (opts) => {
    refreshCapsule()
    if (doc.hidden) {
      doc.hidden = false
      doc.dispatchEvent(new Event('visibilitychange'))
      ui.invalidate()
    }
    setRoom(opts)
  })
  on('NetworkStatusChange', (e) => {
    nav.onLine = e.isConnected
    if (nav.onLine) bus.dispatchEvent(new Event('online'))
  })
  const resize = () => {
    cancelTouches()
    size()
    ui.resize()
    bus.dispatchEvent(new Event('resize'))
  }
  on('WindowResize', resize)
  on('DeviceOrientationChange', resize)
  // Three listens on the DOM proxy, but the host owns the actual GL canvas.
  // The recovery prompt must still work when the compositor itself is lost.
  function lost(event) {
    event?.preventDefault?.()
    if (!live || interrupted) return
    interrupted = true
    hidden()
    surface.dispatchEvent(new Event('webglcontextlost', { cancelable: true }))
    promptRecovery()
  }
  function promptRecovery() {
    const message = by('retry').hidden ? '' : by('step').textContent
    tt.showModal({
      title: '弈境 · 灵棋',
      content: message || '画面中断，请重新进入以恢复棋局。',
      confirmText: by('retry').textContent || '重新进入',
      showCancel: false,
      success: ({ confirm }) => {
        if (live && confirm) location.reload()
      },
    })
  }
  screen.addEventListener?.('webglcontextlost', lost)
  cleanups.push(() => screen.removeEventListener?.('webglcontextlost', lost))
  const pump = () => {
    if (!live || interrupted) return
    if (gl.isContextLost?.()) return lost()
    if (!doc.hidden) output.present(ui.canvas, ui.draw(now()))
    requestAnimationFrame(pump)
  }
  if (TT_DEBUG) {
    const debug = (GameGlobal.yj = globalThis.yj = { win, doc, ui, surface, gl })
    const attach = win.attachRenderer
    win.attachRenderer = (renderer, hall) => {
      attach(renderer)
      debug.hall = hall
      debug.renderer = renderer
      renderer.debug.checkShaderErrors = true
      let last = '',
        lastView = ''
      const snapshot = () => {
        const g = hall.game
        const rig = g?.rig
        if (rig?.mode === 'home' && rig.age >= rig.duration && !hall.atTitle) {
          const view = JSON.stringify({
            angle: rig.now.angle,
            pitch: rig.now.pitch,
            distance: rig.now.distance,
            target: rig.now.target.toArray(),
            fov: rig.camera.fov,
            aspect: rig.camera.aspect,
            webgl: gl.getError(),
          })
          if (view !== lastView) {
            console.log('YJ_VIEW', view)
            lastView = view
          }
        }
        const state = JSON.stringify({
          title: hall.atTitle,
          panel: hall.dialog.open ? hall.panel : '',
          language: doc.documentElement.lang,
          picker: by('languageMenu').open,
          mode: g?.mode,
          level: g?.puzzle?.key,
          phase: g?.phase,
          moves: g?.moves.length,
          view: g?.rig.mode,
          menu: !by('cameraMenu').hidden,
          scene: hall.options.land,
          collection: !by('collection').hidden ? by('itemName').textContent : '',
          score: hall.audio.music.sounding,
          muted: hall.options.mute,
          musicFailed: hall.audio.music.failed,
          frozen: g?.frozen,
          fox: g?.difficulty,
          dialog: by('menuTitle').textContent,
          winner: g?.winner,
          friend: hall.panel === 'friend' ? by('peerState').textContent : undefined,
          room: !by('roomDigits').hidden,
          lens: !by('lens').hidden,
          ready: !!g,
          error: !by('retry').hidden,
          selected: hall.selection,
          qr: !by('roomQR').hidden,
          manual: by('friendInput').inputMode === 'text',
          undo: !!hall.friends?.round?.asking,
          notice: by('notice').hidden ? '' : by('notice').textContent,
        })
        if (last !== state) {
          console.log('YJ_STATE', state)
          last = state
        }
      }
      interval = setInterval(snapshot, 250)
      doc.addEventListener('click', (e) =>
        console.log(
          'YJ_ACTION',
          e.target.id ||
            e.target.dataset?.view ||
            e.target.dataset?.side ||
            e.target.textContent?.slice(0, 25),
        ),
      )
      doc.addEventListener('pointerup', () => setTimeout(snapshot, 1))
    }
    console.log(
      'YJ capabilities',
      JSON.stringify({
        secure: typeof globalThis.crypto?.getRandomValues,
        audio: typeof tt.getAudioContext().createOscillator,
        worker: typeof tt.createWorker,
        rtc: typeof env.RTCPeerConnection,
        streams: typeof env.CompressionStream,
        fullscreen: typeof screen.requestFullscreen,
        restart: typeof tt.restartMiniProgramSync,
      }),
    )
  }
  requestAnimationFrame(pump)
  require('./engine.js')(env)
  // Allow navigation at once. The game still awaits each resource before
  // decoding it. Vista images are also loaded by Three's ImageLoader.
  load(FILES.scape0).catch(() => {})
}
function restart() {
  launch().catch((e) => {
    console.error('YJ launch', String(e), e.stack)
    tt.showModal({
      title: '弈境 · 灵棋',
      content: String(e.message || e),
      showCancel: true,
      confirmText: '重试',
      success: ({ confirm }) => {
        if (confirm) restart()
      },
    })
  })
}
restart()

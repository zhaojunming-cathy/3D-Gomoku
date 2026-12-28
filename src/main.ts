import { makeStudio } from './studio'
import { FrameBudget } from './performance'
import { boardTexture } from './board'
import { roomTexture } from './room'
import { loadModels } from './models'
import { courtyard, animation } from './courtyard'
import { file } from './files'
import { by, notice } from './ui'
import * as T from 'three'
import { garden } from './garden'
import { Match } from './game'
import { wire } from './interface'
import type { Hall } from './hall'
import { realms } from './realms'
import { clamp, V } from './art'

const yieldFrame = () => new Promise<void>((resolve) => requestAnimationFrame(() => resolve()))
export async function play(hall: Hall, timber: Promise<ImageBitmap | undefined>) {
  const stage = document.querySelector('#stage')!
  const header = document.querySelector('header')!
  hall.progress(6, '唤醒棋灵')
  const assets = Promise.all([
    loadModels((n) => hall.progress(10 + Math.round(n * 54), '棋灵入庭'), TEST_MODE),
    roomTexture(),
  ])
  // Observe download failures immediately, even during renderer setup.
  void assets.catch(() => {})
  await yieldFrame()
  const renderer = new T.WebGLRenderer({
    antialias: true,
    alpha: false,
    powerPreference: 'high-performance',
  })
  // Shader log queries synchronize with the GPU. Validate all programs
  // in the test build and avoid round-trips on a player's first frame.
  renderer.debug.checkShaderErrors = TEST_MODE
  stage.appendChild(renderer.domElement)
  renderer.domElement.addEventListener(
    'webglcontextlost',
    (event) => {
      event.preventDefault()
      hall.failure('画面中断，请重新进入以恢复棋局。')
    },
    { once: true },
  )
  const budget = new FrameBudget()
  let quality = hall.options.eco ? 0 : 1
  budget.resize(quality, innerWidth, innerHeight, devicePixelRatio)
  renderer.setDrawingBufferSize(innerWidth, innerHeight, budget.ratio)
  renderer.domElement.style.width = renderer.domElement.style.height = '100%'
  const court = courtyard(renderer, quality)
  const { rig, scene, light, skyU } = court
  // Upload the map before the first draw submits hundreds of meshes.
  const surface = new T.Texture()
  surface.colorSpace = T.SRGBColorSpace
  const wood = timber.then((image) => {
    surface.copy(boardTexture(image))
    renderer.initTexture(surface)
    performance.mark('timber-ready')
  })
  void wood.catch(() => {})
  performance.mark('engine-ready')
  const [, room] = await assets
  scene.environment = room
  scene.environmentIntensity = 0.56
  hall.progress(69, '铺开山河')
  performance.mark('models-ready')
  await yieldFrame()
  const world = garden(scene, surface)
  performance.mark('garden-ready')
  hall.progress(78, '摆好棋盘')
  await yieldFrame()
  const game = new Match(scene, rig, hall.audio, matchMedia('(prefers-reduced-motion: reduce)').matches)
  performance.mark('actors-ready')
  const { team: spirits, fox, fx } = game
  let redraw = false
  function resize(level = quality) {
    const changed = quality !== level
    quality = level
    budget.resize(quality, innerWidth, innerHeight, devicePixelRatio)
    if (
      renderer.domElement.width !== Math.floor(innerWidth * budget.ratio) ||
      renderer.domElement.height !== Math.floor(innerHeight * budget.ratio)
    )
      renderer.setDrawingBufferSize(innerWidth, innerHeight, budget.ratio)
    fx.dust.density = game.reduced ? 0.18 : [0.53, 1, 1.15][quality]
    light.shadow.needsUpdate = true
    if (changed) {
      light.shadow.mapSize.setScalar([1024, 1536, 2048][quality])
      light.shadow.map?.dispose()
      light.shadow.map = null
    }
    const hud = getComputedStyle(header)
    rig.resize(innerWidth, innerHeight, Math.max(parseFloat(hud.left), parseFloat(hud.right)) || 0)
    game.reframe()
    redraw = true
  }
  const loader = new T.TextureLoader()
  const environment = realms(
    scene,
    world,
    skyU,
    () => {
      redraw = light.shadow.needsUpdate = true
    },
    {
      load: (n) => loader.loadAsync(file('scape' + n)),
      busy: (active) =>
        active
          ? by('scenery').setAttribute('aria-busy', 'true')
          : by('scenery').removeAttribute('aria-busy'),
      failure: notice,
    },
  )
  const animate = animation(court, world, game, environment)
  resize(hall.options.eco ? 0 : 1)
  const ui = wire(game, renderer, hall)
  const studio = makeStudio(renderer, scene, game, () => hall.syncGameplay())
  addEventListener('resize', () => resize())
  // Warm the first board without touching the saved game or fetching a celebration.
  game.reset([])
  rig.preset('home', new V(), 0)
  game.update(0)
  hall.progress(87, '点亮山灯')
  performance.mark('board-ready')
  await yieldFrame()
  await Promise.all([renderer.compileAsync(scene, rig.camera), wood])
  hall.progress(96, '请君入局')
  performance.mark('shaders-ready')
  const modal = hall.dialog
  let last = performance.now()
  document.addEventListener('visibilitychange', () => {
    last = performance.now()
    budget.reset()
    // Stop the same clock used for SDK events and ads. On return, recheck
    // pause/overlay state and any hint earned while the tab was hidden.
    hall.track()
  })
  let pause = false
  function frame(dt: number) {
    if (studio(dt)) return
    animate(dt, quality)
    ui()
    renderer.render(scene, rig.camera)
  }
  function draw(ms: number) {
    const elapsed = (ms - last) / 1000
    const dt = clamp(elapsed, 0, 0.115)
    last = ms
    // Resizing clears the WebGL canvas. Repaint once behind a settings dialog
    // or a paused replay without moving the characters or advancing the match.
    if (redraw && (pause || modal.open)) {
      if (!studio(0)) renderer.render(scene, rig.camera)
    }
    redraw = false
    if (!pause && !hall.adBusy && !document.hidden && !modal.open && !hall.atTitle) {
      if (budget.tick(elapsed) && renderer.getPixelRatio() !== budget.ratio)
        renderer.setPixelRatio(budget.ratio)
      frame(dt)
    } else budget.reset()
    requestAnimationFrame(draw)
  }
  hall.ready(game, resize, (index) => {
    hall.audio.music.visit(index + 1)
    void environment.select(index).then(() => {
      // A missing landscape falls back to the spring court. Ignore late
      // loads when the player has already left or chosen another realm.
      if (hall.active && environment.choice === index && environment.index !== index)
        hall.audio.music.visit(environment.index + 1)
    })
  })
  if (location.hash === '#gallery') document.getElementById('visit')!.click()
  frame(0)
  performance.mark('play-ready')
  requestAnimationFrame(draw)
  if (TEST_MODE)
    Object.assign(window, {
      rig,
      game,
      hall,
      environment,
      renderer,
      scene,
      spirits,
      fox,
      freeze: (value: boolean) => (pause = value),
      advance: (seconds: number) => {
        if (!document.getElementById('collection')!.hidden) {
          frame(seconds)
          return
        }
        for (let i = 0; i < Math.floor(seconds * 30); i++) game.update(1 / 30)
        frame(seconds - Math.floor(seconds * 30) / 30)
      },
    })
}

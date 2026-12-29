import { platform } from './platform'
import { makeStudio } from './studio'
import { FrameBudget } from './performance'
import { boardTexture } from './board'
import { roomTexture } from './room'
import { loadModels } from './models'
import { occlusion } from './occlusion'
import * as T from 'three'
import { sky, garden } from './garden'
import { CameraRig } from './view'
import { Match } from './game'
import { wire } from './interface'
import type { Hall } from './hall'
import { lighting, realms } from './realms'
import { clamp, mix, V } from './art'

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
  platform.attachRenderer?.(renderer, hall)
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
  renderer.toneMapping = T.NeutralToneMapping
  renderer.toneMappingExposure = 1.019
  renderer.shadowMap.enabled = true
  renderer.shadowMap.type = T.PCFSoftShadowMap
  const rig = new CameraRig()
  const scene = new T.Scene()
  const fog = (scene.fog = new T.Fog(0xb2dce3, 31, 78))
  const night = new T.Color(0x345274)
  const light = new T.DirectionalLight(0xffebce, 1.89)
  light.position.set(-10, 20, 9)
  light.castShadow = true
  Object.assign(light.shadow.camera, { left: -17, right: 17, bottom: -17, top: 17, near: 0.2, far: 54 })
  light.shadow.autoUpdate = false
  light.shadow.mapSize.setScalar(quality ? 1536 : 1024)
  light.shadow.bias = -0.00026
  light.shadow.normalBias = 0.027
  const hemi = new T.HemisphereLight(0xe4f4ff, 0xffc3a8, 1.43)
  const rim = new T.DirectionalLight(0xffddb1, 1.34)
  rim.position.set(3, 7, -14)
  scene.add(light, hemi, rim)
  const skyU = sky(scene)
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
  const game = new Match(scene, rig, hall.audio)
  performance.mark('actors-ready')
  const { team: spirits, fox, fx } = game
  const heroFade = occlusion(game.hero.root, new V(0, 3.18, 0.21), 2.84)
  const foxFade = occlusion(fox.root, new V(0.42, 3.36, 0.11), 2.73)
  const tint = [new T.Color('#ff9746'), new T.Color('#5cfbff')]
  let shadowTime = -1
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
  const environment = realms(scene, world, skyU, () => {
    redraw = light.shadow.needsUpdate = true
  })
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
  let pause = false,
    tension = 0
  function frame(dt: number) {
    if (studio(dt)) return
    game.update(dt)
    const t = game.t
    const warning =
      game.phase !== 'win' && fx.strongest && fx.strongest.open.length ? fx.strongest.ids.length : 0
    const danger = warning >= 4 ? 0.39 + 0.049 * Math.sin(t * 5.47) : warning === 3 ? 0.08 : 0
    if (!game.frozen) tension += (danger - tension) * (1 - Math.exp(-dt * 3.5))
    const charge = Math.max(fx.power, tension)
    const panorama = !game.playingMovie && rig.mode === 'island'
    world.draw(t, rig.camera, charge, t - game.fx.landing, warning, panorama, fx.clearance)
    environment.draw(t, rig.camera)
    const index = environment.index
    const colors = lighting[index]
    light.color.copy(colors.sun)
    hemi.color.copy(colors.sky)
    hemi.groundColor.copy(colors.ground)
    skyU.time.value = t
    skyU.magic.value = charge
    light.intensity = mix([1.89, 1.75, 1.77, 1.58, 1.18][index], 0.58, charge)
    hemi.intensity = mix(index === 4 ? 1.19 : 1.43, 0.76, charge)
    rim.intensity = mix(1.34, 2.17, charge)
    rim.color.copy(colors.rim).lerp(tint[game.winner === 1 ? 1 : 0], charge)
    fog.color.copy(colors.fog).lerp(night, charge)
    fog.near = rig.now.distance + 4 - fx.power * 0.9
    fog.far = rig.now.distance + mix(51, 12.35, fx.power)
    const portrait = (actor: T.Object3D) => {
      const { x, z } = actor.position
      return rig.now.distance < 17 && Math.hypot(rig.now.target.x - x, rig.now.target.z - z) < 2.8
    }
    heroFade(
      rig.camera.position,
      fx.clearance,
      panorama || (!game.playingMovie && (rig.mode === 'hero' || portrait(game.hero.root))),
    )
    foxFade(
      rig.camera.position,
      fx.clearance,
      panorama || (!game.playingMovie && (rig.mode === 'fox' || portrait(fox.root))),
    )
    // Contact stamps are animated every frame. The large sun map can be reused
    // between steps, with faster updates during landings and the winning shot.
    const moving = game.playingMovie || game.flying || t - fx.landing < 0.8
    const interval = moving ? 1 / 24 : [1 / 5, 1 / 9, 1 / 18][quality]
    if (t < shadowTime || t - shadowTime >= interval || !light.shadow.map) {
      light.shadow.needsUpdate = true
      shadowTime = t
    }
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

import { makeStudio } from './studio'
import { FrameBudget } from './performance'
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js'
import { loadModels } from './models'
import { occlusion } from './occlusion'
import * as T from 'three'
import { sky, garden } from './garden'
import { CameraRig } from './view'
import { Match } from './game'
import { wire } from './interface'
import { clamp, mix, V } from './art'

async function main() {
  const stage = document.querySelector('#stage')!
  const loading = document.querySelector<HTMLElement>('#loading')!
  const step = loading.querySelector('span')!
  await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)))
  const renderer = new T.WebGLRenderer({
    antialias: true,
    alpha: false,
    powerPreference: 'high-performance',
  })
  stage.appendChild(renderer.domElement)
  renderer.toneMapping = T.NeutralToneMapping
  renderer.toneMappingExposure = 1.019
  renderer.shadowMap.enabled = true
  renderer.shadowMap.type = T.PCFSoftShadowMap
  const rig = new CameraRig()
  const scene = new T.Scene()
  const fog = (scene.fog = new T.Fog(0xb2dce3, 31, 78))
  const day = new T.Color(0xa3d4df),
    night = new T.Color(0x345274)
  const light = new T.DirectionalLight(0xffebce, 1.89)
  light.position.set(-10, 20, 9)
  light.castShadow = true
  Object.assign(light.shadow.camera, { left: -17, right: 17, bottom: -17, top: 17, near: 0.2, far: 54 })
  light.shadow.autoUpdate = false
  light.shadow.mapSize.setScalar(1536)
  light.shadow.bias = -0.00026
  light.shadow.normalBias = 0.027
  const hemi = new T.HemisphereLight(0xe4f4ff, 0xffc3a8, 1.43)
  const rim = new T.DirectionalLight(0xffddb1, 1.34)
  rim.position.set(3, 7, -14)
  scene.add(light, hemi, rim)
  const skyU = sky(scene)
  step.textContent = '载入棋灵…'
  const assets = loadModels()
  const room = new RoomEnvironment()
  const reflection = new T.PMREMGenerator(renderer)
  scene.environment = reflection.fromScene(room, 0.04).texture
  scene.environmentIntensity = 0.56
  room.dispose()
  reflection.dispose()
  await assets
  step.textContent = '布置棋局…'
  const world = garden(scene)
  const game = new Match(scene, rig)
  const { team: spirits, fox, fx } = game
  const heroFade = occlusion(game.hero.root, new V(0, 3.18, 0.21), 2.84)
  const foxFade = occlusion(fox.root, new V(0.42, 3.36, 0.11), 2.73)
  const budget = new FrameBudget()
  const counter = document.querySelector<HTMLElement>('#fps')!
  const tint = [new T.Color('#ff9746'), new T.Color('#5cfbff')]
  let shadowTime = -1
  let quality = 1,
    redraw = false
  function resize(level = quality) {
    const changed = quality !== level
    quality = level
    budget.resize(quality, innerWidth, innerHeight, devicePixelRatio)
    renderer.setDrawingBufferSize(innerWidth, innerHeight, budget.ratio)
    renderer.domElement.style.width = renderer.domElement.style.height = '100%'
    fx.dust.density = game.reduced ? 0.18 : [0.53, 1, 1.15][quality]
    light.shadow.needsUpdate = true
    if (changed) {
      light.shadow.mapSize.setScalar([1024, 1536, 2048][quality])
      light.shadow.map?.dispose()
      light.shadow.map = null
    }
    rig.resize(innerWidth, innerHeight)
    game.reframe()
    redraw = true
  }
  const ui = wire(game, renderer, resize)
  const studio = makeStudio(renderer, scene, game)
  addEventListener('resize', () => resize())
  game.begin('intro')
  rig.preset('home', new V(), 0)
  // Compile hidden states as well as the initial view. In particular the first
  // stardust draw and skinned guardian should never block the first real move.
  game.update(0)
  step.textContent = '准备光影…'
  await renderer.compileAsync(scene, rig.camera)
  step.textContent = '棋局就绪'
  const modal = document.querySelector('dialog')!
  let last = performance.now()
  document.addEventListener('visibilitychange', () => {
    last = performance.now()
    budget.reset()
  })
  let pause = false,
    started = false,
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
    world(t, rig.camera, charge, t - game.fx.landing, warning, panorama, fx.clearance)
    skyU.time.value = t
    skyU.magic.value = charge
    light.intensity = mix(1.89, 0.58, charge)
    hemi.intensity = mix(1.43, 0.76, charge)
    rim.intensity = mix(1.34, 2.17, charge)
    rim.color.setHex(0xffddb1).lerp(tint[game.winner === 1 ? 1 : 0], charge)
    fog.color.copy(day).lerp(night, charge)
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
    if (!pause && !document.hidden && !modal.open) {
      if (budget.tick(elapsed)) {
        if (renderer.getPixelRatio() !== budget.ratio) renderer.setPixelRatio(budget.ratio)
        if (!counter.hidden) {
          const resolution = renderer.domElement.width + '×' + renderer.domElement.height
          counter.textContent =
            Math.round(budget.fps) + ' FPS' + (innerWidth >= 456 ? ' · ' + resolution : '')
          counter.title = '渲染尺寸 ' + resolution
        }
      }
      frame(dt)
      if (!started) {
        loading.style.opacity = '0'
        loading.style.pointerEvents = 'none'
        started = true
        window.setTimeout(() => (loading.hidden = true), 500)
      }
    } else budget.reset()
    requestAnimationFrame(draw)
  }
  requestAnimationFrame(draw)
  if (TEST_MODE)
    Object.assign(window, {
      rig,
      game,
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
main().catch((e) => {
  console.error(e)
  document.querySelector('#loading span')!.textContent =
    '无法启动。请使用支持 WebGL 2 的浏览器。' + e.message
})

import { occlusion } from './occlusion'
import * as T from 'three'
import { loadProps, sky, garden } from './garden'
import { CameraRig } from './view'
import { Match } from './game'
import { wire } from './interface'
import { clamp, mix, V } from './art'

async function main() {
  const stage = document.querySelector('#stage')!
  await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)))
  const renderer = new T.WebGLRenderer({
    antialias: true,
    alpha: false,
    powerPreference: 'high-performance',
  })
  stage.appendChild(renderer.domElement)
  renderer.shadowMap.enabled = true
  renderer.shadowMap.type = T.PCFSoftShadowMap
  const rig = new CameraRig()
  const scene = new T.Scene()
  const fog = (scene.fog = new T.Fog(0xb2dce3, 31, 78))
  const day = new T.Color(0xa3d4df),
    night = new T.Color(0x24385d)
  const light = new T.DirectionalLight(0xffebce, 1.89)
  light.position.set(-10, 20, 9)
  light.castShadow = true
  Object.assign(light.shadow.camera, { left: -17, right: 17, bottom: -17, top: 17, near: 0.2, far: 54 })
  light.shadow.mapSize.setScalar(2048)
  light.shadow.bias = -0.00026
  light.shadow.normalBias = 0.027
  const hemi = new T.HemisphereLight(0xe4f4ff, 0xffc3a8, 1.43)
  const rim = new T.DirectionalLight(0xffddb1, 1.34)
  rim.position.set(3, 7, -14)
  scene.add(light, hemi, rim)
  const skyU = sky(scene)
  const world = garden(scene, await loadProps())
  const game = new Match(scene, rig)
  const { team: spirits, fox, fx } = game
  const foxFade = occlusion(fox.root, new V(0.42, 3.36, 0.11), 2.73)
  let quality = 1
  function resize(level = quality) {
    const changed = quality !== level
    quality = level
    renderer.setPixelRatio(Math.min([1, 1.44, 2][quality], devicePixelRatio))
    renderer.setSize(innerWidth, innerHeight)
    if (changed) {
      light.shadow.mapSize.setScalar([1024, 2048, 3072][quality])
      light.shadow.map?.dispose()
      light.shadow.map = null
    }
    rig.resize(innerWidth, innerHeight)
    if (rig.mode !== 'free') rig.preset(rig.mode, game.focus, 0)
    rig.update(0)
  }
  const ui = wire(game, renderer, resize)
  addEventListener('resize', () => resize())
  game.begin('intro')
  rig.preset('home', new V(), 0)
  const loading = document.querySelector<HTMLElement>('#loading')!
  const modal = document.querySelector('dialog')!
  let last = performance.now(),
    t = 0
  let pause = false,
    started = false,
    tension = 0
  function frame(dt: number) {
    if (!game.frozen) t += dt
    game.update(dt)
    const warning =
      game.phase !== 'win' && fx.strongest && fx.strongest.open.length ? fx.strongest.ids.length : 0
    const danger = warning >= 4 ? 0.39 + 0.049 * Math.sin(t * 5.47) : warning === 3 ? 0.08 : 0
    if (!game.frozen) tension += (danger - tension) * (1 - Math.exp(-dt * 3.5))
    const charge = Math.max(fx.power, tension)
    world(t, rig.camera.position, charge)
    skyU.time.value = t
    skyU.magic.value = charge
    light.intensity = mix(1.89, 0.58, charge)
    hemi.intensity = mix(1.43, 0.76, charge)
    rim.intensity = mix(1.34, 2.17, charge)
    rim.color.setHex(0xffddb1).lerp(new T.Color(game.winner === 1 ? '#5cfbff' : '#ff9746'), charge)
    fog.color.copy(day).lerp(night, charge)
    fog.near = rig.now.distance + 4
    fog.far = rig.now.distance + 51
    foxFade(rig.mode === 'fox' ? new V(0, 18, 20) : rig.camera.position)
    ui()
    renderer.render(scene, rig.camera)
  }
  function draw(ms: number) {
    const dt = clamp((ms - last) / 1000, 0, 0.115)
    last = ms
    if (!pause && !document.hidden && !modal.open) {
      frame(dt)
      if (!started) {
        loading.style.opacity = '0'
        loading.style.pointerEvents = 'none'
        started = true
        window.setTimeout(() => (loading.hidden = true), 500)
      }
    }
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

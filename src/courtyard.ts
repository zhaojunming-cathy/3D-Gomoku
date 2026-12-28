import * as T from 'three'
import { sky, type garden } from './garden'
import { CameraRig } from './view'
import { occlusion } from './occlusion'
import type { Match } from './game'
import { lighting, type realms } from './realms'
import { mix, smooth, V } from './art'

// The same light rig, color transform and action clock drive both WebGL hosts.
export function courtyard(renderer: T.WebGLRenderer, quality: number) {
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

  return { scene, rig, fog, night, light, hemi, rim, skyU }
}

export function animation(
  court: ReturnType<typeof courtyard>,
  world: ReturnType<typeof garden>,
  game: Match,
  environment: ReturnType<typeof realms>,
) {
  const { rig, fog, night, light, hemi, rim, skyU } = court
  const { fox, fx } = game
  const heroFade = occlusion(game.hero.root, new V(0, 3.18, 0.21), 2.84)
  const foxFade = occlusion(fox.root, new V(0.42, 3.36, 0.11), 2.73)
  const tint = [new T.Color('#ff9746'), new T.Color('#5cfbff')]
  let shadowTime = -1
  let tension = 0
  return (dt: number, quality: number) => {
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
    // A steeper portrait shot looks down over the hair and shoulders. Only
    // the head can cover the near row, so tighten the fade volume gradually.
    const overhead = rig.frameBothPlayers ? smooth((rig.now.pitch - 0.83) / 0.17) : 0
    heroFade(
      rig.camera.position,
      fx.clearance,
      panorama || (!game.playingMovie && (rig.mode === 'hero' || portrait(game.hero.root))),
      mix(2.84, 1.92, overhead),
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
  }
}

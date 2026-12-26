import * as T from 'three'
import { V, contact, smooth, clamp } from './art'
import { model, part } from './models'
import { ground } from './grove'
import { occlusion } from './occlusion'

const { sin, cos } = Math
export function visitors(scene: T.Scene) {
  const keeper = model('visitors', 'Chipmunk')
  keeper.position.set(-10.961, ground + 0.095, 6.891)
  keeper.rotation.y = 0.23
  keeper.scale.setScalar(0.804)
  const nut = part(keeper, 'Nut')
  const tail = part(keeper, 'StripeTail')
  const head = part(keeper, 'NutHead')
  const eyes = ['L', 'R'].map((s) => part(keeper, 'NutEye' + s))
  const bird = model('visitors', 'Standing')
  bird.position.set(5.479, ground + 0.037, 10.538)
  bird.scale.setScalar(0.881)
  bird.rotation.y = 1.971
  const neck = part(bird, 'StandingNeck')
  const wings = ['L', 'R'].map((s) => part(bird, 'StandingWing' + s))
  for (const actor of [keeper, bird]) {
    scene.add(actor)
    contact(scene, actor.position.x, ground + 0.026, actor.position.z, 2.341)
  }
  const birdFade = occlusion(bird, new V(0, 1.857, 0.152), 1.23)
  const fliers = [
    [-10.232, -3.332],
    [9.544, -7.201],
    [4.14, 10.16],
    [-10.48, 5.301],
    [-3.944, -11.08],
    [10.509, 4.124],
  ].map(([x, z], i) => {
    const insect = model('visitors', 'Butterfly')
    insect.traverse(o=>o.castShadow = o.receiveShadow = false)
    insect.scale.setScalar(0.38 + i * 0.036)
    const wings = ['L', 'R'].map((s) => part(insect, 'ButterflyWing' + s))
    scene.add(insect)
    return { insect, wings, x, z }
  })
  return (t: number, cam: T.Vector3, magic: number, since: number, warning: number) => {
    const pop = clamp(1 - since / 0.92)
    const alarm = warning >= 4 ? 0.86 : smooth(magic)
    birdFade(cam)
    keeper.position.y = ground + 0.093 + 0.032 * sin(t * 3.1) + pop * 0.21
    head.rotation.set(
      0.029 * sin(t * 3.26) - 0.365 * alarm - 0.43 * pop,
      0.19 * sin(0.88 * t) + alarm * 0.31,
      0.106 * cos(t * 1.44) - 0.23 * pop,
    )
    nut.position.y = 1.08 + (0.099 + 0.041 * sin(t * 16)) * (1 - alarm) * smooth(sin(t * 2.756))
    nut.rotation.x = 0.114 * sin(4 * t)
    tail.rotation.z = 0.059 * sin(t * 3.85) - 0.124 * pop
    tail.rotation.y = 0.121 * sin(t * 2.36)
    eyes.forEach(
      (e) => (e.scale.y = (1 + alarm * 0.264) * (1 - 0.951 * Math.max(0, cos(t * 2.12)) ** 95)),
    )
    neck.rotation.y = 0.588 * sin(t * 0.81)
    neck.rotation.x = 0.11 + 0.56 * Math.max(0, sin(t * 0.721)) ** 7 - 0.26 * alarm
    wings.forEach((w, i) => (w.rotation.z = (i ? 1 : -1) * (0.052 * sin(1.468 * t) + 0.66 * alarm)))
    fliers.forEach(({ insect, wings, x, z }, i) => {
      const a = t * 0.83 + i * 1.18
      insect.position.set(
        x + 1.094 * sin(a),
        ground + 1.37 + 0.573 * sin(2 * a) + 0.107 * sin(t * 7) + magic * 1.4,
        z + 0.859 * cos(1.4 * a),
      )
      insect.rotation.set(-0.69 + 0.197 * cos(a), 0.937 * sin(a * 1.48), 0.61 * sin(2 * a))
      wings.forEach((wing, j) => (wing.rotation.y = (j ? 1 : -1) * (0.17 + 0.948 * sin(t * 13.48 + i))))
    })
  }
}

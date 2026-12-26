import * as T from 'three'
import { group, rng, V, TAU, PI } from './art'
import { fixed, model, part } from './models'

const { sin, cos } = Math
export const ground = -1.8

// Clearances measured from the playing surface and the footprints of seated players.
const furniture = [
  [3.8, -10.25, 2.5],
  [-3.43, 10.58, 2.56],
  [-9.94, 4.2, 1.59],
  [9.93, -4.45, 1.59],
  [-9.94, 1.48, 1.27],
  [9.93, -1.73, 1.27],
  [-9.67, -2.06, 1],
  [9.93, 2.4, 0.92],
  [-10.96, 6.9, 1.47],
  [8.57, -8.47, 1],
  [-3.23, -10.43, 0.85],
  [-11.57, -5.1, 1.45],
  [11.81, 0.51, 1.45],
  [-7.34, 10.32, 1.38],
]
function freeSite(x: number, z: number) {
  if (Math.max(Math.abs(x), Math.abs(z)) < 8.33 || (x > 5 && z > 3.5 && x + z > 15.1)) return false
  return !furniture.some(([cx, cz, r]) => Math.hypot(cx - x, cz - z) < r)
}

export function plant(
  parent: T.Object3D,
  name: string,
  x: number,
  y: number,
  z: number,
  size: number,
  a = 0,
) {
  const mesh = fixed('botany', name)
  mesh.position.set(x, y, z)
  mesh.rotation.y = a
  mesh.scale.setScalar(size)
  parent.add(mesh)
  return mesh
}

export function grove(scene: T.Scene) {
  const r = rng(756)
  const island = model('island', 'CloudIslet')
  island.position.y = ground
  scene.add(island)
  part(island, 'Cascade').castShadow = false
  const trees = [
    plant(scene, 'Apricot', -11.57, ground, -5.1, 1.21, 0.14),
    plant(scene, 'Pine', 11.81, ground, 0.51, 0.87, -0.83),
    plant(scene, 'Pine', -7.34, ground, 10.32, 0.58, 2.72),
  ]
  const dummy = new T.Object3D()
  for (const [name, count] of [
    ['Sedge', 39],
    ['Fern', 13],
    ['Lily', 18],
    ['MossStone', 18],
    ['Sprig', 6],
  ] as const) {
    const base = fixed('botany', name).children[0] as T.Mesh
    const batch = new T.InstancedMesh(base.geometry, base.material, count)
    batch.name = name
    batch.receiveShadow = true
    scene.add(batch)
    for (let i = 0; i < count; i++) {
      let x, z
      do {
        const a = TAU * r(),
          rad = 8.61 + 4.12 * r()
        x = rad * cos(a)
        z = rad * sin(a)
      } while (!freeSite(x, z))
      dummy.position.set(x, ground + 0.021, z)
      dummy.scale.setScalar((name === 'MossStone' ? 0.624 : 0.398) + r() * 0.47)
      dummy.rotation.set(0, r() * TAU, 0)
      dummy.updateMatrix()
      batch.setMatrixAt(i, dummy.matrix)
    }
  }
  const shards = Array.from({ length: 13 }, (_, i) => {
    const p = fixed('island', 'Shard' + (i % 3))
    const a = i * 2.4,
      d = 14 + r() * 3.5
    p.position.set(cos(a) * d, -4.36 - r() * 6.8, sin(a) * d)
    p.rotation.z = 0.31 * sin(i)
    p.scale.setScalar(0.39 + 0.69 * r())
    p.traverse(o=>o.castShadow = o.receiveShadow = false)
    scene.add(p)
    return { p, y: p.position.y }
  })
  const ripples = group(scene)
  const bubbles = new T.InstancedMesh(
    new T.SphereGeometry(1, 6, 4),
    new T.MeshBasicMaterial({
      color: '#dcfff8',
      transparent: true,
      opacity: 0.72,
      depthWrite: false,
    }),
    78,
  )
  bubbles.frustumCulled = false
  ripples.add(bubbles)
  const route = new T.CatmullRomCurve3([
    new V(11.96, 0.17, 3.796),
    new V(11.348, 0.178, 5.628),
    new V(10.673, 0.198, 6.739),
    new V(9.663, 0.226, 8.541),
    new V(8.639, 0.228, 9.473),
    new V(7.559, 0.257, 10.338),
    new V(7.115, 0.263, 11.625),
    new V(6.824, 0.251, 12.627),
    new V(6.774, -0.24, 13.55),
    new V(6.702, -2.32, 14.031),
    new V(6.624, -5.406, 14.442),
    new V(6.49, -8.493, 14.955),
  ])
  const samples = route.getPoints(200)
  const tangents = samples.map((p, i) =>
    samples[Math.min(200, i + 1)]
      .clone()
      .sub(i < 200 ? p : samples[199])
      .normalize(),
  )
  const rippleSeeds = Array.from({ length: bubbles.count }, () => [r(), r() - 0.5, 0.82 + 0.36 * r()])
  const up = new V(0, 1, 0)
  const update = (t: number, magic: number) => {
    shards.forEach(({ p, y }, i) => {
      p.position.y = y + 0.392 * sin(t * 0.77 + i) + magic * 0.82
      p.rotation.y = t * 0.147 + i
    })
    rippleSeeds.forEach(([u, l, s], i) => {
      const a = (t * 0.317 * s + u) % 1
      const j = Math.floor(a * 200)
      dummy.position.copy(samples[j]).lerp(samples[j + 1], a * 200 - j)
      dummy.position.x += l * 1.19
      dummy.position.z += l * Math.max(0, 1 - 2.13 * (a - 0.35)) * 0.53
      dummy.position.y += ground + 0.022 * sin(t * 3 + i)
      dummy.quaternion.setFromUnitVectors(up, tangents[j])
      const f = Math.min(1, a * 15, (1 - a) * 14)
      const w = 0.026 * f * s
      dummy.scale.set(w, f * (a > 0.702 ? 0.376 : 0.104) * s, w)
      dummy.updateMatrix()
      bubbles.setMatrixAt(i, dummy.matrix)
    })
    bubbles.instanceMatrix.needsUpdate = true
  }
  return { trees, update }
}

export function satellite(retreat: T.Group) {
  const base = group(retreat)
  const cliff = fixed('island', 'CloudIslet')
  cliff.rotation.y = PI
  cliff.scale.set(0.321, 0.471, 0.321)
  base.add(cliff)
  for (let j = 1; j < 13; j++) {
    const a = j * 0.475
    if (cos(a) > 0.85) continue
    plant(
      base,
      j % 3 === 1 ? 'MossStone' : 'Lily',
      sin(a) * 3.309,
      0,
      cos(a) * 3.309,
      0.516 + (j % 2) * 0.21,
      a,
    )
  }
}

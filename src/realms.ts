import * as T from 'three'
import { V, bake, clamp, group, haze, mesh, orb, rng, rod, texture } from './art'
import { occlusion } from './occlusion'
import { tintable } from './dyes'
import type { garden, sky } from './garden'
import { file } from './files'
import { by, notice } from './ui'

const palettes = [
  // Fog, sun, hemisphere, bounce, rim, sky, canopy, pine, meadow
  [0xa3d4df, 0xffebce, 0xe4f4ff, 0xffc3a8, 0xffddb1, 0x61b4ef, 0xe96369, 0x246f54, 0x66b050],
  [0x94d9bd, 0xe7ffe6, 0xd4f6ee, 0xaad7c9, 0xffefa3, 0x82c6d4, 0x66a744, 0x197150, 0x49966b],
  [0xee9369, 0xffcb8a, 0xffe3ee, 0xffac87, 0xff9342, 0x655378, 0xd33010, 0xb34411, 0x956938],
  [0xd7ecff, 0xf8f5ff, 0xdbe6ff, 0xb3cffa, 0xffdee8, 0x879cd0, 0xfcecff, 0xadcfed, 0xd9ebff],
  [0x7468b0, 0xc9c9ff, 0xa6b4fa, 0xc18dcb, 0xffc1a3, 0x140f42, 0x9954d5, 0x375984, 0x264963],
]
export const lighting = palettes.map(([fog, sun, sky, ground, rim]) => ({
  fog: new T.Color(fog),
  sun: new T.Color(sun),
  sky: new T.Color(sky),
  ground: new T.Color(ground),
  rim: new T.Color(rim),
}))

// Reuse the existing island and recolour only foliage, grass and snow.
function foliage(scene: T.Scene, trees: T.Object3D[]) {
  const paint: ((index: number) => void)[] = []
  const surfaces: [T.Mesh, number][] = []
  trees.forEach((tree, i) =>
    tree.traverse((m) => {
      if (m instanceof T.Mesh && m.material.name === 'Leaf') surfaces.push([m, i === 0 ? 6 : 7])
    }),
  )
  for (const name of ['Meadow', 'Lichen', 'Sedge', 'Fern', 'Sprig', 'MossStone']) {
    const obj = scene.getObjectByName(name)
    if (obj instanceof T.Mesh) surfaces.push([obj, 8])
  }
  for (const [m, key] of surfaces) {
    const pos = m.geometry.getAttribute('position')
    const normal = m.geometry.getAttribute('normal')
    const tint = tintable(m)
    paint.push((n) => {
      if (!n) {
        tint()
        return
      }
      const base = new T.Color(palettes[n][key])
      const dark = new T.Color(n === 3 ? 0x6587aa : 0x22393b)
      const light = new T.Color(n === 2 ? 0xffd037 : n === 1 ? 0xcde976 : n === 4 ? 0xe795ff : 0xffffff)
      tint((c, i) => {
        const y = pos.getY(i)
        if (key !== 8 && y < 1) return
        const lum = c.r * 0.27 + c.g * 0.63 + c.b * 0.1
        const fraction = clamp((lum - 0.015) / (key === 6 ? 0.64 : key === 7 ? 0.31 : 0.55))
        const snow = n === 3 ? clamp(normal.getY(i) + 0.36) : 0
        if (n === 3 && key === 7 && snow < 0.23) return
        const variation =
          0.5 + 0.25 * Math.sin(pos.getX(i) * 2.13 + y * 1.46) + 0.25 * Math.sin(pos.getZ(i) * 2.71 + y)
        const fade = key === 8 ? (n === 2 ? 0.68 : n === 1 ? 0.58 : n === 4 ? 0.87 : 0.97) : 0.98
        if (n === 3)
          c.lerp(base, 0.7)
            .lerp(dark, 0.48 * (1 - snow))
            .lerp(light, 0.7 * snow)
        else {
          c.lerp(base, fade).multiplyScalar(0.25 + fraction * 0.86 + variation * 0.27)
          const highlight = Math.pow(fraction, 2.2) * (0.14 + variation * 0.68)
          c.lerp(light, highlight * (key === 8 ? 0.37 : 1)).lerp(dark, 0.21 * (1 - fraction))
        }
      })
    })
  }
  // A dusting of snow catches on the upper faces of the glazed roof tiles.
  const roof = scene.getObjectByName('Songfeng')
  for (const child of roof?.children ?? []) {
    if (!(child instanceof T.Mesh) || child.material.name !== 'Glaze') continue
    const normals = child.geometry.getAttribute('normal')
    const snow = tintable(child)
    const frost = new T.Color(0xddeaff)
    paint.push((n) =>
      snow(n === 3 ? (color, i) => color.lerp(frost, clamp(normals.getY(i) * 1.33 - 0.2)) : undefined),
    )
  }
  return (n: number) => paint.forEach((f) => f(n))
}

function bamboo(parent: T.Group) {
  const r = rng(496)
  const greens = ['#517f2c', '#8db639', '#226542', '#4c9a51', '#6fa33d']
  // Each leaf folds down the middle, with a wide base and a curved tip.
  const shape = new T.BufferGeometry()
  shape.setAttribute(
    'position',
    new T.Float32BufferAttribute(
      [
        0, 0, 0, 0.31, 0.056, -0.118, 0.35, 0.125, 0, 0.31, 0.056, 0.118, 0.69, 0.045, -0.072, 0.71,
        0.083, 0, 0.69, 0.045, 0.072, 1, -0.142, 0,
      ],
      3,
    ),
  )
  shape.setIndex([0, 1, 2, 0, 2, 3, 1, 4, 2, 2, 4, 5, 2, 5, 3, 5, 6, 3, 4, 7, 5, 5, 7, 6])
  shape.computeVertexNormals()
  const checks = [-1, 1].map((sign) => {
    const planted = group(parent, sign * 10.5, -1.77, -6.9)
    for (let k = 0; k < 6; k++) {
      const x = 1.72 * (r() - 0.5),
        z = (r() - 0.5) * 1.93
      const h = 4.05 + 3.95 * r(),
        lean = (r() - 0.5) * 2.2
      const p = (t: number) => new V(x + lean * t * t, h * t, z - 0.38 * t)
      for (let j = 0; j < 8; j++) {
        const thickness = 0.111 - 0.0095 * j
        rod(
          planted,
          j % 2 ? '#327350' : '#457c3a',
          p(j / 8),
          p((j + 1) / 8),
          thickness,
          thickness - 0.01,
          7,
        )
        rod(planted, '#acc45f', p(j / 8), p((j + 0.065) / 8), thickness + 0.012, thickness + 0.014, 7)
      }
      for (let j = 4; j <= 8; j++) {
        const angle = k * 1.59 + j * 2.41
        const top = p(j / 8).add(
          new V(Math.cos(angle) * 1.02, 0.52 + r() * 0.41, Math.sin(angle) * 0.93),
        )
        rod(planted, '#497535', p(j / 8), top, 0.04, 0.016, 6)
        for (let i = -3; i <= 3; i++) {
          const pos = top.clone().lerp(p(j / 8), i === 0 ? 0 : r() * 0.33)
          const leaf = mesh(planted, shape, greens[Math.floor(r() * greens.length)], ...pos.toArray())
          leaf.scale.setScalar(0.62 + r() * 0.74)
          leaf.rotation.order = 'YXZ'
          leaf.rotation.set((r() - 0.5) * 1.5, -angle + i * 0.39, 0.26 - r() * 0.78)
        }
      }
    }
    bake(planted)
    const merged = planted.children[0] as T.Mesh<T.BufferGeometry, T.MeshPhongMaterial>
    merged.material.side = T.DoubleSide
    return occlusion(planted, new V(0, 4.8, 0), 2.4)
  })
  // Fine rain is kept beyond the island so that it cannot hide a stone.
  const count = 226
  const positions = new T.BufferAttribute(new Float32Array(count * 6), 3).setUsage(T.DynamicDrawUsage)
  const lines = new T.BufferGeometry()
  lines.setAttribute('position', positions)
  const drops = new T.LineSegments(
    lines,
    new T.LineBasicMaterial({ color: 0xe2fff9, transparent: true, opacity: 0.34, depthWrite: false }),
  )
  drops.frustumCulled = false
  parent.add(drops)
  const seeds = Array.from({ length: count }, (_, i) => {
    const rad = 14.1 + r() * 13
    return [rad * Math.cos(i * 2.39), rad * Math.sin(i * 2.39), r() * 28, 5 + r() * 3]
  })
  return (time: number, camera: T.Camera) => {
    for (const fade of checks) fade(camera.position)
    seeds.forEach(([x, z, d, v], i) => {
      const t = (d + time * v) % 28
      positions.setXYZ(2 * i, x + t * 0.06, 12 - t, z)
      positions.setXYZ(2 * i + 1, x + t * 0.06 + 0.036, 11.43 - t, z)
    })
    positions.needsUpdate = true
  }
}
function lanterns(parent: T.Group) {
  const r = rng(240)
  const paper = texture(32, 64, (c) => {
    const wash = c.createLinearGradient(0, 0, 0, 64)
    wash.addColorStop(0, '#f46a2f')
    wash.addColorStop(0.44, '#ffac43')
    wash.addColorStop(0.76, '#fff7bf')
    wash.addColorStop(1, '#ff9d29')
    c.fillStyle = wash
    c.fillRect(0, 0, 32, 64)
    c.fillStyle = '#bd3d162f'
    for (let x = 0; x < 32; x += 4) c.fillRect(x, 0, 0.91, 64)
  })
  const body = new T.MeshBasicMaterial({ map: paper, toneMapped: false, fog: false })
  const base = new T.MeshBasicMaterial({ color: '#9e3d1d', fog: false })
  const positions: T.Vector3[] = []
  const paperLamps = group(parent)
  for (let i = 0; i < 34; i++) {
    const a = i * 2.4,
      dist = 20 + r() * 17
    const y = r() * 17 - 9
    const lamp = group(paperLamps, dist * Math.cos(a), y, dist * Math.sin(a))
    positions.push(lamp.position.clone())
    const size = r() * 0.64 + 0.53
    lamp.scale.setScalar(size)
    mesh(lamp, new T.CylinderGeometry(0.38, 0.26, 0.86, 7), body)
    mesh(lamp, new T.CylinderGeometry(0.29, 0.28, 0.092, 7), base, 0, -0.46)
  }
  bake(paperLamps, false)
  const halos = new T.InstancedMesh(
    new T.PlaneGeometry(2.82, 2.82),
    new T.MeshBasicMaterial({
      map: haze,
      color: 0xffb34e,
      blending: T.AdditiveBlending,
      opacity: 0.68,
      depthWrite: false,
      transparent: true,
    }),
    positions.length,
  )
  halos.frustumCulled = false
  parent.add(halos)
  const tmp = new T.Object3D()
  return (t: number, cam: T.Camera) => {
    parent.position.y = Math.sin(t * 0.43) * 1.25
    tmp.quaternion.copy(cam.quaternion)
    positions.forEach((pos, i) => {
      tmp.position.copy(pos)
      tmp.scale.setScalar(1 + Math.sin(i + t * 1.62) * 0.16)
      tmp.updateMatrix()
      halos.setMatrixAt(i, tmp.matrix)
    })
    halos.instanceMatrix.needsUpdate = true
  }
}
function lights(parent: T.Group, tree: T.Object3D) {
  // Cascading flower clusters sit at the actual canopy tips of the apricot.
  const flowers = group(parent)
  flowers.position.copy(tree.position)
  flowers.rotation.copy(tree.rotation)
  flowers.scale.copy(tree.scale)
  const flowersRandom = rng(316)
  const branches = [
    [-2.47, 3.08, 0.41],
    [-3.21, 3.96, -0.17],
    [-1.44, 4.27, 0.37],
    [-0.86, 5.14, -0.54],
    [1.29, 4.08, 1.09],
    [2.51, 3.16, 0.21],
    [3.45, 3.75, -0.71],
    [2.22, 4.84, -0.59],
    [0.42, 5.61, 0.02],
  ]
  for (const [x, y, z] of branches) {
    for (let strand = 0; strand < 5; strand++) {
      const u = x + (flowersRandom() - 0.5) * 1.75,
        v = z + 0.55 * flowersRandom()
      const length = 0.6 + flowersRandom() * 1.05
      for (let j = 0; j < 10; j++) {
        const sc = (1 - j / 15) * 0.124,
          a = j * 2.26 + strand
        const shade = ['#7721b0', '#a850f0', '#bd72fe', '#d48aff', '#ffb1ff'][Math.floor(j / 2)]
        orb(
          flowers,
          shade,
          u + sc * Math.cos(a),
          y + 0.035 - length * j * 0.102,
          v + sc * Math.sin(a),
          sc,
          sc * 1.88,
          sc,
          3,
        )
      }
    }
  }
  bake(flowers)
  const stars = new T.InstancedMesh(
    new T.PlaneGeometry(1, 1),
    new T.MeshBasicMaterial({
      map: haze,
      color: '#ffdb75',
      blending: T.AdditiveBlending,
      transparent: true,
      depthWrite: false,
    }),
    104,
  )
  stars.frustumCulled = false
  parent.add(stars)
  const tmp = new T.Object3D()
  const r = rng(123)
  const pos = Array.from({ length: stars.count }, (_, i) => {
    const d = 11.5 + r() * 9
    return new V(d * Math.cos(i * 2.3), r() * 8 - 3, d * Math.sin(i * 2.3))
  })
  return (t: number, cam: T.Camera) => {
    tmp.quaternion.copy(cam.quaternion)
    flowers.visible = tree.visible && tree.userData.opacity > 0.72
    pos.forEach((p, i) => {
      tmp.position.copy(p)
      tmp.position.y += 0.36 * Math.cos(t + i)
      tmp.position.x += 0.38 * Math.sin(t * 0.77 + i * 2)
      tmp.scale.setScalar(
        (0.13 + 0.19 * (1 + Math.sin(t * 2.45 + i))) * clamp(tmp.position.distanceTo(cam.position) / 9),
      )
      tmp.updateMatrix()
      stars.setMatrixAt(i, tmp.matrix)
    })
    stars.instanceMatrix.needsUpdate = true
  }
}

export function realms(
  scene: T.Scene,
  world: ReturnType<typeof garden>,
  skyU: ReturnType<typeof sky>,
  redraw: () => void,
) {
  let chosen = 0,
    painted = 0
  let recolor: ReturnType<typeof foliage> | undefined
  const motion = new Map<number, (time: number, camera: T.Camera) => void>()
  const regions = new Map<number, T.Group>()
  const cache = new Map<number, T.Texture>()
  const loader = new T.TextureLoader()
  let token = 0
  function apply(n: number, texture?: T.Texture) {
    if (n === painted) return
    painted = n
    skyU.landscape.value = texture ?? null
    skyU.blend.value = texture ? 1 : 0
    skyU.zenith.value.setHex(palettes[n][5])
    skyU.nadir.value.setHex(palettes[n][0])
    if (!recolor) recolor = foliage(scene, world.trees)
    recolor(n)
    world.change(n)
    if (n && !regions.has(n)) {
      const props = group(scene)
      props.name = 'Season' + n
      regions.set(n, props)
      if (n === 1) motion.set(n, bamboo(props))
      if (n === 2) motion.set(n, lanterns(props))
      if (n === 4) motion.set(n, lights(props, world.trees[0]))
    }
    regions.forEach((g, id) => (g.visible = id === n))
    redraw()
  }
  async function select(n: number) {
    const serial = ++token
    const icon = by('scenery')
    chosen = n
    if (!n || cache.has(n)) {
      icon.removeAttribute('aria-busy')
      apply(n, cache.get(n))
      return
    }
    icon.setAttribute('aria-busy', 'true')
    try {
      const texture = await loader.loadAsync(file('scape' + n))
      if (token !== serial) {
        texture.dispose()
        return
      }
      texture.colorSpace = T.SRGBColorSpace
      // Bound resident panoramas even after touring the entire map.
      cache.set(n, texture)
      if (cache.size > 2) {
        const oldest = cache.keys().next().value!
        cache.get(oldest)!.dispose()
        cache.delete(oldest)
      }
      apply(n, texture)
    } catch {
      if (token !== serial) return
      apply(0)
      notice('山景暂未载入，先在春日云庭对弈。')
    } finally {
      if (serial === token) icon.removeAttribute('aria-busy')
    }
  }
  return {
    get index() {
      return painted
    },
    get choice() {
      return chosen
    },
    select,
    draw(t: number, cam: T.PerspectiveCamera) {
      const scale = Math.min(0.55, 1.29 / cam.aspect)
      const half = scale * cam.aspect * Math.tan((cam.fov * Math.PI) / 360)
      const frame = skyU.framing.value
      switch (painted) {
        case 1:
          frame.set(0.46, 0.51, scale, half)
          break
        case 2:
          frame.set(0.38 + half * 0.15, 0.321, scale, half)
          break
        case 3:
          frame.set(0.57, 0.52, scale, half)
          break
        case 4:
          frame.set(0.91 - half * clamp(0.22 + 1.5 * half, 0.36, 0.72), 0.611, scale, half)
          break
      }
      motion.get(painted)?.(t, cam)
    },
  }
}

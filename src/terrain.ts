import { fixed, model, part } from './models'
import * as T from 'three'
import { V, TAU, group, mesh, orb, rod, bake, lit, rng, curve, clamp } from './art'
const { cos, sin } = Math

// Rock strata and irregular summits break up the silhouette from every azimuth.
function karst(parent: T.Object3D, rad: number, seed: number, trees: boolean) {
  const r = rng(seed),
    steps = 8
  const rows = [
    [-42, 1.34],
    [-24, 1.15],
    [-13, 1.06],
    [-8, 0.98],
    [-4, 0.92],
    [-1, 0.8],
    [-0.4, 0.74],
    [0.05, 0.62],
    [0.28, 0.47],
    [0.35, 0.01],
  ]
  const vertices: number[] = [],
    colors: number[] = [],
    indices: number[] = []
  const ridge = Array.from({ length: steps }, () => 0.68 + r() * 0.58)
  const lean = (r() - 0.5) * 0.266
  const dark = new T.Color('#25485a'),
    light = new T.Color('#598682'),
    moss = new T.Color('#579964')
  const leaf = new T.Color('#8ab952')
  for (let j = 0; j < rows.length; j++) {
    const [y, amp] = rows[j]
    for (let k = 0; k < steps; k++) {
      const a = (k * TAU) / steps + sin(j * 1.3 + k) * 0.032
      const w = (ridge[k] + r() * 0.095) * rad * amp
      vertices.push(cos(a) * w + lean * y, y + (r() - 0.5) * (j < 5 ? 2 : 0.51), sin(a) * w)
      const palette =
        j < 6
          ? dark.clone().lerp(light, clamp(0.1 + j * 0.108 + r() * 0.49 + sin(k * 2) * 0.16))
          : moss.clone().lerp(leaf, r() * 0.59)
      if (j === 5 && r() > 0.67) palette.lerp(moss, 0.76)
      colors.push(...palette.toArray())
      if (j === 0) continue
      const i = j * steps + k,
        n = j * steps + ((k + 1) % steps)
      indices.push(i - steps, i, n, n, n - steps, i - steps)
    }
  }
  const geometry = new T.BufferGeometry()
  geometry.setAttribute('position', new T.Float32BufferAttribute(vertices, 3))
  geometry.setAttribute('color', new T.Float32BufferAttribute(colors, 3))
  geometry.setIndex(indices)
  geometry.computeVertexNormals()
  mesh(parent, geometry, new T.MeshLambertMaterial({ vertexColors: true, flatShading: true }))
  if (trees) {
    for (let k = 0; k < 5; k++) {
      const a = k * 2.4,
        d = (0.18 + 0.35 * r()) * rad,
        h = 0.16 * rad + r() * 1.2
      const x = d * cos(a),
        z = d * sin(a)
      rod(parent, '#564441', new V(x, 0, z), new V(x + h * 0.15, h, z), 0.071, 0.022, 5)
      for (let j = 0; j < 3; j++) {
        const s = (0.53 - j * 0.12) * h
        orb(
          parent,
          ['#155b56', '#217262', '#499b69'][j],
          x + h * 0.11 + sin(j * 3.4) * h * 0.23,
          h * (0.57 + 0.23 * j),
          z + cos(j * 3.4) * h * 0.19,
          s,
          s * 0.57,
          s * 0.89,
          3,
        )
      }
    }
  }
}
export function ridges(scene: T.Object3D) {
  const r = rng(529),
    horizons = group(scene),
    allWater = group(scene)
  const water: { x: number; z: number; y: number; w: number }[] = []
  const waterMat = new T.MeshPhongMaterial({
    color: '#a3ffff',
    emissive: '#33688e',
    transparent: true,
    opacity: 0.73,
    depthWrite: false,
  })
  const cluster = group(scene)
  for (let j = 0; j < 32; j++) {
    const a = j * 2.4,
      d = 27 + r() * 47,
      rad = r() * 4 + 2,
      h = r() * 11 - 7 + (d - 40) * 0.29
    const x = d * cos(a),
      z = d * sin(a)
    const mountain = group(horizons, x, h, z)
    for (let k = 0; k < 4; k++) {
      const v = (k * TAU) / 4 + a
      const b = group(
        mountain,
        k === 0 ? 0 : cos(v) * rad * 0.83,
        k === 0 ? 0 : -r() * 11 - 1.4,
        k === 0 ? 0 : sin(v) * rad * 0.83,
      )
      karst(b, rad * (k === 0 ? 1 : r() * 0.37 + 0.29), 1447 + j * 51 + k * 2, k === 0 || r() > 0.83)
    }
    if (j === 12 || j === 24) {
      const pav = fixed('garden', 'HorizonPavilion')
      pav.scale.setScalar(rad * 0.154)
      pav.position.set(x, h + 0.21, z)
      cluster.add(pav)
      pav.traverse((o) => {
        o.castShadow = false
      })
    }
    if (j % 2 === 0) {
      const radius = rad * 1.03
      const pos = new V(x - cos(a) * radius, h - 0.9, z - sin(a) * radius)
      const u = new V(-sin(a), 0, cos(a))
      for (let k = -1; k <= 1; k++) {
        const p = pos.clone().addScaledVector(u, k * 0.22)
        const arc = new V(-cos(a), 0, -sin(a))
        const start = new V(x, h - 0.21, z)
        curve(
          allWater,
          waterMat,
          [
            start,
            start
              .clone()
              .lerp(p, 0.7)
              .setY(h - 0.23),
            p,
            p
              .clone()
              .addScaledVector(arc, 0.96)
              .setY(h - 3),
            p
              .clone()
              .addScaledVector(arc, 1.3)
              .setY(h - 11),
            p
              .clone()
              .addScaledVector(arc, 1.65)
              .setY(h - 26),
          ],
          0.105 + r() * 0.13,
          16,
        )
        water.push({ x: p.x, z: p.z, y: h, w: a })
      }
    }
  }
  // Keep per-vertex rock colours, and batch the scattered foliage separately.
  const rocks: T.BufferGeometry[] = []
  horizons.updateMatrixWorld(true)
  const chunks: T.Mesh[] = []
  horizons.traverse((m) => {
    if (m instanceof T.Mesh && m.geometry.attributes.color) chunks.push(m)
  })
  for (const m of chunks) {
    const g = m.geometry.toNonIndexed()
    g.applyMatrix4(m.matrixWorld)
    g.computeVertexNormals()
    rocks.push(g)
    m.removeFromParent()
  }
  const geo = new T.BufferGeometry()
  for (const key of ['position', 'normal', 'color']) {
    const buffer = new Float32Array(rocks.reduce((n, g) => n + g.attributes[key].array.length, 0))
    let offset = 0
    for (const g of rocks) {
      buffer.set(g.attributes[key].array, offset)
      offset += g.attributes[key].array.length
    }
    geo.setAttribute(key, new T.BufferAttribute(buffer, 3))
  }
  mesh(scene, geo, new T.MeshLambertMaterial({ vertexColors: true }))
  bake(horizons)
  bake(allWater, false)
  const drops = new T.InstancedMesh(new T.OctahedronGeometry(1), lit('#cfffff'), water.length * 3)
  drops.frustumCulled = false
  scene.add(drops)
  const tmp = new T.Object3D()
  // Three pairs of distant soaring birds follow gentle ellipses above the clouds.
  const birds = Array.from({ length: 6 }, () => {
    const bird = model('visitors', 'Flight')
    scene.add(bird)
    bird.traverse((o) => (o.castShadow = false))
    const wings = ['L', 'R'].map((s) => part(bird, 'FlightWing' + s))
    return { bird, wings }
  })
  return (t: number, cam: T.Vector3, magic: number) => {
    water.forEach(({ x, y, z, w }, i) => {
      for (let j = 0; j < 3; j++) {
        const f = (i * 0.557 + t * 0.26 + j * 0.33) % 1
        const out = 0.24 + f * 1.67
        tmp.position.set(x - out * cos(w), y - f * f * 18, z - out * sin(w))
        tmp.scale.set(0.045, 0.74, 0.045)
        tmp.updateMatrix()
        drops.setMatrixAt(i * 3 + j, tmp.matrix)
      }
    })
    drops.instanceMatrix.needsUpdate = true
    birds.forEach(({ bird, wings }, j) => {
      const a = t * 0.052 + j * 0.075 + Math.floor(j / 2) * 2.04
      const d = 23 + sin(j * 17) * 2.38
      bird.position.set(d * sin(a), 1.8 + 2.2 * cos(t * 0.45 + j), -d * cos(a))
      // A near flock should not cross the summons on a tall display.
      const distance = bird.position.distanceTo(cam)
      const size =
        clamp((distance - 1.3) / 4) * (1 - magic * clamp((cam.length() * 0.87 - distance) / 8))
      bird.visible = size > 0.001
      bird.scale.setScalar((0.559 + j * 0.04) * size)
      bird.rotation.y = Math.PI * 0.5 - a
      wings.forEach((w, k) => (w.rotation.z = (k ? 1 : -1) * sin(t * 2.68 + j) * 0.42))
    })
  }
}

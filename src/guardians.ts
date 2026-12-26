import * as T from 'three'
import { V, PI, TAU, group, bake, lit, orb, glow, plume, curve, gold, hoop, smooth } from './art'
const { sin, cos } = Math
const aqua = lit('#78fff1'),
  sun = lit('#ffdd76'),
  milk = lit('#fffacd')
const sea = new T.MeshPhongMaterial({ color: '#124764', emissive: '#0d314c', shininess: 65 })
const scales = new T.MeshPhongMaterial({ color: '#118894', emissive: '#065550' })
const fire = new T.MeshPhongMaterial({ color: '#f64e16', emissive: '#bf3105' })
export class Dragon {
  root: T.Group
  head: T.Group
  parts: T.Group[] = []
  pearl: T.Group
  spine: T.Mesh
  constructor(o: T.Object3D) {
    this.root = group(o)
    const geometry = new T.BufferGeometry()
    const vertices = new Float32Array(73 * 12 * 3),
      indices: number[] = []
    for (let i = 1; i <= 72; i++)
      for (let j = 0; j < 12; j++) {
        const a = i * 12 + j,
          b = i * 12 + ((j + 1) % 12)
        indices.push(a - 12, a, b - 12, b - 12, a, b)
      }
    geometry.setIndex(indices)
    geometry.setAttribute('position', new T.BufferAttribute(vertices, 3))
    const bodyMat = sea.clone()
    bodyMat.side = T.DoubleSide
    this.spine = new T.Mesh(geometry, bodyMat)
    this.spine.frustumCulled = false
    this.root.add(this.spine)
    this.head = group(this.root)
    const head = this.head
    const skull = group(head)
    orb(skull, sea, 0, 0, 0, 0.88, 0.8, 1.03)
    orb(skull, '#ffc35c', 0, -0.474, 0.71, 0.692, 0.3, 1.05)
    orb(skull, '#482337', 0, -0.361, 0.84, 0.647, 0.17, 1.04)
    orb(skull, scales, 0, -0.065, 0.94, 0.72, 0.39, 0.93)
    orb(skull, sea, 0, 0.04, 1.58, 0.685, 0.39, 0.45)
    orb(skull, milk, 0, 0.45, 0.83, 0.121, 0.271, 0.124)
    for (let i = 0; i < 7; i++) {
      const a = (i - 3) * 0.514
      plume(
        skull,
        i % 2 === 0 ? scales : sea,
        [
          new V(),
          new V(sin(a) * 0.86, cos(a) * 0.75, -0.37),
          new V(sin(a) * 1.38, cos(a) * 1.22, -1.22),
          new V(sin(a) * 1.56, cos(a) * 1.12, -1.95),
        ],
        [0.22, 0.417, 0.28, 0.003],
        0.96,
      )
    }
    for (const s of [-1, 1]) {
      const point = (x: number, y: number, z: number) => new V(s * x, y, z)
      const antler = [
        point(0.48, 0.42, -0.29),
        point(0.78, 1, -0.83),
        point(0.85, 1.36, -1.48),
        point(1.21, 1.59, -2.25),
      ]
      plume(skull, gold, antler, [0.21, 0.169, 0.12, 0.003])
      plume(
        skull,
        sun,
        [antler[1], point(1.19, 1.29, -0.96), point(1.32, 1.57, -1.32)],
        [0.125, 0.09, 0.001],
      )
      plume(
        skull,
        sun,
        [antler[2], point(0.69, 1.89, -1.67), point(0.74, 2.01, -2.04)],
        [0.098, 0.063, 0.002],
      )
      orb(skull, sea, s * 0.56, 0.213, 0.635, 0.329, 0.281, 0.258)
      orb(skull, aqua, s * 0.57, 0.233, 0.796, 0.261, 0.168, 0.146).rotation.z = s * 0.39
      orb(skull, '#102739', s * 0.523, 0.244, 0.92, 0.049, 0.131, 0.034)
      plume(
        skull,
        gold,
        [point(0.31, 0.41, 0.92), point(0.71, 0.579, 0.66), point(1.24, 0.73, -0.22)],
        [0.097, 0.16, 0.006],
      )
      orb(skull, aqua, s * 0.33, 0.17, 1.94, 0.138, 0.052, 0.057).rotation.z = s * 0.42
      plume(
        skull,
        milk,
        [point(0.51, -0.193, 1.41), point(0.53, -0.43, 1.45), point(0.59, -0.61, 1.35)],
        [0.122, 0.083, 0.002],
      )
      curve(
        skull,
        sun,
        [
          point(0.56, 0.07, 1.65),
          point(1.34, 0.019, 1.97),
          point(1.97, 0.41, 1.29),
          point(2.27, 0.34, 0.33),
          point(2.63, 0.716, -0.36),
        ],
        0.036,
        28,
      )
      plume(
        skull,
        aqua,
        [point(0.25, -0.48, 0.39), point(0.58, -0.78, 0.15), point(0.79, -0.99, -0.769)],
        [0.037, 0.258, 0.005],
      )
      glow(head, '#2fffe1', 1.25, s * 0.57, 0.226, 0.989, 0.84)
    }
    bake(skull, false)
    this.pearl = group(head, 0, 0.14, 3.35)
    orb(this.pearl, milk, 0, 0, 0, 0.28)
    glow(this.pearl, '#ffb62e', 2.78, 0, 0, 0, 0.98)
    hoop(this.pearl, sun, 0, 0, 0, 0.478, 0.018).rotation.x = 1
    const segment = group(this.root)
    orb(segment, sea, 0, 0, 0, 0.701, 0.695, 0.89, 0)
    orb(segment, scales, 0, 0.08, 0.05, 0.717, 0.676, 0.766, 0)
    orb(segment, gold, 0, -0.418, 0, 0.559, 0.32, 0.75, 0)
    plume(
      segment,
      aqua,
      [new V(0, 0.58, 0), new V(0, 0.867, -0.18), new V(0, 1.03, -0.5)],
      [0.19, 0.136, 0.009],
      0.76,
      6,
    )
    for (const s of [-1, 1])
      curve(
        segment,
        sun,
        [new V(s * 0.65, -0.229, -0.31), new V(s * 0.721, 0.02, -0.018), new V(s * 0.62, 0.409, -0.13)],
        0.029,
        4,
      )
    bake(segment, false)
    this.parts.push(segment)
    for (let j = 1; j < 45; j++) {
      const g = segment.clone()
      this.parts.push(g)
      this.root.add(g)
      if ([5, 19].includes(j))
        for (const s of [-1, 1]) {
          plume(
            g,
            scales,
            [
              new V(0.46 * s, -0.2, 0),
              new V(1.06 * s, -0.44, -0.25),
              new V(1.24 * s, -0.813, 0.26),
              new V(1.47 * s, -1, 0.56),
            ],
            [0.259, 0.194, 0.146, 0.15],
          )
          for (let k = -1; k <= 1; k++)
            plume(
              g,
              sun,
              [
                new V(1.44 * s, -1, 0.5),
                new V((1.49 + k * 0.2) * s, -1.06, 0.78),
                new V((1.49 + k * 0.26) * s, -1.19, 0.93),
              ],
              [0.072, 0.067, 0.004],
            )
        }
    }
  }
  update(t: number) {
    const u = t - 1.08
    this.root.visible = u >= 0 && u < 4.85
    if (!this.root.visible) return
    // Sample the same path at staggered times so the tail follows every turn.
    const path = (v: number) => {
      const a = v * 2.08 - 2.74,
        r = 6.15 * smooth(v * 1.61)
      const h =
        0.42 +
        smooth(v * 1.42) * 3.84 +
        1.1 * sin(a * 2 + 0.54) * smooth(v) +
        smooth((v - 1.02) * 2.1) * 3.4 * (1 - smooth((v - 1.97) * 1.67)) +
        smooth((v - 3.16) * 0.71) * 15
      return new V(r * sin(a), h, r * cos(a))
    }
    const pose = (g: T.Group, v: number, k: number) => {
      g.visible = v > 0
      if (!g.visible) return
      g.position.copy(path(v))
      g.lookAt(path(v + 0.04))
      g.rotateZ(0.21 * sin(v * 3))
      g.scale.setScalar(k * (0.001 + smooth(v * 3.2)) * (1 - smooth((u - 3.61) * 0.807)))
    }
    const geom = this.spine.geometry
    const pos = geom.attributes.position
    const normal = new V(1, 0, 0),
      axis = new V(),
      binormal = new V(),
      vec = new V()
    for (let i = 0; i <= 72; i++) {
      const dt = i / 72,
        v = Math.max(0, u - 1.877 * dt)
      const center = path(v)
      axis
        .copy(path(v + 0.009))
        .sub(center)
        .normalize()
      binormal.crossVectors(axis, normal).normalize()
      normal.crossVectors(binormal, axis).normalize()
      const rad = 0.609 * Math.sqrt(1 - dt) * smooth(v * 3.2) * (1 - smooth((u - 3.61) * 0.807))
      for (let k = 0; k < 12; k++) {
        const a = (k * TAU) / 12
        vec
          .copy(center)
          .addScaledVector(normal, rad * cos(a))
          .addScaledVector(binormal, rad * sin(a))
        pos.setXYZ(i * 12 + k, vec.x, vec.y, vec.z)
      }
    }
    pos.needsUpdate = true
    geom.computeVertexNormals()
    pose(this.head, u, 1.28)
    this.pearl.rotation.y = t * 4
    this.parts.forEach((g, j) => pose(g, u - (j + 1) * 0.041, (1 - j / 46) ** 0.5))
  }
}
export class Phoenix {
  root: T.Group
  wings: T.Group[] = []
  streamers: T.Group[] = []
  constructor(o: T.Object3D) {
    this.root = group(o)
    const body = group(this.root)
    orb(body, fire, 0, 0, 0, 0.69, 0.879, 1.16)
    orb(body, sun, 0, -0.018, 0.304, 0.58, 0.738, 1.01)
    plume(
      body,
      fire,
      [new V(), new V(0, 0.45, 0.76), new V(0, 1.254, 0.81), new V(0, 1.54, 1.15)],
      [0.65, 0.496, 0.308, 0.35],
    )
    orb(body, '#ffb431', 0, 1.62, 1.22, 0.433, 0.41, 0.486)
    plume(
      body,
      milk,
      [new V(0, 1.6, 1.53), new V(0, 1.54, 1.863), new V(0, 1.381, 2.066)],
      [0.19, 0.146, 0.006],
    )
    for (let j = -1; j <= 1; j++)
      plume(
        body,
        fire,
        [new V(0, 1.747, 1.1), new V(0.38 * j, 2.2, 0.61), new V(0.55 * j, 2.56, 0.257)],
        [0.123, 0.116, 0.008],
      )
    for (const s of [-1, 1]) {
      orb(body, '#401727', 0.25 * s, 1.69, 1.576, 0.092, 0.12, 0.08)
      orb(body, milk, 0.255 * s, 1.74, 1.645, 0.034)
      const wing = group(this.root, 0.39 * s, 0.3, 0)
      this.wings.push(wing)
      for (let layer = 0; layer < 3; layer++)
        for (let i = 0; i < 14 - layer * 3; i++) {
          const ang = (i / (13 - layer * 3)) * 1.26 - 0.34
          const l = (6.7 - 1.35 * layer) * (1 - i * 0.022)
          const end = new V(s * l * cos(ang), 1.7 - 0.13 * i + 0.23 * layer, -l * sin(ang))
          const middle = end.clone().multiplyScalar(0.65)
          middle.y += 0.52 - i * 0.037
          const join = new V(0.6 * s, 0.12, -0.36)
          plume(
            wing,
            [fire, sun, milk][layer],
            [join, middle, end],
            [0.2, 0.55 - layer * 0.08, 0.007],
            0.54,
            8,
          )
        }
      bake(wing, false)
    }
    for (let k = -4; k <= 4; k++) {
      const tail = group(this.root, 0, 0, -0.5)
      this.streamers.push(tail)
      plume(
        tail,
        k % 2 === 0 ? fire : sun,
        [
          new V(),
          new V(0.57 * k, -0.157, -1.5),
          new V(0.81 * k, -0.6, -3.92),
          new V(k * 0.98, 1.19, -7.4 + 0.29 * Math.abs(k)),
        ],
        [0.21, 0.422, 0.23, 0.004],
        0.66,
        8,
      )
    }
    glow(this.root, '#ff852e', 6, 0, 0.62, -0.6, 0.76)
    bake(body, false)
  }
  update(t: number) {
    const v = t - 1.04
    this.root.visible = v >= 0 && v < 4.74
    if (!this.root.visible) return
    const a = v * 1.75 - 3.67,
      r = 3.82 * smooth(v * 0.87)
    this.root.position.set(
      sin(a) * r,
      0.3 + smooth(v * 0.84) * 4.8 + sin(v * 5.16) * 0.66 + smooth(v - 3.26) * 13,
      cos(a) * r,
    )
    this.root.rotation.y = a + PI * 0.5
    this.root.scale.setScalar(0.01 + smooth(v * 1.22) * (1 - smooth(v - 3.56)))
    this.wings.forEach((g, i) => {
      g.rotation.z = (i ? 1 : -1) * (0.1 + sin(v * 5.16) * 0.58)
    })
    this.streamers.forEach((g, i) => {
      g.rotation.x = 0.23 * sin(v * 4.4 + i * 0.59)
      g.rotation.y = 0.18 * sin(v * 3.1 + i * 0.23)
    })
  }
}

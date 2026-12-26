import * as T from 'three'
import { PI, TAU, V, glow, group, smooth, texture } from './art'
import type { Stone } from './spirits'
const { sin, cos } = Math
const STEPS = 48,
  CAPACITY = 36,
  front = new V(0, 0, 1)

// A single dynamic mesh for all the moving brush strokes. Both edges follow the
// actual 3D flight path, so the threads remain attached when the player freezes it.
export class Aura {
  root: T.Group
  stream: T.Mesh<T.BufferGeometry, T.MeshBasicMaterial>
  halos: T.Sprite[]
  pos = new T.BufferAttribute(new Float32Array(CAPACITY * (STEPS + 1) * 6), 3)
  uv = new T.BufferAttribute(new Float32Array(CAPACITY * (STEPS + 1) * 4), 2)
  tint = new T.BufferAttribute(new Float32Array(CAPACITY * (STEPS + 1) * 3 * 2), 3)
  count = 0
  samples = Array.from({ length: STEPS + 1 }, () => new V())
  constructor(stage: T.Group) {
    this.root = group(stage)
    const geometry = new T.BufferGeometry()
    const indices: number[] = []
    for (let i = 0; i < CAPACITY; i++) {
      for (let k = 0; k <= STEPS; k++) {
        const j = 2 * (i * (STEPS + 1) + k)
        this.uv.setXY(j, k / STEPS, 0)
        this.uv.setXY(j + 1, k / STEPS, 1)
        if (k < STEPS) indices.push(j, j + 1, j + 2, j + 1, j + 3, j + 2)
      }
    }
    geometry.setIndex(indices)
    geometry.setAttribute('position', this.pos.setUsage(T.DynamicDrawUsage))
    geometry.setAttribute('uv', this.uv)
    geometry.setAttribute('color', this.tint.setUsage(T.DynamicDrawUsage))
    const mat = new T.MeshBasicMaterial({
      map: texture(
        128,
        64,
        (c) => {
          const g = c.createLinearGradient(0, 0, 0, 64)
          for (const s of [0, 0.15, 0.37, 0.468, 0.5, 0.532, 0.63, 0.85, 1]) {
            const d = Math.abs(s * 2 - 1)
            g.addColorStop(
              s,
              'rgba(255,255,255,' + (0.64 * Math.exp(-d * d * 156) + 0.36 * Math.exp(-d * d * 6)) + ')',
            )
          }
          c.fillStyle = g
          c.fillRect(0, 0, 128, 64)
        },
        false,
      ),
      transparent: true,
      depthWrite: false,
      side: T.DoubleSide,
      blending: T.AdditiveBlending,
      vertexColors: true,
    })
    mat.forceSinglePass = true
    this.stream = new T.Mesh(geometry, mat)
    this.stream.frustumCulled = false
    this.stream.renderOrder = 3
    this.root.add(this.stream)
    this.halos = Array.from({ length: 15 }, () => glow(this.root, '#adfff7', 1.52))
  }
  stroke(col: T.Color, w: number, brightness: number, at: (p: T.Vector3, u: number) => void) {
    if (brightness < 0.003 || this.count >= CAPACITY) return
    for (let i = 0; i <= STEPS; i++) at(this.samples[i], i / STEPS)
    const tangent = new V(),
      edge = new V()
    for (let i = 0; i <= STEPS; i++) {
      const p = this.samples[i]
      tangent.subVectors(this.samples[Math.min(i + 1, STEPS)], this.samples[Math.max(0, i - 1)])
      const taper = Math.max(0, sin((PI * i) / STEPS))
      edge
        .crossVectors(tangent, front)
        .normalize()
        .multiplyScalar(w * taper ** 0.55)
      const j = 2 * (this.count * (STEPS + 1) + i)
      this.pos.setXYZ(j, p.x + edge.x, p.y + edge.y, p.z + edge.z)
      this.pos.setXYZ(j + 1, p.x - edge.x, p.y - edge.y, p.z - edge.z)
      const k = brightness * taper ** 0.46
      for (const v of [j, j + 1]) this.tint.setXYZ(v, k * col.r, k * col.g, k * col.b)
    }
    this.count++
  }
  update(side: number, et: number, winners: Stone[]) {
    this.root.visible = !!side && et > 0 && et < 5.43
    if (!this.root.visible) return
    this.count = 0
    const dark = side === 1
    const tone = new T.Color(dark ? '#33ffe0' : '#FF9932')
    const silk = new T.Color(dark ? '#bdfff0' : '#ffdf84')
    const power = smooth((et - 0.884) * 1.373) * (1 - smooth((et - 4.12) * 0.997))
    const span = winners.length > 1 ? winners[0].point.distanceTo(winners[1].point) : 1
    this.halos.forEach((s, i) => {
      const stone = winners[i]
      s.visible = !!stone
      if (!stone) return
      const x = (i - (winners.length - 1) * 0.5) * span
      const age = et - 0.158 * i
      s.position.set(x, stone.point.y + 0.045, 0.046)
      s.material.color.copy(tone)
      s.material.opacity = 0.851 * smooth(age * 3.918) * (1 - smooth((et - 4.31) * 1.096))
      s.scale.set(1.927, 0.813, 1)
      const charge = smooth(age * 3.17) * (1 - smooth((et - 1.546) * 1.317))
      this.stroke(silk, 0.066, 0.78 * charge, (p, u) => {
        const a = u * 5.671 + et * 4
        p.set(
          x * (1 - 0.46 * u) + u * 0.416 * sin(a),
          stone.point.y + 0.553 + u * (2.306 + 0.5 * sin(i + et * 3)),
          0.268 - u * 2.054 + u * 0.367 * cos(a),
        )
      })
    })
    // Six independent curling ribbons follow the formation: a tide or a rising thermal.
    if (dark) {
      for (let j = 0; j < 6; j++) {
        this.stroke(
          j % 2 ? tone : silk,
          j % 2 ? 0.147 : 0.043,
          power * (j % 2 ? 0.61 : 0.76),
          (p, u) => {
            const a = u * TAU * 1.616 + et * 2.48 + j * 0.719
            const trail = et - 0.326 * j
            p.set(
              11.3 * u - 5.649,
              2.361 + 0.449 * sin(a) + 0.214 * sin(trail) + 0.344 * u + 0.171 * j,
              -2.391 + 1.259 * cos(a),
            )
          },
        )
      }
    } else {
      for (let i = 0; i < 6; i++) {
        this.stroke(
          i % 2 ? tone : silk,
          i % 2 ? 0.173 : 0.057,
          power * (i % 2 ? 0.56 : 0.84),
          (p, u) => {
            const a = u * 3.681 + et * 2.9 + i * 1.047
            const w = 2.316 + u * 2.841
            p.set(w * cos(a), 1.06 + u * 2.674 + 0.414 * sin(a) + 0.103 * i, -3.15 + w * 0.533 * sin(a))
          },
        )
      }
    }
    const surge = smooth((et - 1.79) * 3.3) * (1 - smooth((et - 2.21) * 2.47))
    for (let j = 0; j < 4; j++)
      this.stroke(tone, 0.101, surge, (p, u) => {
        const a = u * 5 + j * PI * 0.5 + et * 4.82
        p.set(2.08 * (1 - u) * sin(a), 0.36 + u * 1.969, -u * 1.39 + cos(a) * (1 - u) * 1.31)
      })
    this.stream.geometry.setDrawRange(0, this.count * STEPS * 6)
    this.pos.needsUpdate = this.tint.needsUpdate = true
  }
}

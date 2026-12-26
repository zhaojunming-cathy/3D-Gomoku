import * as T from 'three'
import { V, PI, TAU, group, lit, orb, glow, curve, hoop, smooth, clamp, ease, mesh, bake } from './art'
import { xOf, zOf, type Line, type Side, threat } from './rules.ts'
import { accent, type Spirits } from './spirits'
import { Dragon, Phoenix } from './guardians'
const { sin, cos } = Math
const goldLight = lit('#ffef83'),
  mint = lit('#67fff9')
const up = new V(0, 1, 0)
function ghost(col: string, opacity: number) {
  return new T.MeshBasicMaterial({
    color: col,
    transparent: true,
    opacity,
    depthWrite: false,
    blending: T.AdditiveBlending,
    side: T.DoubleSide,
  })
}
type Spark = {
  p: T.Vector3
  v: T.Vector3
  c: T.Color
  age: number
  life: number
  size: number
  gravity: number
}
type Link = { a: number; b: number; rank: number; side: Side }
export class Magic {
  root: T.Group
  dragon: Dragon
  phoenix: Phoenix
  blast: T.Group
  sigil: T.Group
  barrier: T.Group
  guardAt = -20
  impact: T.Group
  landing = -100
  focus: T.Group
  cue: T.Group
  last: T.Group
  point: T.PointLight
  flare: T.Sprite
  dust: T.InstancedMesh
  particles: Spark[] = []
  beam: T.InstancedMesh
  motes: T.InstancedMesh
  threads: T.InstancedMesh
  contacts: T.InstancedMesh
  links: Link[] = []
  power = 0
  strongest: Line | undefined
  constructor(scene: T.Scene) {
    this.root = group(scene)
    this.dragon = new Dragon(this.root)
    this.phoenix = new Phoenix(this.root)
    this.focus = group(this.root)
    hoop(this.focus, lit('#ffffec'), 0, 0.046, 0, 0.413, 0.03)
    hoop(this.focus, '#8c421c', 0, 0.029, 0, 0.417, 0.054)
    orb(this.focus, mint, 0, 0.052, 0, 0.083, 0.035, 0.083, 0)
    this.cue = group(this.root)
    hoop(this.cue, lit('#ffe56c'), 0, 0.06, 0, 0.445, 0.048)
    hoop(this.cue, '#a35714', 0, 0.04, 0, 0.442, 0.066)
    for (let j = 0; j < 4; j++) {
      const a = PI * 0.5 * j
      orb(this.cue, goldLight, 0.53 * cos(a), 0.077, 0.53 * sin(a), 0.076, 0.103, 0.074, 2)
    }
    glow(this.cue, '#ffb02e', 1.91, 0, 0.091, 0, 0.84)
    this.last = group(this.root)
    hoop(this.last, lit('#e74320'), 0, 0.041, 0, 0.443, 0.039)
    hoop(this.last, lit('#ffec9c'), 0, 0.04, 0, 0.485, 0.017)
    this.barrier = group(this.root)
    mesh(this.barrier, new T.SphereGeometry(0.76, 24, 12, 0, TAU, 0, PI * 0.5), ghost('#9afffa', 0.32))
    for (let j = 0; j < 3; j++) {
      const ring = hoop(this.barrier, goldLight, 0, 0.04, 0, 0.76 - j * 0.013, 0.018)
      ring.rotation.set(j * 0.73, 0, (j * PI) / 3)
    }
    this.impact = group(this.root)
    hoop(this.impact, ghost('#fff7b2', 0.89), 0, 0.057, 0, 1, 0.019)
    hoop(this.impact, ghost('#ffef71', 0.9), 0, 0.057, 0, 0.89, 0.012)
    this.blast = group(this.root)
    for (let i = 0; i < 4; i++) {
      const mat = ghost(i % 2 ? '#ffe258' : '#ffefbb', 0.85 - i * 0.16)
      hoop(this.blast, mat, 0, 0.057, 0, 1 - 0.052 * i, 0.0062)
    }
    this.sigil = group(this.root)
    for (const r of [2.26, 2.46, 3.15, 3.23]) hoop(this.sigil, goldLight, 0, 0.069, 0, r, 0.023)
    for (let j = 0; j < 20; j++) {
      const a = (j * TAU) / 20
      const p = group(this.sigil)
      p.rotation.y = a
      curve(
        p,
        goldLight,
        [new V(-0.31, 0.065, 2.489), new V(0, 0.066, 3.1), new V(0.31, 0.065, 2.489)],
        0.017,
        6,
      )
      orb(p, goldLight, 0, 0.074, 2.714, 0.066, 0.024, 0.082, 2)
    }
    bake(this.sigil, false)
    this.point = new T.PointLight('#ffbd35', 0, 20)
    this.root.add(this.point)
    this.flare = glow(this.root, '#ffbd5e', 6)
    this.dust = new T.InstancedMesh(
      new T.OctahedronGeometry(1),
      new T.MeshBasicMaterial({ color: 0xffffff }),
      690,
    )
    this.beam = new T.InstancedMesh(
      new T.CylinderGeometry(1, 1, 1, 7),
      new T.MeshBasicMaterial({ color: 0xffffff }),
      890,
    )
    this.threads = new T.InstancedMesh(new T.CylinderGeometry(1, 1, 1, 8), ghost('#ffffff', 0.21), 890)
    this.motes = new T.InstancedMesh(
      new T.SphereGeometry(1, 8, 6),
      new T.MeshBasicMaterial({ color: 0xffffff }),
      890,
    )
    this.contacts = new T.InstancedMesh(
      new T.TorusGeometry(1, 0.056, 6, 32),
      new T.MeshBasicMaterial({ color: 0xffffff }),
      240,
    )
    for (const m of [this.beam, this.motes, this.dust, this.threads, this.contacts]) {
      m.frustumCulled = false
      m.count = 0
      m.instanceMatrix.setUsage(T.DynamicDrawUsage)
      this.root.add(m)
    }
  }
  reset() {
    this.guardAt = -20
    this.landing = -100
    this.particles = []
    this.links = []
    this.strongest = undefined
  }
  burst(p: T.Vector3, c: string, n: number, force = 1) {
    for (let j = 0; j < n; j++) {
      const a = Math.random() * TAU,
        amp = force * (0.5 + Math.random() * 2.72)
      const v = new V(cos(a) * amp, force * (1 + Math.random() * 3.2), sin(a) * amp)
      const col = new T.Color(j % 3 === 0 ? '#fff5a9' : c)
      this.particles.push({
        p: p.clone(),
        v,
        c: col,
        age: 0,
        life: 0.45 + Math.random() * 0.72,
        size: Math.random() * 0.08 + 0.035,
        gravity: force * 6.8,
      })
    }
  }
  land(i: number, t: number, side: Side) {
    this.landing = t
    this.impact.position.set(xOf(i), 0.014, zOf(i))
    this.burst(new V(xOf(i), 0.12, zOf(i)), accent[side], 22, 0.77)
  }
  connect(lines: Line[], spirits: Spirits) {
    this.links = []
    const list = spirits.list
    this.strongest = lines.slice().sort((a, b) => threat(b) - threat(a))[0]
    for (const s of list) {
      s.linked = []
      s.strength = 0
    }
    const lookup = new Map(list.map((s) => [s.i, s]))
    for (const l of lines) {
      const rank = l.ids.length >= 5 ? 5 : l.open.length ? l.ids.length : 0
      if (!rank) continue
      l.ids.forEach((i, k) => {
        const a = lookup.get(i)!
        a.strength = Math.max(a.strength, rank)
        if (k) {
          const b = l.ids[k - 1]
          a.linked.push(b)
          lookup.get(b)!.linked.push(i)
          this.links.push({ a: i, b, side: l.side, rank })
        }
      })
    }
  }
  update(
    t: number,
    dt: number,
    spirits: Spirits,
    hover: number,
    hint: number,
    last: number,
    win: number[],
    endT: number,
    side: number,
  ) {
    const et = endT,
      pulse = sin(t * 4.77)
    const guard = t - this.guardAt
    this.barrier.visible = guard >= 0 && guard < 1.1
    this.barrier.rotation.y = guard * 4
    this.barrier.scale.setScalar(0.1 + ease(guard * 3) * (1 - smooth((guard - 0.6) * 2)))
    this.focus.visible = hover >= 0 && hover !== hint && !spirits.list.some((s) => s.i === hover)
    this.focus.position.set(xOf(hover), 0.03, zOf(hover))
    this.focus.scale.setScalar(0.92 + 0.058 * pulse)
    this.cue.visible = hint >= 0
    this.cue.rotation.y = t * 1.83
    this.cue.position.set(xOf(hint), 0.04, zOf(hint))
    this.cue.scale.setScalar(1 + 0.096 * pulse)
    this.last.visible = last >= 0 && !side
    this.last.position.set(xOf(last), 0.015, zOf(last))
    const u = (t - this.landing) / 0.73
    this.impact.visible = u >= 0 && u < 1
    this.impact.scale.setScalar(0.36 + ease(u) * 2.1)
    this.impact.children.forEach((m: any) => (m.material.opacity = 0.96 * (1 - clamp(u))))
    const lookup = new Map(spirits.list.map((s) => [s.i, s]))
    const dummy = new T.Object3D()
    const stamp = (m: T.InstancedMesh, col: T.Color) => {
      if (m.count >= m.instanceMatrix.count) return
      dummy.updateMatrix()
      m.setMatrixAt(m.count, dummy.matrix)
      m.setColorAt(m.count++, col)
    }
    const sets = [this.beam, this.threads, this.dust, this.contacts, this.motes]
    for (const m of sets) m.count = 0
    const active = !!side
    this.power = active ? smooth(et * 0.88) * (1 - smooth((et - 4.35) * 0.69)) : 0
    const highlight = new T.Color(side === 1 ? '#53fff1' : '#ff7730')
    for (const l of this.links) {
      const winning = active && win.includes(l.a) && win.includes(l.b)
      if (active && !winning) continue
      const a = lookup.get(l.a)!,
        b = lookup.get(l.b)!
      const delta = b.point.clone().sub(a.point)
      const col = winning ? new T.Color('#fff387') : new T.Color(accent[l.side])
      const size = winning ? 0.035 : l.rank >= 4 ? 0.026 : l.rank >= 3 ? 0.017 : 0.009
      const height = winning ? 1.073 - smooth((et - 4.54) * 1.3) * 0.947 : l.rank >= 4 ? 1.04 : 0.217
      dummy.position.copy(a.point).lerp(b.point, 0.5)
      dummy.position.y += height
      dummy.quaternion.setFromUnitVectors(up, delta.clone().normalize())
      dummy.scale.set(size, delta.length(), size)
      stamp(this.beam, col)
      dummy.scale.x = dummy.scale.z = size * (2.03 + 0.31 * pulse)
      stamp(this.threads, col)
      dummy.position.copy(a.point).lerp(b.point, (t * 1.8 + l.a * 0.25) % 1)
      dummy.position.y += height
      dummy.scale.setScalar(size * 2.01)
      stamp(this.motes, new T.Color('#fffaae'))
      if (l.rank >= 3 && Math.random() < dt * (winning ? (et < 5 ? 9 : 0.35) : 1.45))
        this.burst(dummy.position, accent[l.side], 1, 0.44)
    }
    for (const s of spirits.list) {
      if (s.strength < 3 || (active && !win.includes(s.i))) continue
      const col = active ? new T.Color('#ffe874') : new T.Color(accent[s.side])
      dummy.position.copy(s.point)
      dummy.position.y = 0.053
      dummy.scale.setScalar(0.42 + 0.031 * sin(t * 5 + s.i))
      dummy.rotation.set(PI * 0.5, 0, 0)
      stamp(this.contacts, col)
      if (active && et > 0.16 * win.indexOf(s.i) && et < 2.81) {
        const h =
          (2.1 + sin(t * 9 + s.i) * 0.23) *
          smooth((et - 0.16 * win.indexOf(s.i)) * 3) *
          (1 - smooth(et - 1.77))
        dummy.position.y = 1.48 + h * 0.5
        dummy.scale.set(0.046, h, 0.046)
        dummy.rotation.set(0, 0, 0)
        stamp(this.threads, highlight)
      }
    }
    const center = new V()
    for (const i of win) center.add(new V(xOf(i), 0, zOf(i)))
    if (win.length) center.divideScalar(win.length)
    const strike = et - 2.14
    this.blast.visible = active && strike > 0 && strike < 1.73
    this.blast.children.forEach(
      (m: any, i) => (m.material.opacity = (0.69 - i * 0.139) * (1 - smooth((strike - 0.34) * 0.76))),
    )
    this.blast.position.copy(center)
    this.blast.scale.setScalar(0.3 + Math.max(0, strike) * 11.76)
    this.sigil.visible = active && this.power > 0
    this.sigil.position.copy(center)
    this.sigil.rotation.y = et * 0.97
    this.sigil.scale.setScalar(this.power)
    this.point.position.copy(center)
    this.point.position.y = 3.65
    this.point.color.copy(highlight)
    this.point.intensity = this.power * (48 + 18 * pulse)
    this.flare.visible = active && et < 3
    this.flare.position.copy(center).add(new V(0, 2.3, 0))
    this.flare.material.color.copy(highlight)
    this.flare.material.opacity = this.power * (0.53 + Math.exp(-(strike ** 2 * 36)) * 0.73)
    this.flare.scale.setScalar(2 + this.power * 4.79)
    if (active && strike > -0.6 && strike < 0.36) {
      const origin = side === 1 ? this.dragon.head.position : this.phoenix.root.position
      const impact = center.clone().setY(0.32)
      const span = impact.clone().sub(origin)
      const q = smooth((strike + 0.6) * 3.7) * (1 - smooth(strike * 2.8))
      dummy.quaternion.setFromUnitVectors(up, span.clone().normalize())
      dummy.position.copy(origin).addScaledVector(span, q * 0.5)
      dummy.scale.set(0.047 * q, q * span.length(), 0.047 * q)
      stamp(this.beam, new T.Color('#fff5d6'))
      dummy.scale.set(0.218 * q, q * span.length(), 0.218 * q)
      stamp(this.threads, highlight)
      for (let i = 0; i < 6; i++)
        this.burst(origin.clone().lerp(impact, Math.random() * q), accent[side], 1, 0.64)
    }
    if (active && strike >= 0 && strike < dt) {
      this.burst(center, accent[side], 149, 2.1)
    }
    this.dragon.update(side === 1 ? et : -1)
    this.phoenix.update(side === 2 ? et : -1)
    if (this.power > 0.1) {
      const g = side === 1 ? this.dragon.head : this.phoenix.root
      if (g.visible && g.parent?.visible) this.burst(g.position, accent[side], Math.round(dt * 70), 0.76)
    }
    this.particles = this.particles.filter((p) => {
      p.age += dt
      if (p.age > p.life) return false
      p.p.addScaledVector(p.v, dt)
      p.v.y -= dt * p.gravity
      dummy.position.copy(p.p)
      dummy.rotation.set(t * 3 + p.life, p.age * 9, p.p.z + t * 5)
      const s = p.size * (1 - p.age / p.life)
      dummy.scale.set(s, s * 2.71, s)
      stamp(this.dust, p.c)
      return true
    })
    for (const m of sets) {
      m.instanceMatrix.needsUpdate = true
      if (m.instanceColor) m.instanceColor.needsUpdate = true
    }
  }
}

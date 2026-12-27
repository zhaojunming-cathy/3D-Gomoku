import { Stardust } from './stardust'
import { marker, guideGem, seal } from './seals'
import { Aura } from './aura'
import * as T from 'three'
import { V, PI, TAU, group, lit, orb, glow, curve, hoop, smooth, clamp, ease, mesh, bake } from './art'
import { xOf, zOf, type Line, type Side, threat } from './rules.ts'
import { accent, type Spirits } from './spirits'
import { Dragon, Phoenix } from './guardians'
import { loadModel, ready } from './models'
const { sin } = Math
const goldLight = lit('#ffef83')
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
type Link = { a: number; b: number; rank: number; side: Side }
export class Magic {
  root: T.Group
  aura: Aura
  stage: T.Group
  clearance?: T.Vector3[]
  air = Array.from({ length: 15 }, () => new V())
  dragon?: Dragon
  phoenix?: Phoenix
  prepare(side: Side) {
    const name = side === 1 ? 'dragon' : 'phoenix'
    if (this[name]) return
    const bind = () => {
      if (side === 1 && !this.dragon) {
        this.dragon = new Dragon(this.stage)
        this.dragon.update(-1)
      } else if (side === 2 && !this.phoenix) {
        this.phoenix = new Phoenix(this.stage)
        this.phoenix.update(-1)
      }
    }
    // The celebration still runs with the five spirits, aura and fireworks
    // when the optional model is delayed. Replay can retry a failed request.
    if (ready(name)) bind()
    else
      void loadModel(name)
        .then(bind)
        .catch(() => {})
  }
  blast: T.Group
  sigil: T.Group
  barrier: T.Group
  guardAt = -20
  impact: T.Group
  landing = -100
  focus: T.Group
  gem: T.Mesh
  hoverAt = -1
  selected = -1
  cue: T.Group
  last: T.Group
  point: T.PointLight
  flare: T.Sprite
  dust: Stardust
  private dummy = new T.Object3D()
  private delta = new V()
  private source = new V()
  private beamTint = [new T.Color('#fff387'), new T.Color(accent[1]), new T.Color(accent[2])]
  private glint = new T.Color('#fffaae')
  private blessing = new T.Color('#ffe874')
  private waves = [new T.Color('#ff7730'), new T.Color('#53fff1')]
  beam: T.InstancedMesh
  motes: T.InstancedMesh
  threads: T.InstancedMesh
  contacts: T.InstancedMesh
  links: Link[] = []
  power = 0
  strongest: Line | undefined
  constructor(scene: T.Scene) {
    this.root = group(scene)
    this.stage = group(this.root)
    this.aura = new Aura(this.stage)
    if (ready('dragon')) this.prepare(1)
    if (ready('phoenix')) this.prepare(2)
    this.focus = marker(this.root, 'aim', 1.135)
    this.cue = marker(this.root, 'guide', 1.175)
    this.gem = guideGem(this.cue)
    this.last = marker(this.root, 'last', 1.28)
    this.barrier = group(this.root)
    mesh(this.barrier, new T.SphereGeometry(0.76, 24, 12, 0, TAU, 0, PI * 0.5), ghost('#9afffa', 0.32))
    for (let j = 0; j < 3; j++) {
      const ring = hoop(this.barrier, goldLight, 0, 0.04, 0, 0.76 - j * 0.013, 0.018)
      ring.rotation.set(j * 0.73, 0, (j * PI) / 3)
    }
    this.impact = marker(this.root, 'ripple', 2.3)
    this.impact.position.y = 0.05
    this.blast = marker(this.root, 'tide', 2.23)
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
    this.dust = new Stardust(this.root)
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
      new T.PlaneGeometry(1, 1),
      new T.MeshBasicMaterial({
        map: seal('link'),
        transparent: true,
        depthWrite: false,
        opacity: 0.87,
        toneMapped: false,
      }),
      240,
    )
    for (const m of [this.beam, this.motes, this.threads, this.contacts]) {
      m.frustumCulled = false
      m.count = 0
      m.instanceMatrix.setUsage(T.DynamicDrawUsage)
      this.root.add(m)
    }
  }
  reset() {
    this.guardAt = -20
    this.landing = -100
    this.dust.clear()
    this.links = []
    this.strongest = undefined
  }
  burst(p: T.Vector3, c: string, n: number, force = 1) {
    this.dust.burst(p, c, n, force)
  }
  land(i: number, t: number, side: Side) {
    this.landing = t
    this.impact.position.set(xOf(i), 0.049, zOf(i))
    const ripple = this.impact.children[0] as T.Mesh<T.PlaneGeometry, T.MeshBasicMaterial>
    ripple.material.color.set(side === 1 ? '#028776' : '#e14025')
    this.dust.burst(this.impact.position, accent[side], 42, 0.86, t)
  }
  connect(lines: Line[], spirits: Spirits, last = -1) {
    this.links = []
    const list = spirits.list
    this.strongest = lines.slice().sort((a, b) => threat(b) - threat(a))[0]
    for (const s of list) {
      s.linked = []
      s.strength = 0
    }
    const lookup = spirits.byIndex
    for (const l of lines.slice().sort((a, b) => +b.ids.includes(last) - +a.ids.includes(last))) {
      const rank = l.ids.length >= 5 ? 5 : l.open.length ? l.ids.length : 0
      if (!rank) continue
      l.ids.forEach((i, k) => {
        const a = lookup.get(i)!
        if (rank > a.strength) {
          a.strength = rank
          a.lineAngle = Math.atan2(-l.dz, l.dx)
          a.partners = [l.ids[k - 1] ?? -1, l.ids[k + 1] ?? -1]
        }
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
    pressed: boolean,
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
    this.focus.visible = hover >= 0 && hover !== hint && !spirits.byIndex.has(hover)
    this.focus.position.set(xOf(hover), 0.03, zOf(hover))
    if (hover !== this.selected) {
      this.selected = hover
      this.hoverAt = t
    }
    const lock = ease((t - this.hoverAt) * 6.7)
    this.focus.scale.setScalar(pressed ? 0.83 : 1.146 - 0.146 * lock + 0.021 * pulse)
    this.focus.rotation.y = 0.17 * (1 - lock)
    this.cue.visible = hint >= 0
    this.gem.position.y = pressed && hover === hint ? 0.128 : 0.304 + 0.057 * pulse
    this.gem.rotation.y = t * 1.88
    this.cue.position.set(xOf(hint), 0.04, zOf(hint))
    this.cue.scale.setScalar((hover === hint ? (pressed ? 0.797 : 0.934) : 1.018) + 0.044 * pulse)
    this.last.visible = last >= 0 && !side
    this.last.position.set(xOf(last), 0.062, zOf(last))
    const u = (t - this.landing) / 0.73
    this.impact.visible = u >= 0 && u < 1
    this.impact.scale.setScalar(0.44 + ease(u) * 1.62)
    this.impact.rotation.y = 0.76 * clamp(u)
    this.impact.children.forEach((m: any) => (m.material.opacity = 0.96 * (1 - clamp(u))))
    const lookup = spirits.byIndex
    const dummy = this.dummy
    const stamp = (m: T.InstancedMesh, col: T.Color) => {
      if (m.count >= m.instanceMatrix.count) return
      dummy.updateMatrix()
      m.setMatrixAt(m.count, dummy.matrix)
      m.setColorAt(m.count++, col)
    }
    const sets = [this.beam, this.threads, this.contacts, this.motes]
    for (const m of sets) m.count = 0
    const active = !!side
    this.power = active ? smooth(et * 0.88) * (1 - smooth((et - 4.35) * 0.69)) : 0
    const highlight = this.waves[+(side === 1)]
    for (const l of this.links) {
      const winning = active && win.includes(l.a) && win.includes(l.b)
      if (active && !winning) continue
      const a = lookup.get(l.a)!,
        b = lookup.get(l.b)!
      const delta = this.delta.subVectors(b.point, a.point)
      const length = delta.length()
      const col = this.beamTint[winning ? 0 : l.side]
      const size = winning ? 0.035 : l.rank >= 4 ? 0.026 : l.rank >= 3 ? 0.017 : 0.009
      const height = winning ? 0.347 : l.rank >= 4 ? 0.335 : 0.258
      dummy.position.copy(a.point).lerp(b.point, 0.5)
      dummy.position.y += height
      dummy.quaternion.setFromUnitVectors(up, delta.normalize())
      dummy.scale.set(size, length, size)
      stamp(this.beam, col)
      dummy.scale.x = dummy.scale.z = size * (2.03 + 0.31 * pulse)
      stamp(this.threads, col)
      dummy.position.copy(a.point).lerp(b.point, (t * 1.8 + l.a * 0.25) % 1)
      dummy.position.y += height
      dummy.scale.setScalar(size * 2.01)
      stamp(this.motes, this.glint)
      if (l.rank >= 3 && (!winning || et < 5))
        this.dust.burst(
          dummy.position,
          accent[l.side],
          dt * (winning ? 33 : l.rank === 4 ? 13 : 3.9),
          0.34,
          t,
          true,
        )
    }
    for (const s of spirits.list) {
      if (s.inFlight) this.dust.burst(s.point, accent[s.side], dt * 116, 0.21, t, true)
      if (s.strength < 3 || (active && !win.includes(s.i))) continue
      const col = active ? this.blessing : this.beamTint[s.side]
      dummy.position.copy(s.point)
      dummy.position.y = 0.053
      dummy.scale.setScalar(1.23 + 0.042 * sin(t * 5 + s.i))
      dummy.rotation.set(-PI * 0.5, 0, 0.57 * t + s.i)
      stamp(this.contacts, col)
    }
    const center = this.source.set(0, 0, 0)
    for (const i of win) {
      center.x += xOf(i)
      center.z += zOf(i)
    }
    if (win.length) center.divideScalar(win.length)
    this.stage.position.copy(center)
    if (win.length > 1)
      this.stage.rotation.y = Math.atan2(zOf(win[0]) - zOf(win[1]), xOf(win[1]) - xOf(win[0]))
    this.dragon?.update(side === 1 ? et : -1)
    this.phoenix?.update(side === 2 ? et : -1)
    this.aura.update(
      side,
      et,
      win.map((i) => lookup.get(i)!),
    )
    this.clearance = active && et > 0.732 && et < 4.82 ? this.air : undefined
    if (this.clearance) {
      this.stage.updateWorldMatrix(true, false)
      this.air.forEach((v, i) =>
        v
          .set(((i % 5) - 2) * 2.161, 2.02 + Math.floor(i / 5) * 1.87, -3.49)
          .applyMatrix4(this.stage.matrixWorld),
      )
    }
    const strike = et - 2.14
    this.blast.visible = active && strike > 0 && strike < 1.73
    if (this.blast.visible) {
      const crest = this.blast.children[0] as T.Mesh<T.RingGeometry, T.MeshBasicMaterial>
      crest.material.opacity = 0.97 * (1 - smooth((strike - 0.28) * 0.72))
      crest.material.color.copy(highlight).lerp(this.blessing, 0.39)
      this.blast.position.copy(center).y = 0.063
      this.blast.rotation.y = -strike * 0.41
      this.blast.scale.setScalar(0.3 + strike * 11.76)
    }
    this.sigil.visible = active && this.power > 0
    this.sigil.position.copy(center)
    this.sigil.rotation.y = et * 0.97
    this.sigil.scale.setScalar(this.power)
    this.point.position.copy(center)
    this.point.position.y = 3.65
    this.point.color.copy(highlight)
    this.point.intensity = this.power * (25 + 8 * pulse)
    this.flare.visible = active && et < 3
    this.flare.position.copy(center).y = 2.3
    this.flare.material.color.copy(highlight)
    this.flare.material.opacity = this.power * (0.19 + Math.exp(-(strike ** 2 * 36)) * 0.73)
    this.flare.scale.setScalar(2 + this.power * 4.79)
    const guardian = side === 1 ? this.dragon : this.phoenix
    if (active && guardian && strike > -0.6 && strike < 0.36) {
      const origin = guardian.source.getWorldPosition(new V())
      const impact = center.clone().setY(0.32)
      const span = impact.clone().sub(origin)
      const q = smooth((strike + 0.6) * 3.7) * (1 - smooth(strike * 2.8))
      dummy.quaternion.setFromUnitVectors(up, span.clone().normalize())
      dummy.position.copy(origin).addScaledVector(span, q * 0.5)
      dummy.scale.set(0.047 * q, q * span.length(), 0.047 * q)
      stamp(this.beam, new T.Color('#fff5d6'))
      dummy.scale.set(0.218 * q, q * span.length(), 0.218 * q)
      stamp(this.threads, highlight)
      for (let i = 0; i < 5; i++)
        this.dust.burst(
          dummy.position.copy(origin).lerp(impact, Math.random() * q),
          accent[side],
          dt * 64,
          0.57,
          t,
          true,
        )
    }
    if (active && strike >= 0 && strike < dt) {
      this.dust.burst(center, accent[side], 206, 2.14, t)
    }

    if (this.power > 0.1) {
      const g = side === 1 ? this.dragon?.head : this.phoenix?.root
      if (g?.visible && g.parent?.visible)
        this.dust.burst(g.getWorldPosition(dummy.position), accent[side], dt * 54, 0.44, t, true)
    }
    this.dust.update(t)
    for (const m of sets) {
      m.instanceMatrix.needsUpdate = true
      if (m.instanceColor) m.instanceColor.needsUpdate = true
    }
  }
}

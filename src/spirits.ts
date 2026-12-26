import * as T from 'three'
import { V, PI, TAU, clamp, group, contactBatch, smooth } from './art'
import { xOf, zOf, type Side } from './rules.ts'
import { model, part } from './models'
const { sin, cos } = Math
export const accent = ['', '#50ffec', '#ff7259']
const starColors = [new T.Color('#ffc75c'), new T.Color('#62ffe7'), new T.Color('#ff7151')]

function spiritShell(side: Side, fine: boolean) {
  const id = side === 1 ? 'ink' : 'snow'
  const name = side === 1 ? 'Motuan' : 'Tuanxue'
  const shell = model(id, (fine ? 'Fine_' : '') + name)
  if (fine) shell.traverse((o) => (o.name = o.name.replace(/^Fine_/, '')))
  return shell
}

export function spiritRig(side: Side, fine = false) {
  const root = new T.Group()
  const torso = group(root)
  const pebble = new T.Mesh(
    new T.SphereGeometry(1, 14, 9),
    new T.MeshStandardMaterial({ color: side === 1 ? '#272136' : '#ffefd7', roughness: 0.32 }),
  )
  pebble.castShadow = true
  root.add(pebble)
  const shell = spiritShell(side, fine)
  torso.add(shell)
  shell.scale.setScalar(0.396)
  const pair = (name: string) => ['L', 'R'].map((s) => part(shell, name + s))
  const feet = pair('Foot')
  for (const foot of feet) root.attach(foot)
  const arms = pair('Arm')
  for (const arm of arms) arm.rotation.order = 'YXZ'
  const star = new T.MeshBasicMaterial()
  shell.traverse((m) => {
    if (!(m instanceof T.Mesh)) return
    m.castShadow = m.name === 'Stone' || m.name.startsWith('Ear_shell') || m.name.startsWith('Fist')
    if (m.name.startsWith('Star')) {
      m.material = star
      m.userData.star = Number(m.name.slice(-1))
    }
  })
  return {
    root,
    torso,
    ears: pair('Ear'),
    arms,
    eyes: pair('Eye'),
    brows: pair('Brow'),
    feet,
    pebble,
    mouth: part(shell, 'Mouth'),
    laugh: pair('Laugh'),
    joy: part(shell, 'Joy'),
  }
}
type Rig = ReturnType<typeof spiritRig>
export type Stone = {
  i: number
  side: Side
  rig: Rig
  age: number
  seed: number
  strength: number
  linked: number[]
  lineAngle: number
  partners: [number, number]
  yaw: number
  reach: number
  shown: boolean
  whacked: number
  wave: number
  inFlight: boolean
  landed: boolean
  origin?: T.Vector3
  point: T.Vector3
}
// Every spirit has its own pose. Batch each repeated part across all stones of a side.
class Crowd {
  group: T.Group
  parts: T.InstancedMesh[] = []
  template: Rig
  levels = new Map<T.InstancedMesh, [T.BufferGeometry, T.BufferGeometry]>()
  detailed = false
  constructor(parent: T.Object3D, side: Side) {
    this.group = group(parent)
    this.template = spiritRig(side)
    const fine = spiritShell(side, true)
    // Symmetric limbs, the two eyes and the five star inlays have identical
    // local meshes on both editions. Only their transforms and glow differ.
    const buckets = new Map<string, T.Mesh[]>()
    this.template.root.traverse((m) => {
      if (!(m instanceof T.Mesh)) return
      const pair =
        /^(Fist|Cuff|Sleeve|Thumb|Cheek|Gem_eye|Reflection|Foot|Smile_eye|Star)(?:_[LR]\d?|[LR]|\d)$/.exec(
          m.name,
        )
      const key = (pair?.[1] ?? m.geometry.uuid) + '/' + m.material.uuid
      if (!buckets.has(key)) buckets.set(key, [])
      buckets.get(key)!.push(m)
      if (m !== this.template.pebble && !this.template.feet.includes(m)) {
        m.updateMatrix()
        m.matrixAutoUpdate = false
      }
    })
    for (const nodes of buckets.values()) {
      const m = nodes[0]
      const batch = new T.InstancedMesh(m.geometry, m.material, nodes.length * 113)
      batch.name = m.name
      batch.instanceMatrix.setUsage(T.DynamicDrawUsage)
      batch.castShadow = m.castShadow
      batch.receiveShadow = true
      batch.frustumCulled = false
      batch.count = 0
      if (m !== this.template.pebble) {
        const detail = part(fine, m.name) as T.Mesh
        this.levels.set(batch, [m.geometry, detail.geometry])
      }
      this.group.add(batch)
      for (const node of nodes) node.userData.slot = this.parts.length
      this.parts.push(batch)
    }
  }
  spawn() {
    const t = this.template,
      root = t.root.clone()
    const lookup = new Map<T.Object3D, T.Object3D>()
    function pair(a: T.Object3D, b: T.Object3D) {
      lookup.set(a, b)
      a.children.forEach((ch, i) => pair(ch, b.children[i]))
    }
    pair(t.root, root)
    const get = <O extends T.Object3D>(n: O) => lookup.get(n)! as O
    return {
      root,
      torso: get(t.torso),
      pebble: get(t.pebble),
      laugh: t.laugh.map(get),
      joy: get(t.joy),

      ears: t.ears.map(get),
      eyes: t.eyes.map(get),
      arms: t.arms.map(get),
      feet: t.feet.map(get),
      brows: t.brows.map(get),
      mouth: get(t.mouth),
    }
  }
  begin(close: boolean) {
    if (close !== this.detailed) {
      for (const [batch, levels] of this.levels) batch.geometry = levels[close ? 1 : 0]
      this.detailed = close
    }
    for (const m of this.parts) m.count = 0
  }
  pose(rig: Rig, stone: Stone) {
    rig.root.updateMatrixWorld()
    rig.root.traverseVisible((m) => {
      if (!(m instanceof T.Mesh)) return
      const batch = this.parts[m.userData.slot]
      if (m.userData.star !== undefined) {
        const lit = stone.strength > m.userData.star
        batch.setColorAt(batch.count, starColors[lit ? stone.side : 0])
      }
      batch.setMatrixAt(batch.count++, m.matrixWorld)
    })
  }
  end() {
    for (const m of this.parts) {
      m.visible = m.count > 0
      if (!m.visible) continue
      m.instanceMatrix.needsUpdate = true
      if (m.instanceColor) m.instanceColor.needsUpdate = true
    }
  }
}
export const bowls = [new V(), new V(-9.94, -0.12, 4.2), new V(9.93, -0.12, -4.45)]
export class Spirits {
  list: Stone[] = []
  byIndex = new Map<number, Stone>()
  private frustum = new T.Frustum()
  private vp = new T.Matrix4()
  private bounds = new T.Sphere(new V(), 1.15)
  private u = new V()
  private delta = new V()
  private base = new V()
  private q = new T.Quaternion()
  crowds: Crowd[]
  shadows = contactBatch(225)
  shadowMatrix = new T.Matrix4()
  root: T.Group
  constructor(scene: T.Object3D) {
    this.root = group(scene)
    this.root.add(this.shadows)
    this.crowds = [null!, new Crowd(this.root, 1), new Crowd(this.root, 2)]
  }
  clear() {
    this.shadows.count = 0
    this.list = []
    this.byIndex.clear()
  }
  add(i: number, side: Side, animate = false) {
    const rig = this.crowds[side].spawn()
    const stone: Stone = {
      i,
      side,
      rig,
      age: animate ? 0 : 4,
      seed: i * 31.526,
      strength: 0,
      linked: [],
      lineAngle: 0,
      partners: [-1, -1],
      shown: true,
      yaw: 0,
      reach: 0,
      whacked: -10,
      wave: -10,
      inFlight: animate,
      landed: !animate,
      point: new V(xOf(i), 0, zOf(i)),
    }
    this.list.push(stone)
    this.byIndex.set(i, stone)
    return stone
  }
  update(
    t: number,
    camera: T.PerspectiveCamera,
    hover: number,
    cue: number,
    win: number[],
    endT: number,
    side: number,
    dt: number,
    cameraDistance: number,
  ) {
    this.shadows.count = 0
    const cam = camera.position
    this.frustum.setFromProjectionMatrix(
      this.vp.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse),
    )
    // Full sculpt for tabletop close-ups. A small hysteresis avoids swapping every frame.
    const close = this.list.length <= 32 && cameraDistance < (this.crowds[1].detailed ? 10.4 : 9.8)
    this.crowds[1].begin(close)
    this.crowds[2].begin(close)
    for (const stone of this.list) {
      const { i, rig, seed, strength, linked } = stone
      const { root, torso, arms, eyes, brows, ears, mouth, feet } = rig
      stone.age += dt
      const age = stone.age,
        flight = stone.side === 1 ? 0.52 : 0.64
      const b = age - flight
      const p = stone.point
      const isPicked = hover === i || cue === i
      const x = xOf(i),
        z = zOf(i),
        beat = t * 2.7 + seed
      const forward =
        cam.y > Math.hypot(cam.x, cam.z) * 2
          ? Math.atan2(cam.x, cam.z)
          : Math.atan2(cam.x - x, cam.z - z)
      const azimuth = Math.atan2(cam.x, cam.z)
      const facing =
        forward -
        Math.atan2(Math.sin(azimuth), Math.cos(azimuth)) * smooth((Math.abs(azimuth) - 0.39) / 1.86)
      const viewAngle = Math.atan2(cam.y, Math.hypot(cam.x - x, cam.z - z))
      const startled = t < stone.whacked ? 0 : clamp(1 - (t - stone.whacked) / 0.87)
      const joy = t < stone.wave ? 0 : clamp(1 - (t - stone.wave) / 1.2)
      const calm = !side && !isPicked && !startled && !joy && strength < 4 && b > 0.4
      // A sleepy blink, an ear scratch or a proud little marching step.
      const idle = calm ? Math.pow(Math.max(0, sin(0.39 * t + seed)), 9) : 0
      const doze = i % 3 === 1 ? idle : 0,
        scratch = i % 3 === 0 ? idle : 0,
        march = i % 3 === 2 ? idle : 0
      const winIdx = win.indexOf(i),
        winner = winIdx >= 0
      const charge = winner ? clamp((endT - 0.16 * winIdx) * 2.7) * (1 - smooth((endT - 4.15) / 1.2)) : 0
      const cheer = side === stone.side && endT > 2.15 && endT < 5.51
      const distance =
        side && side !== stone.side
          ? Math.sqrt(Math.min(...win.map((j) => (xOf(j) - x) ** 2 + (zOf(j) - z) ** 2)))
          : 0
      const hit = side && side !== stone.side ? endT - 2.18 - distance * 0.085 : -1
      stone.shown = hit <= 1.33
      if (!stone.shown) continue
      const jump = Math.max(0.46 * march, joy, startled, 0.72 * +isPicked, cheer ? 0.86 : 0)
      const bounce = Math.max(0, Math.sin((joy > 0 && !winner ? t - stone.wave : t) * 9.4))
      p.set(x, 0, z)
      let awake = 1,
        twist = 0,
        scale = 1
      if (b < 0) {
        const u = clamp(age / flight),
          pos = stone.origin ?? bowls[stone.side]
        p.copy(pos).lerp(new V(x, 0, z), u)
        p.y += Math.sin(PI * u) * 2.79
        awake = smooth((u - 0.49) / 0.42)
        twist = -TAU * (1 - u)
        scale = 0.655 + 0.345 * smooth(u)
      } else {
        p.y = 0.01 + jump * bounce * 0.29 + charge * (0.64 + 0.12 * sin(t * 5 + winIdx))
        if (b < 0.42) p.y += 0.26 * Math.abs(sin(15 * b)) * Math.exp(-6 * b)
        if (hit > 0) {
          const u = clamp(hit / 1.32)
          const center = win[Math.floor(win.length / 2)]
          p.lerp(bowls[stone.side], u * u)
          p.y += Math.sin(PI * u) * (3.3 + sin(seed)) + 0.55 * u
          p.x += sin(PI * u) * ((x - xOf(center)) * 0.51 + sin(seed) * 1.23)
          p.z += sin(PI * u) * ((z - zOf(center)) * 0.57 + cos(seed) * 1.47)
          awake = 1 - smooth((u - 0.476) / 0.253)
          twist = u * TAU * 1.64
          scale = 1 - 0.43 * smooth(u)
        }
      }
      if (p.y < 2.5) {
        const w = 1.36 / (1 + Math.max(0, p.y) * 0.68)
        // Flat stamp, local +Z pointing straight up from the board.
        this.shadowMatrix.set(w, 0, 0, p.x, 0, 0, 1, 0.012, 0, -w, 0, p.z, 0, 0, 0, 1)
        this.shadows.setMatrixAt(this.shadows.count++, this.shadowMatrix)
      }
      root.position.copy(p)
      root.scale.setScalar(scale)
      rig.pebble.visible = awake < 0.996
      rig.pebble.position.y = 0.026 + 0.119 * awake
      rig.pebble.scale.set(0.264, 0.124, 0.263).multiplyScalar(1 - awake)
      torso.visible = awake > 0.018
      feet.forEach((foot) => (foot.visible = awake > 0.718))
      const focus = hover >= 0 ? hover : cue
      const peer = linked[0]
      const glance = focus >= 0 && Math.hypot(xOf(focus) - x, zOf(focus) - z) < 3.7 ? focus : peer
      const look =
        glance === undefined ? 0 : Math.sin(Math.atan2(xOf(glance) - x, zOf(glance) - z) - forward)
      root.rotation.order = 'YXZ'
      const line = strength >= 3
      const greet = !line && peer !== undefined && joy > 0
      const turn = (isPicked ? forward : facing) + 0.12 * sin(t * 1.47 + seed) + look * 0.23
      const aim = line
        ? stone.lineAngle + look * 0.05
        : greet
          ? Math.atan2(xOf(peer) - x, zOf(peer) - z)
          : turn
      const f = dt ? 1 - Math.exp(-dt * 13) : 0
      if (age === 4 + dt || age <= dt) stone.yaw = aim
      stone.yaw += Math.atan2(sin(aim - stone.yaw), cos(aim - stone.yaw)) * f
      stone.reach += ((line && hit <= 0 && startled < 0.13 ? 1 : 0) - stone.reach) * f
      root.rotation.y = stone.yaw
      root.rotation.x = twist
      torso.rotation.x = -viewAngle * 0.62 + 0.057 * sin(beat) - startled * 0.3 + 0.32 * doze
      // Rotate the face about the belly, keeping the feet over the intersection.
      torso.position.z = -Math.sin(torso.rotation.x) * 0.316
      torso.position.y = 0.316 * (1 - Math.cos(torso.rotation.x))
      torso.rotation.z =
        0.048 * cos(beat) + 0.16 * jump * sin(t * 9 + seed) + 0.24 * scratch + 0.087 * doze
      const squash = b >= 0 && b < 0.3 ? Math.cos(b * 24) * 0.35 * Math.exp(-10 * b) : 0
      const breath = sin(beat) * 0.04 + charge * 0.06 + (strength >= 4 ? 0.05 * sin(t * 7) : 0)
      torso.scale
        .set(1 + 1.1 * squash - breath * 0.32, 1 + breath - squash, 1 + squash)
        .multiplyScalar(Math.max(0.01, awake))
      const shouting = (cheer && winner) || (jump > 0.58 && joy > 0.39 && strength < 4)
      const laughing = shouting && ((winner ? winIdx : i) % 2 === 1 || sin(t * 6 + seed) > 0.846)
      rig.joy.visible = shouting
      mouth.visible = !shouting
      const blink = 1 - 0.96 * Math.pow(Math.max(0, cos(t * 1.97 + seed)), 115)
      for (let j = 0; j < 2; j++) {
        const d = j ? 1 : -1
        eyes[j].visible = !laughing
        rig.laugh[j].visible = laughing
        eyes[j].scale.y = (1 - 0.937 * doze) * blink * (1 + 0.4 * startled + 0.17 * +isPicked)
        ears[j].rotation.z =
          -d *
          ((stone.side === 2 ? 0.29 : 0.045) +
            0.11 * sin(beat + j) +
            0.8 * startled +
            0.14 * jump * cos(t * 13))
        ears[j].rotation.x = 0.13 * sin(beat * 1.6 + j) + 0.37 * startled
        brows[j].rotation.z =
          d * (strength >= 4 ? 0.28 : strength === 3 ? 0.1 : -0.13) - d * 0.67 * startled
        const reach = stone.partners[j] >= 0 ? stone.reach : 0
        arms[j].scale.x = 1
        const wave = j === 1 ? Math.max(scratch, +isPicked, joy) : 0
        arms[j].rotation.y = -d * (1 - reach) * (1.25 - 0.69 * wave + 0.1 * cos(beat))
        arms[j].rotation.z =
          d *
          ((1 - reach) *
            (-0.3 + 0.17 * sin(beat) + 1.11 * wave + 0.28 * wave * sin(t * 18) + jump * 0.42) +
            reach * (0.24 + 0.18 * sin(t * 5)))
        arms[j].position.set(
          d * (0.849 + reach * (Math.abs(sin(2 * stone.lineAngle)) > 0.5 ? 0.13 : 0)),
          0.554 + 0.12 * reach + 0.31 * wave * (1 - reach),
          0.328 - 0.235 * reach,
        )
        ears[j].rotation.z -= wave * 0.36
        feet[j].position.z = 0.057 + sin(beat * 1.7 + j * PI) * (0.019 + jump * 0.077)
      }
      mouth.scale.y = (startled > 0.25 ? -1 : 1) * (1 + 2.5 * jump)
    }
    const byIndex = this.byIndex
    const { u, delta, base, q } = this
    for (const stone of this.list) {
      if (!stone.shown) continue
      const { rig, reach, partners, point } = stone
      this.bounds.center.copy(point)
      this.bounds.center.y += 0.4
      if (!this.frustum.intersectsSphere(this.bounds)) continue
      // Both characters solve toward a common world point after jumping. On a
      // diagonal the normal arm length is retained, with a short luminous gap.
      if (reach > 0.01 && rig.torso.visible) {
        for (const j of [0, 1]) {
          const peer = byIndex.get(partners[j])
          if (!peer || !peer.shown) continue
          const arm = rig.arms[j]
          delta.subVectors(peer.point, point)
          const gap = Math.hypot(delta.x, delta.z)
          if (gap > 1.48) continue
          u.copy(point).lerp(peer.point, gap > 1.2 ? 0.384 : 0.5)
          u.y += 0.311
          arm.parent!.worldToLocal(u).sub(arm.position)
          const scale = clamp(u.length() / 0.453, 0.878, 1.492)
          q.setFromUnitVectors(base.set(j ? 1 : -1, 0, 0), u.normalize())
          arm.quaternion.slerp(q, reach)
          arm.scale.x = 1 + (scale - 1) * reach
        }
      }
      this.crowds[stone.side].pose(rig, stone)
    }
    this.shadows.instanceMatrix.needsUpdate = true
    this.crowds[1].end()
    this.crowds[2].end()
  }
}

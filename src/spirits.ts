import * as T from 'three'
import {
  V,
  PI,
  TAU,
  bake,
  clamp,
  group,
  hoop,
  lit,
  orb,
  curve,
  plume,
  gold,
  contact,
  smooth,
  color,
  shadows,
} from './art'
import { xOf, zOf, type Side } from './rules.ts'
const { sin, cos } = Math
const charcoal = color('#21263b', 62),
  pearl = color('#fff3d9', 64)
export const accent = ['', '#50ffec', '#ff7259']
export function spiritRig(side: Side) {
  const dark = side === 1
  const paint = dark ? charcoal : pearl
  const glow = lit(dark ? '#78ffee' : '#ff816e')
  const iris = dark ? lit('#83fffa') : color('#451d2a')
  const root = new T.Group()
  const torso = group(root)
  const face = group(torso)
  const ears = [],
    arms = [],
    eyes = [],
    brows = [],
    feet = []
  const head = group(torso)
  orb(head, paint, 0, 0.396, 0, 0.429, 0.345, 0.421)
  const band = hoop(head, dark ? gold : '#ce5950', 0, 0.19, 0, 0.345, 0.023)
  band.scale.z = 0.95
  orb(head, gold, 0, 0.175, 0.344, 0.057, 0.061, 0.052, 0)
  for (const s of [-1, 1]) {
    const ear = group(torso, 0.228 * s, 0.62, -0.04)
    ears.push(ear)
    if (dark) {
      plume(
        ear,
        charcoal,
        [new V(-s * 0.043, -0.12, 0), new V(s * 0.015, 0, 0), new V(s * 0.097, 0.192, 0.007)],
        [0.129, 0.143, 0.009],
        0.77,
        10,
      )
      plume(
        ear,
        glow,
        [new V(0.025 * s, 0.022, 0.103), new V(s * 0.044, 0.066, 0.077), new V(s * 0.085, 0.145, 0.04)],
        [0.046, 0.041, 0.003],
        0.64,
        8,
      )
    } else {
      orb(ear, pearl, 0, 0.091, 0, 0.085, 0.208, 0.085, 0)
      orb(ear, '#ffaaa1', 0, 0.116, 0.054, 0.049, 0.146, 0.036, 0)
    }
    bake(ear)
    const foot = group(root, s * 0.177, 0.088, 0.117)
    feet.push(foot)
    orb(foot, paint, 0, 0, 0, 0.117, 0.082, 0.143, 0)
    const arm = group(torso, s * 0.349, 0.348, 0.046)
    arms.push(arm)
    orb(arm, paint, 0.034 * s, -0.043, 0.011, 0.106, 0.13, 0.129, 0)
    orb(arm, dark ? '#475067' : '#ffd1bc', 0.041 * s, -0.064, 0.119, 0.063, 0.064, 0.023, 0)
    bake(arm)
    const eye = group(face, s * 0.147, 0.444, 0.385)
    eyes.push(eye)
    eye.rotation.y = 0.31 * s
    orb(eye, iris, 0, 0, 0, 0.046, 0.075, 0.026, 0)
    orb(eye, lit('#ffffff'), -0.009, 0.025, 0.021, 0.017, 0.023, 0.008, 0)
    bake(eye, false)
    const brow = group(face, s * 0.146, 0.535, 0.35)
    brows.push(brow)
    orb(brow, dark ? '#91cedb' : '#a76a45', 0, 0, 0.01, 0.056, 0.014, 0.013, 0).rotation.y = s * 0.33
    orb(face, dark ? '#bc8186' : '#ff9692', s * 0.221, 0.351, 0.36, 0.064, 0.027, 0.014, 0).rotation.y =
      s * 0.47
  }
  face.position.y = -0.004
  const mouth = group(face, 0, 0.362, 0.422)
  curve(mouth, iris, [new V(-0.052, 0.012, 0), new V(0, -0.014, 0), new V(0.052, 0.012, 0)], 0.012, 5)
  // Tiny crest visible from above.
  orb(head, glow, 0, 0.635, 0.29, 0.046, 0.072, 0.018, 0).rotation.x = -0.84
  orb(head, glow, 0, 0.743, -0.042, 0.046, 0.014, 0.08, 0)
  orb(head, paint, 0, 0.29, -0.392, 0.103, 0.11, 0.112, 0)
  bake(head, false)
  shadows(root)
  return { root, torso, face, ears, arms, eyes, brows, feet, mouth }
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
  whacked: number
  wave: number
  inFlight: boolean
  landed: boolean
  point: T.Vector3
  shade: T.Mesh
}
// Every spirit has its own pose. Batch each repeated part across all stones of a side.
class Crowd {
  group: T.Group
  parts: T.InstancedMesh[] = []
  template: Rig
  constructor(parent: T.Object3D, side: Side) {
    this.group = group(parent)
    this.template = spiritRig(side)
    const buckets = new Map<string, T.InstancedMesh>()
    this.template.root.traverse((m) => {
      if (!(m instanceof T.Mesh)) return
      const key = m.geometry.uuid + '/' + m.material.uuid
      let batch = buckets.get(key)
      if (!batch) {
        batch = new T.InstancedMesh(m.geometry, m.material, 920)
        batch.instanceMatrix.setUsage(T.DynamicDrawUsage)
        batch.castShadow = m.castShadow
        batch.receiveShadow = true
        batch.frustumCulled = false
        batch.count = 0
        this.group.add(batch)
        buckets.set(key, batch)
      }
      m.userData.slot = this.parts.length
      this.parts.push(batch)
    })
  }
  spawn() {
    const t = this.template,
      root = t.root.clone()
    const lookup = new Map<T.Object3D, T.Group>()
    function pair(a: T.Object3D, b: T.Object3D) {
      lookup.set(a, b as T.Group)
      a.children.forEach((ch, i) => pair(ch, b.children[i]))
    }
    pair(t.root, root)
    const get = (n: T.Object3D) => lookup.get(n)!
    return {
      root,
      torso: get(t.torso),
      face: get(t.face),
      ears: t.ears.map(get),
      eyes: t.eyes.map(get),
      arms: t.arms.map(get),
      feet: t.feet.map(get),
      brows: t.brows.map(get),
      mouth: get(t.mouth),
    }
  }
  begin() {
    for (const m of this.parts) m.count = 0
  }
  pose(rig: Rig) {
    rig.root.updateMatrixWorld()
    rig.root.traverse((m) => {
      if (!(m instanceof T.Mesh)) return
      const batch = this.parts[m.userData.slot]
      batch.setMatrixAt(batch.count++, m.matrixWorld)
    })
  }
  end() {
    for (const m of this.parts) m.instanceMatrix.needsUpdate = true
  }
}
export const bowls = [new V(), new V(-9.73, -0.28, 4.2), new V(9.57, -0.28, -4.45)]
export class Spirits {
  list: Stone[] = []
  crowds: Crowd[]
  root: T.Group
  constructor(scene: T.Object3D) {
    this.root = group(scene)
    this.crowds = [null!, new Crowd(this.root, 1), new Crowd(this.root, 2)]
  }
  clear() {
    for (const s of this.list) s.shade.removeFromParent()
    this.list = []
  }
  add(i: number, side: Side, animate = false) {
    const rig = this.crowds[side].spawn()
    const shade = contact(this.root, xOf(i), 0.012, zOf(i), 1.23, 1.06)
    const stone: Stone = {
      i,
      side,
      rig,
      age: animate ? 0 : 4,
      seed: i * 31.526,
      strength: 0,
      linked: [],
      whacked: -10,
      wave: -10,
      inFlight: animate,
      landed: !animate,
      point: new V(xOf(i), 0, zOf(i)),
      shade,
    }
    this.list.push(stone)
    return stone
  }
  update(
    t: number,
    cam: T.Vector3,
    hover: number,
    cue: number,
    win: number[],
    endT: number,
    side: number,
    dt: number,
  ) {
    this.crowds[1].begin()
    this.crowds[2].begin()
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
      const startled = clamp(1 - (t - stone.whacked) / 1.2)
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
      if (hit > 1.33) {
        stone.shade.visible = false
        continue
      }
      const jump = Math.max(0.46 * march, joy, startled, 0.72 * +isPicked, cheer ? 0.86 : 0)
      const bounce = Math.max(0, Math.sin((joy > 0 ? t - stone.wave : t) * 9.4))
      p.set(x, 0, z)
      let twist = 0,
        scale = 1
      if (b < 0) {
        const u = clamp(age / flight),
          pos = stone.side === 1 ? bowls[1] : new V(2.32, 0.73, -7.73)
        p.copy(pos).lerp(new V(x, 0, z), u)
        p.y += Math.sin(PI * u) * 3.75
        twist = -TAU * (1 - u)
        scale = 0.58 + 0.42 * smooth(u)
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
          twist = u * TAU * 1.64
          scale = 1 - 0.8 * smooth(u)
        }
      }
      stone.shade.visible = p.y < 2.5
      stone.shade.position.set(p.x, 0.012, p.z)
      stone.shade.scale.setScalar(1.36 / (1 + p.y * 0.68))
      root.position.copy(p)
      root.scale.setScalar(scale)
      const focus = hover >= 0 ? hover : cue
      const peer = linked[0]
      const glance = focus >= 0 && Math.hypot(xOf(focus) - x, zOf(focus) - z) < 3.7 ? focus : peer
      const look =
        glance === undefined ? 0 : Math.sin(Math.atan2(xOf(glance) - x, zOf(glance) - z) - forward)
      root.rotation.order = 'YXZ'
      const greeting = peer !== undefined && joy > 0 && strength < 4
      const peerAngle = greeting ? Math.atan2(xOf(peer) - x, zOf(peer) - z) : 0
      const faceAngle = winner || isPicked ? forward : facing
      const turn = faceAngle + 0.14 * sin(t * 1.47 + seed) + look * 0.23
      root.rotation.y =
        turn + Math.atan2(sin(peerAngle - turn), cos(peerAngle - turn)) * smooth(joy * 2) * +greeting
      root.rotation.x = twist
      torso.rotation.x = -viewAngle * 0.62 + 0.057 * sin(beat) - startled * 0.3 + 0.32 * doze
      // Rotate the face about the belly, keeping the feet over the intersection.
      torso.position.z = -Math.sin(torso.rotation.x) * 0.365
      torso.position.y = 0.37 * (1 - Math.cos(torso.rotation.x))
      torso.rotation.z =
        0.048 * cos(beat) + 0.16 * jump * sin(t * 9 + seed) + 0.24 * scratch + 0.087 * doze
      const squash = b >= 0 && b < 0.3 ? Math.cos(b * 24) * 0.35 * Math.exp(-10 * b) : 0
      const breath = sin(beat) * 0.04 + charge * 0.06 + (strength >= 4 ? 0.05 * sin(t * 7) : 0)
      torso.scale.set(1 + 1.1 * squash - breath * 0.32, 1 + breath - squash, 1 + squash)
      const blink = 1 - 0.96 * Math.pow(Math.max(0, cos(t * 1.97 + seed)), 115)
      for (let j = 0; j < 2; j++) {
        const d = j ? 1 : -1
        eyes[j].scale.y = (1 - 0.937 * doze) * blink * (1 + 0.4 * startled + 0.17 * +isPicked)
        ears[j].rotation.z =
          -d * (0.18 + 0.11 * sin(beat + j) + 0.89 * startled + 0.14 * jump * cos(t * 13))
        ears[j].rotation.x = 0.13 * sin(beat * 1.6 + j) + 0.37 * startled
        brows[j].rotation.z =
          d * (strength >= 4 ? 0.62 : strength === 3 ? 0.32 : 0.09) - d * 0.68 * startled
        arms[j].rotation.z =
          d *
          (0.15 +
            0.19 * cos(beat) +
            1.51 * jump +
            0.19 * sin(j + beat * 3) * jump +
            (strength >= 2 ? 0.85 : 0))
        arms[j].position.x = d * (0.35 + (strength >= 2 ? 0.049 : 0))
        arms[j].position.y = 0.348 + (strength >= 2 ? 0.046 + 0.019 * sin(t * 5) : 0)
        arms[j].position.z = 0.046
        if (!greeting && strength >= 2) {
          arms[j].position.x = d * (0.407 + 0.019 * sin(t * 4))
          arms[j].position.z = 0.026
          arms[j].position.y += 0.042 * sin(t * 5)
        }
        if (isPicked && j === 1) {
          arms[j].position.y = 0.51 + 0.079 * cos(t * 17)
          arms[j].position.z = 0.134
        }
        if (greeting) {
          const reach = smooth(joy * 2)
          arms[j].position.x -= d * 0.191 * reach
          arms[j].position.z += 0.39 * reach
          arms[j].position.y += 0.053 * reach
        }
        if (j === 1 && scratch) {
          arms[j].position.y += scratch * (0.21 + 0.052 * sin(t * 22))
          arms[j].rotation.z += scratch * 1.7
          ears[j].rotation.z -= scratch * 0.52
        }
        feet[j].position.z = 0.13 + sin(beat * 1.7 + j * PI) * (0.029 + jump * 0.09)
      }
      mouth.scale.y = (startled > 0.25 ? -1 : 1) * (1 + 2.5 * jump)
      this.crowds[stone.side].pose(rig)
    }
    this.crowds[1].end()
    this.crowds[2].end()
  }
}

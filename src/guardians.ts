import * as T from 'three'
import { PI, glow, group, smooth, clamp } from './art'
import { model, part } from './models'
const { sin, cos } = Math

// The bronze inlay, jade belly and ink hull all share the same moving skeleton.
// Bind by X in the sculpt's rest pose. Separate bone origins avoid stepping at the curls.
function bind(body: T.Object3D) {
  const count = 30,
    first = -4.2,
    step = 9.24 / count
  const bones = Array.from({ length: count + 1 }, (_, i) => {
    const b = new T.Bone()
    b.name = 'Spine' + i
    b.position.x = first + i * step
    body.add(b)
    return b
  })
  body.updateWorldMatrix(true, true)
  const skeleton = new T.Skeleton(bones)
  for (const name of ['DragonSilk', 'GiltBack', 'WaveCrest']) {
    const old = part(body, name) as T.Mesh
    const g = old.geometry.clone()
    const a = g.attributes.position
    const joints = new Uint16Array(a.count * 4),
      weights = new Float32Array(a.count * 4)
    for (let i = 0; i < a.count; i++) {
      const t = clamp((a.getX(i) - first) / step, 0, count - 0.0001)
      const k = Math.floor(t)
      joints[i * 4] = k
      joints[i * 4 + 1] = k + 1
      weights[i * 4] = 1 - (t - k)
      weights[i * 4 + 1] = t - k
    }
    g.setAttribute('skinIndex', new T.BufferAttribute(joints, 4))
    g.setAttribute('skinWeight', new T.BufferAttribute(weights, 4))
    const skin = new T.SkinnedMesh(g, old.material)
    skin.name = name
    skin.frustumCulled = false
    body.add(skin)
    skin.bind(skeleton, new T.Matrix4())
    old.removeFromParent()
  }
  for (const name of ['XHead', 'ForeL', 'ForeR', 'HindL', 'HindR', 'TailFlame']) {
    const node = part(body, name)
    bones[clamp(Math.round((node.position.x - first) / step), 0, count)].attach(node)
  }
  return bones
}

export class Dragon {
  root: T.Object3D
  head: T.Object3D
  jaw: T.Object3D
  tail: T.Object3D
  legs: T.Object3D[]
  whiskers: T.Object3D[]
  bones: T.Bone[]
  source: T.Object3D
  constructor(stage: T.Object3D) {
    this.root = model('guardians', 'Xuanlan')
    this.bones = bind(this.root)
    stage.add(this.root)
    this.root.traverse((o) => {
      o.castShadow = false
      o.receiveShadow = false
    })
    this.head = part(this.root, 'XHead')
    this.jaw = part(this.head, 'DragonJaw')
    this.tail = part(this.root, 'TailFlame')
    this.legs = ['ForeL', 'ForeR', 'HindL', 'HindR'].map((name) => part(this.root, name))
    this.whiskers = ['L', 'R'].map((s) => part(this.head, 'Whisker' + s))
    this.source = group(this.head, 0, -0.36, 1.36)
    for (const s of [-1, 1]) glow(this.head, '#42f9ce', 0.53, s * 0.496, 0.252, 0.794, 0.134)
    glow(this.head, '#2cffce', 0.73, 0, 0.539, 0.836, 0.329)
    glow(this.tail, '#40f9db', 2.36, 0.785, 0.497, 0, 0.34)
  }
  update(t: number) {
    const u = t - 0.83
    this.root.visible = u >= 0 && t < 5.58
    if (!this.root.visible) return
    const lift = smooth(u * 1.211),
      depart = smooth((t - 3.894) * 0.626),
      strike = sin(PI * smooth((t - 1.73) / 0.822))
    this.root.scale.setScalar(0.001 + 0.941 * lift * (1 - depart))
    this.root.position.set(
      (1 - lift) * 1.7 - 0.416 * (t - 2.61) - 4.42 * depart,
      0.762 + 3.04 * lift + 0.181 * sin(t * 3.046) - strike * 0.31 + 9.708 * depart,
      -3.317 + 0.834 * sin(1.714 * t + 1.31) - 2.16 * depart,
    )
    this.root.rotation.set(
      0.044 * sin(u * 2.7),
      0.152 * sin(2.21 * u) - 0.63 * depart,
      -0.177 * (1 - lift) - 0.519 * depart,
    )
    for (let i = 0; i < this.bones.length; i++) {
      const b = this.bones[i]
      const a = u * 3.14 - i * 0.264
      const amount = 0.216 + i * 0.0084
      b.position.y = amount * sin(a)
      b.position.z = 0.494 * cos(0.73 * a)
      b.rotation.set(0.096 * sin(1.23 * a), -0.211 * sin(0.73 * a), -0.79 * amount * cos(a))
    }
    this.head.rotation.order = 'YXZ'
    this.head.rotation.set(
      0.171 + 0.381 * strike + 0.11 * sin(u * 3.17),
      -0.638 + 0.281 * sin(u * 2.097),
      -0.084 + 0.072 * cos(u * 2.3),
    )
    this.jaw.rotation.x = 0.066 + 0.437 * strike + 0.156 * Math.max(0, sin(u * 3))
    this.whiskers.forEach(
      (w, i) => (w.rotation.z = (i ? 1 : -1) * (0.089 * sin(u * 4.369 + i) + strike * 0.158)),
    )
    this.tail.rotation.z = 0.323 * sin(u * 4.214 + 0.71)
    this.legs.forEach((leg, i) => {
      const d = i % 2 ? 1 : -1
      const phase = u * 3.21 + PI * (i % 2) + 0.512 * i
      leg.rotation.x = d * (0.174 + 0.29 * sin(phase))
      leg.rotation.z = 0.388 * cos(phase) - (i < 2 ? 0.436 * strike : 0)
    })
  }
}

export class Phoenix {
  root: T.Object3D
  wings: T.Object3D[][]
  streamers: T.Object3D[]
  head: T.Object3D
  source: T.Object3D
  constructor(stage: T.Object3D) {
    this.root = model('guardians', 'Xiyu')
    stage.add(this.root)
    this.root.traverse((o) => {
      o.castShadow = false
      o.receiveShadow = false
    })
    this.wings = ['L', 'R'].map((s) => ['Shoulder', 'Elbow', 'Wrist'].map((n) => part(this.root, n + s)))
    this.streamers = Array.from({ length: 5 }, (_, i) => part(this.root, 'Train' + i))
    this.head = part(this.root, 'Crown')
    this.source = group(this.root, 0, 0.22, 0.964)
    glow(this.source, '#ffba54', 2.405, 0, 0, 0, 0.46)
    for (const s of [-1, 1]) glow(this.root, '#FFAB22', 2.14, s * 0.867, 0.929, 0.754, 0.246)
    glow(this.head, '#ff7841', 2.358, 0, 0.572, -0.436, 0.37)
  }
  update(t: number) {
    const u = t - 0.819
    this.root.visible = u >= 0 && t < 5.58
    if (!this.root.visible) return
    const lift = smooth(u * 1.11),
      depart = smooth((t - 4.06) * 0.654)
    const flap = 4.3 * u - 2.83
    this.root.scale.setScalar(0.001 + 0.839 * lift * (1 - depart))
    this.root.position.set(
      0.284 * sin(1.9 * u),
      1.084 + 3.286 * lift - 0.206 * cos(flap) + 10.867 * depart,
      -3.38 + 0.59 * cos(1.373 * u),
    )
    this.root.rotation.set(
      -0.043 + 0.109 * sin(flap),
      -0.226 * sin(1.947 * u) + 0.619 * depart,
      0.051 * sin(3 * u),
    )
    this.head.rotation.y = 0.97 + 0.235 * sin(1.723 * u)
    this.head.rotation.x = -0.187 + 0.134 * sin(2.347 * u)
    this.streamers.forEach((plume, i) => {
      plume.rotation.x = 0.195 * sin(flap * 0.73 + i * 0.47)
      plume.rotation.y = 0.108 * sin(3.53 * u + i * 0.59)
      plume.rotation.z = 0.043 * sin(3.32 * u) + 0.059 * (i - 2) * cos(2.57 * u)
    })
    this.wings.forEach(([root, elbow, wrist], i) => {
      const s = i ? 1 : -1
      root.rotation.z = s * (0.021 + 0.179 * sin(flap) - 0.931 * (1 - lift))
      root.rotation.y = s * (0.204 * cos(flap) + 0.617 * (1 - lift))
      elbow.rotation.z = s * (-0.062 + 0.139 * sin(flap - 0.657))
      wrist.rotation.z = s * (0.031 + 0.142 * sin(flap - 1.341))
      wrist.rotation.y = s * 0.268 * cos(flap - 0.82)
    })
  }
}

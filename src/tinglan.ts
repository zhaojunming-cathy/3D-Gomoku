import * as T from 'three'
import { clamp, contact, group, smooth, V } from './art'
import { model, part } from './models'
import { tintable } from './dyes'

const { sin, cos } = Math

export class Tinglan {
  root: T.Group
  head: T.Object3D
  held: T.Object3D
  hold: (side: number) => void
  coat: T.Object3D
  hand: T.Object3D
  hair: T.Object3D[]
  pins: T.Object3D[]
  drops: T.Object3D[]
  eyes: T.Object3D[]
  look = new V()
  action = -10
  tapped = -10
  constructor(scene: T.Scene) {
    this.root = group(scene, -3.43, -1.77, 10.64)
    this.root.rotation.y = 2.8
    this.root.scale.setScalar(1.085)
    contact(this.root, 0, 0.057, 0, 5.75, 4.19)
    const sculpt = model('cast', 'Tinglan')
    this.root.add(sculpt)
    this.head = part(sculpt, 'TinglanHead')
    this.held = part(sculpt, 'HeldInk')
    const paint = tintable(this.held as T.Mesh)
    this.hold = (side) => paint(side === 1 ? undefined : (c) => c.setHex(0xffefd7))
    this.coat = part(sculpt, 'Coat')
    this.hand = part(sculpt, 'PlayingArm')
    this.hair = ['L', 'R'].map((s) => part(sculpt, 'HairLock' + s))
    this.pins = [0, 1].map((i) => part(sculpt, 'PinTassel' + i))
    this.drops = ['L', 'R'].map((s) => part(sculpt, 'JadeDrop' + s))
    this.eyes = ['L', 'R'].map((s) => part(sculpt, 'TinglanEye' + s))
    this.hand.attach(this.held)
  }
  update(t: number, dt: number, target: T.Vector3, lost: boolean) {
    const u = t - this.action
    const cast = smooth(u * 6) * (1 - smooth((u - 0.24) * 1.84))
    const nod = smooth((t - this.tapped) * 5) * (1 - smooth((t - this.tapped - 0.44) * 1.7))
    const local = this.root.worldToLocal(target.clone())
    const gaze = new V(
      clamp(Math.atan2(local.x, local.z), -0.51, 0.51),
      clamp(Math.atan2(4.6 - local.y, Math.hypot(local.x, local.z)), -0.44, 0.34),
      0,
    )
    this.look.lerp(gaze, 1 - Math.exp(-dt * 5.1))
    const breath = sin(t * 2.28)
    this.coat.rotation.x = 0.012 * breath + 0.069 * cast
    this.coat.position.y = 1.86 + breath * 0.021
    this.head.position.x = 0.058 + 0.069 * (1 - cast) - 0.048 * nod
    this.head.rotation.set(
      0.67 * this.look.y + 0.032 * breath + 0.115 * nod - 0.136 * cast,
      0.78 * this.look.x - 0.1 * cast,
      -0.093 + 0.026 * sin(t * 1.38) + 0.18 * nod + (lost ? -0.12 : 0),
    )
    this.hand.rotation.x = 0.052 * sin(t * 1.97) + cast * 1.03
    this.hand.rotation.z = 0.032 * breath - 0.127 * cast
    this.held.scale.setScalar(smooth((u - 0.77) * 2.67))
    const blink = 1 - 0.935 * Math.pow(Math.max(0, cos(1.68 * t + 1.14)), 111)
    for (let i = 0; i < 2; i++) {
      const swing = 0.065 * sin(2.63 * t - 0.69 * i) + 0.227 * cast * sin(u * 10.2 - i * 0.41)
      this.pins[i].rotation.z = -this.head.rotation.z + swing
      this.pins[i].rotation.x = -0.72 * this.head.rotation.x + 0.084 * cos(t * 2.61 - i)
      this.drops[i].rotation.z = -0.72 * this.head.rotation.z + swing * 0.67
      this.hair[i].rotation.z = 0.085 * sin(2.28 * t + i) - cast * 0.134
      this.hair[i].rotation.x = 0.09 * sin(t * 1.94 + i) - 0.22 * cast
      this.eyes[i].scale.y = blink * (1 - 0.87 * nod)
    }
  }
}

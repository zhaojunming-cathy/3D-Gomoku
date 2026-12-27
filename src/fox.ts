import * as T from 'three'
import { V, PI, group, orb, plume, lit, contact, clamp, smooth, glow } from './art'
import { part, model } from './models'
import { foxDyes } from './dyes'
const { sin, cos } = Math
export class Fox {
  root: T.Object3D
  body: T.Object3D
  head: T.Object3D
  tail: T.Object3D
  ears: T.Object3D[] = []
  arms: T.Object3D[] = []
  eyes: T.Object3D[] = []
  brows: T.Object3D[] = []
  mouth: T.Object3D
  bell: T.Object3D
  tip: T.Object3D
  gaze = new V()
  scarf: T.Object3D
  action = -20
  tapped = -20
  worried = -20
  happy = -20
  dizzy = -20
  stars: T.Object3D
  sweat: T.Object3D
  thinking = false
  dress: (index: number) => void
  private tempo = 1
  private tilt = 0
  constructor(scene: T.Object3D) {
    const root = (this.root = group(scene, 3.8, -1.78, -10.15))
    root.scale.setScalar(1.27)
    root.rotation.y = -0.34
    contact(root, 0, 0.025, 0, 4.1, 3.8)
    const sculpt = model('cast', 'Afei')
    const color = foxDyes(sculpt)
    this.dress = (index) => {
      this.tempo = [1, 0.85, 1.26, 0.74, 0.67][index]
      this.tilt = [0, 0.045, -0.061, -0.024, 0.062][index]
      color(index)
    }
    root.add(sculpt)
    const get = (name: string) => part(sculpt, name)
    const pair = (name: string) => [get(name + 'L'), get(name + 'R')]
    const head = (this.head = get('FoxHead'))
    this.body = get('FoxBody')
    this.ears = pair('FoxEar')
    this.arms = pair('FoxArm')
    this.eyes = pair('FoxEye')
    this.brows = pair('FoxBrow')
    this.tail = get('FoxTail')
    this.tip = get('TailTip')
    this.scarf = get('ScarfEnd')
    this.bell = get('Bell')
    this.mouth = get('FoxSmile')
    this.stars = group(head, 0, 2.44, 0)
    for (let i = 0; i < 4; i++) {
      const a = i * PI * 0.5
      const star = group(this.stars, 1.44 * cos(a), sin(a) * 0.16, 1.44 * sin(a))
      orb(star, lit('#fff087'), 0, 0, 0, 0.082, 0.294, 0.077, 2)
      orb(star, lit('#fff087'), 0, 0, 0, 0.226, 0.081, 0.077, 2)
      glow(star, '#ffbf57', 1.39, 0, 0, 0, 0.76)
    }
    this.sweat = group(head, 1.32, 0.91, 0.84)
    plume(
      this.sweat,
      lit('#6de5ff'),
      [new V(0, -0.21, 0), new V(0, -0.06, 0), new V(0, 0.25, 0)],
      [0.003, 0.147, 0.002],
      1,
    )
    orb(this.sweat, lit('#ffffff'), -0.042, -0.03, 0.118, 0.033, 0.053, 0.025, 0)
  }
  update(t: number, delta: number, target: T.Vector3) {
    const { head, body, tail, arms, ears, brows, eyes } = this
    const pet = clamp(1 - (t - this.tapped) / 1.36),
      panic = clamp(1 - (t - this.worried) / 2.7),
      joy = clamp(1 - (t - this.happy) / 2.75)
    const think = +this.thinking,
      throwing = smooth((t - this.action + 0.36) / 0.3) * (1 - smooth((t - this.action - 0.19) / 0.41))
    const dizzy = smooth((t - this.dizzy) * 3.6) * (1 - smooth((t - this.dizzy - 2.25) * 2))
    this.stars.visible = dizzy > 0
    this.stars.rotation.y = t * 3.46
    this.stars.scale.setScalar(dizzy)
    this.sweat.visible = panic > 0.09 && !dizzy
    this.sweat.position.y = 0.23 + panic * 0.6
    this.sweat.scale.setScalar(smooth(panic * 2))
    const idle = t * this.tempo
    const h = sin(idle * 2.46),
      bob = (joy + 0.36 * pet) * Math.abs(sin(t * 6))
    body.position.y = 0.033 * h + 0.37 * bob
    body.rotation.x = 0.045 * think + 0.085 * throwing
    const direction = Math.atan2(target.x - 3.8, target.z + 10)
    this.gaze.lerp(
      new V(
        clamp(direction + 0.34, -0.59, 0.62),
        clamp(0.18 - target.z * 0.021 - target.y * 0.106, -0.6, 0.42),
        0,
      ),
      1 - Math.exp(-6 * delta),
    )
    head.rotation.y = this.gaze.x * (1 - pet) + 0.042 * sin(idle * 1.8) + think * 0.16 * sin(t * 4)
    head.rotation.x = this.gaze.y + 0.027 * h - 0.46 * pet + panic * 0.18 - joy * 0.38 - 0.23 * throwing
    head.rotation.z =
      this.tilt +
      0.05 * sin(idle * 1.12) +
      0.2 * think +
      0.19 * pet +
      0.14 * panic +
      0.2 * dizzy * sin(t * 7)
    tail.rotation.z = 0.11 + 0.095 * sin(idle * 2) + 0.21 * joy * sin(t * 8) - 0.13 * panic
    tail.rotation.y = 0.21 * sin(idle * 1.49) + 0.13 * joy * cos(t * 9)
    this.scarf.rotation.z = 0.06 * sin(t * 2.5) + 0.16 * joy
    this.tip.rotation.z = 0.102 * cos(idle * 2) + 0.14 * pet
    this.bell.rotation.z = 0.18 * sin(2.46 * idle) + 0.3 * sin(t * 12) * (pet + joy + throwing)
    this.mouth.scale.y = 0.4 + panic * 1.4 + joy + think * 0.21
    const blink = Math.max(0.066, 1 - Math.pow(Math.max(0, cos(t * 1.98 + 0.4 * sin(t * 2.4))), 120))
    for (let i = 0; i < 2; i++) {
      const s = i === 0 ? -1 : 1
      ears[i].rotation.z =
        -s *
        (0.075 +
          0.059 * sin(3 * idle + i) +
          0.69 * panic +
          0.29 * pet +
          0.14 * Math.pow(Math.max(0, sin(t * 4 + i)), 20))
      ears[i].rotation.x = 0.1 + 0.18 * sin(t * 1.91 + i) - 0.31 * think
      brows[i].rotation.z = s * (0.144 + think * 0.21 - panic * 0.55)
      eyes[i].scale.y = (1 - 0.9 * dizzy) * blink * (1 - pet * 0.87 + panic * 0.25)
      arms[i].rotation.x =
        -0.045 - 0.037 * h - 1.14 * joy - 0.64 * panic - (i ? 0 : 1.67 * throwing + 1.76 * think)
      arms[i].rotation.z = s * (0.05 + 0.66 * joy + 0.22 * panic + 0.18 * pet) - (i ? 0 : 0.36 * think)
    }
  }
}

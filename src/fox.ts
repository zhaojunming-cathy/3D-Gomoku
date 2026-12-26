import * as T from 'three'
import {
  V,
  PI,
  group,
  orb,
  plume,
  bake,
  gold,
  hoop,
  curve,
  lit,
  shadows,
  contact,
  clamp,
  smooth,
  glow,
} from './art'

const ginger = '#ed702b',
  light = '#ff9d45',
  cream = '#fff1cf',
  ink = '#3b1d25',
  cuff = '#772e28'
const { sin, cos } = Math
export class Fox {
  root: T.Group
  body: T.Group
  head: T.Group
  tail: T.Group
  ears: T.Group[] = []
  arms: T.Group[] = []
  eyes: T.Group[] = []
  brows: T.Group[] = []
  mouth: T.Group
  bell: T.Group
  tip: T.Group
  gaze = new V()
  action = -20
  tapped = -20
  worried = -20
  happy = -20
  dizzy = -20
  stars: T.Group
  sweat: T.Group
  thinking = false
  constructor(scene: T.Object3D) {
    const root = (this.root = group(scene, 3.8, -1.78, -10.15))
    root.scale.setScalar(1.27)
    root.rotation.y = -0.34
    contact(root, 0, 0.025, 0, 4.1, 3.8)
    const body = (this.body = group(root))
    const base = group(body)
    orb(base, ginger, 0, 1.48, 0, 1.19, 1.53, 0.99)
    orb(base, cream, 0, 1.6, 0.56, 0.83, 1.18, 0.64)
    for (const s of [-1, 1]) {
      orb(base, ginger, s * 0.86, 0.71, 0, 0.57, 0.7, 0.68)
      orb(base, cuff, s * 0.82, 0.255, 0.73, 0.42, 0.24, 0.55)
      orb(base, cream, s * 0.81, 0.244, 0.98, 0.39, 0.236, 0.38)
      for (let j = 0; j < 3; j++)
        orb(base, '#f8bb8e', s * 0.81 + (j - 1) * 0.17, 0.28, 1.31, 0.061, 0.09, 0.054, 0)
      plume(
        base,
        cream,
        [new V(s * 0.23, 1.53, 0.78), new V(s * 0.72, 1.92, 0.74), new V(s * 1.16, 2.4, 0.4)],
        [0.04, 0.32, 0.01],
      )
      const arm = group(body, s * 0.79, 1.98, 0.63)
      orb(arm, ginger, 0, -0.48, 0, 0.326, 0.73, 0.34)
      orb(arm, cuff, 0, -1.02, 0.08, 0.294, 0.4, 0.32)
      orb(arm, cream, 0, -1.33, 0.2, 0.345, 0.27, 0.38)
      orb(arm, '#f9988b', 0, -1.54, 0.2, 0.157, 0.062, 0.149, 0)
      for (let j = -1; j <= 1; j++) orb(arm, '#e98a68', j * 0.154, -1.52, 0.402, 0.063, 0.07, 0.064, 0)
      hoop(arm, gold, 0, -0.86, 0, 0.293, 0.04)
      this.arms.push(bake(arm))
    }
    bake(base)
    const band = group(body, 0, 2.28, 0)
    hoop(band, '#b92726', 0, 0, 0, 1, 0.166).scale.set(1.05, 0.98, 1.32)
    hoop(band, gold, 0, -0.116, 0, 1, 0.042)
    this.bell = group(body, 0, 2.21, 1.14)
    const bell = this.bell
    orb(bell, gold, 0, -0.21, 0.11, 0.267)
    hoop(bell, gold, 0, -0.2, 0.11, 0.27, 0.036)
    orb(bell, ink, 0, -0.297, 0.36, 0.044, 0.078, 0.025, 0)
    curve(bell, gold, [new V(-0.09, -0.09, 0.1), new V(0, 0.14, 0.12), new V(0.09, -0.09, 0.1)], 0.034)
    bake(bell, false)
    this.tail = group(root, 0.4, 0.56, -0.3)
    const tail = this.tail
    plume(
      tail,
      ginger,
      [
        new V(0, 0, -0.2),
        new V(0.6, 0.06, -0.75),
        new V(1.87, 0.24, -0.97),
        new V(2.84, 0.99, -0.95),
        new V(3.15, 1.65, -0.68),
      ],
      [0.25, 0.5, 0.77, 0.84, 0.51],
      1,
      24,
    )
    this.tip = group(tail, 2.89, 1.13, -0.89)
    plume(
      this.tip,
      cream,
      [
        new V(-0.25, -0.41, 0),
        new V(0.18, 0.21, 0.14),
        new V(0.31, 1.23, 0.35),
        new V(0.12, 1.92, 0.35),
        new V(0.32, 2.24, 0.3),
      ],
      [0.015, 0.79, 0.535, 0.174, 0.004],
      1,
      24,
    )
    plume(
      this.tip,
      cream,
      [new V(0, 0.2, 0.25), new V(-0.22, 1, 0.46), new V(-0.5, 1.48, 0.2)],
      [0.18, 0.37, 0.002],
    )
    const head = (this.head = group(body, 0, 3.46, 0.2))
    const skull = group(head)
    orb(skull, ginger, 0, 0, 0, 1.55, 1.27, 1.26)
    orb(skull, cream, 0, -0.49, 0.13, 1.41, 0.75, 1.16)
    for (const s of [-1, 1]) {
      const ear = group(head, s * 0.98, 0.69, -0.1)
      this.ears.push(ear)
      const p = [
        new V(-s * 0.06, -0.41, 0),
        new V(s * 0.09, 0.35, 0),
        new V(s * 0.42, 1.26, -0.09),
        new V(s * 0.48, 1.6, -0.04),
      ]
      plume(ear, ginger, p, [0.34, 0.634, 0.237, 0.006], 0.63, 20)
      plume(
        ear,
        ink,
        [new V(s * 0.275, 0.97, -0.08), new V(s * 0.42, 1.29, -0.08), new V(s * 0.481, 1.615, -0.04)],
        [0.29, 0.244, 0.004],
        0.66,
        20,
      )
      plume(
        ear,
        '#ffb19d',
        [new V(0, 0.04, 0.24), new V(s * 0.15, 0.42, 0.355), new V(s * 0.39, 1.29, 0.071)],
        [0.12, 0.39, 0.014],
        0.39,
        18,
      )
      plume(
        ear,
        cream,
        [new V(0, 0.05, 0.31), new V(s * 0.01, 0.28, 0.5), new V(-s * 0.1, 0.69, 0.43)],
        [0.17, 0.23, 0.006],
        0.57,
      )
      bake(ear)
      for (let j = 0; j < 2; j++) {
        const h = -0.501 + 0.198 * j
        plume(
          skull,
          cream,
          [
            new V(s * 0.4, h, 0.48),
            new V(s * 1.09, h - 0.065, 0.59),
            new V(s * (1.68 + j * 0.18), h + 0.24, 0.32),
          ],
          [0.43, 0.5, 0.006],
          0.97,
        )
      }
      orb(skull, cream, s * 0.313, -0.499, 1.027, 0.591, 0.387, 0.467)
      orb(skull, '#ffb49a', s * 1.035, -0.331, 0.99, 0.253, 0.105, 0.072).rotation.y = s * 0.51
      for (let j = 0; j < 2; j++) {
        const x = 1.036 + 0.14 * j
        orb(
          skull,
          '#d44629',
          s * x,
          0.043 + j * 0.09,
          0.932 - 0.146 * j,
          0.066,
          0.194 - j * 0.04,
          0.05,
        ).rotation.z = -s * 0.82
      }
      const eye = group(head, s * 0.636, 0.034, 1.149)
      eye.rotation.y = s * 0.324
      this.eyes.push(eye)
      orb(eye, ink, 0, 0, 0, 0.252, 0.32, 0.126)
      orb(eye, '#bc581c', 0, -0.055, 0.048, 0.208, 0.239, 0.093)
      orb(eye, '#28151d', 0, 0.026, 0.098, 0.163, 0.218, 0.074)
      orb(eye, lit('#fffdf6'), -0.066, 0.112, 0.168, 0.066, 0.078, 0.026, 0)
      orb(eye, lit('#fff5be'), 0.065, -0.126, 0.143, 0.032, 0.032, 0.021, 0)
      bake(eye)
      const brow = group(head, s * 0.63, 0.456, 1.044)
      orb(brow, cream, 0, 0, 0, 0.189, 0.087, 0.055).rotation.y = s * 0.4
      this.brows.push(brow)
    }
    orb(skull, ink, 0, -0.405, 1.513, 0.167, 0.112, 0.096)
    orb(skull, '#ffdfc3', -0.046, -0.354, 1.586, 0.046, 0.025, 0.012, 0)
    this.mouth = group(head, 0, -0.624, 1.475)
    curve(
      this.mouth,
      ink,
      [
        new V(-0.2, 0.079, 0),
        new V(-0.098, 0, 0),
        new V(0, 0.06, 0),
        new V(0.098, 0, 0),
        new V(0.2, 0.079, 0),
      ],
      0.022,
    )
    orb(this.mouth, ink, 0, 0.012, -0.02, 0.088, 0.084, 0.031, 0)
    orb(this.mouth, '#ff8676', 0, -0.021, 0.01, 0.056, 0.034, 0.013, 0)
    // A cinnabar flame and two cream brow tufts
    const jewel = orb(skull, '#aa2922', 0, 0.59, 1.12, 0.139, 0.255, 0.065)
    jewel.rotation.x = -0.4
    orb(skull, lit('#ffe083'), 0, 0.576, 1.191, 0.061, 0.113, 0.048)
    for (let i = 0; i < 3; i++)
      plume(
        skull,
        i === 1 ? light : ginger,
        [
          new V(-0.3 + i * 0.22, 1, 0.06),
          new V(-0.27 + i * 0.26, 1.2, 0.16),
          new V(-0.54 + i * 0.316, 1.5 - (i === 1 ? -0.13 : 0.13), 0.04),
        ],
        [0.22, 0.19, 0.005],
        0.63,
      )
    bake(skull)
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
    shadows(root)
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
    const h = sin(t * 2.46),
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
    head.rotation.y = this.gaze.x * (1 - pet) + 0.042 * sin(t * 1.8) + think * 0.16 * sin(t * 4)
    head.rotation.x = this.gaze.y + 0.027 * h - 0.46 * pet + panic * 0.18 - joy * 0.38 - 0.23 * throwing
    head.rotation.z =
      0.05 * sin(t * 1.12) + 0.2 * think + 0.19 * pet + 0.14 * panic + 0.2 * dizzy * sin(t * 7)
    tail.rotation.z = 0.11 + 0.095 * sin(t * 2) + 0.21 * joy * sin(t * 8) - 0.13 * panic
    tail.rotation.y = 0.21 * sin(t * 1.49) + 0.13 * joy * cos(t * 9)
    this.tip.rotation.z = 0.19 * cos(t * 2) + 0.14 * pet
    this.bell.rotation.z = 0.18 * sin(2.46 * t) + 0.3 * sin(t * 12) * (pet + joy + throwing)
    this.mouth.scale.y = 0.4 + panic * 1.4 + joy + think * 0.21
    const blink = Math.max(0.066, 1 - Math.pow(Math.max(0, cos(t * 1.98 + 0.4 * sin(t * 2.4))), 120))
    for (let i = 0; i < 2; i++) {
      const s = i === 0 ? -1 : 1
      ears[i].rotation.z =
        -s *
        (0.075 +
          0.059 * sin(3 * t + i) +
          0.69 * panic +
          0.29 * pet +
          0.14 * Math.pow(Math.max(0, sin(t * 4 + i)), 20))
      ears[i].rotation.x = 0.1 + 0.18 * sin(t * 1.91 + i) - 0.31 * think
      brows[i].rotation.z = s * (0.144 + think * 0.21 - panic * 0.55)
      eyes[i].scale.y = (1 - 0.9 * dizzy) * blink * (1 - pet * 0.87 + panic * 0.25)
      arms[i].rotation.x =
        -0.19 - 0.057 * h - 1.14 * joy - 0.64 * panic - (i ? 0 : 1.67 * throwing + 1.14 * think)
      arms[i].rotation.z = s * (0.05 + 0.66 * joy + 0.22 * panic + 0.18 * pet)
    }
  }
}

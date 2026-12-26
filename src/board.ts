import * as T from 'three'
import {
  V,
  group,
  box,
  mesh,
  texture,
  rng,
  TAU,
  PI,
  gold,
  shadows,
  bake,
  contact,
  curve,
  orb,
  color,
} from './art'
import { bowls } from './spirits'
export function makeBoard(scene: T.Object3D, props: T.Group) {
  const board = group(scene)
  const r = rng(491)
  const map = texture(2048, 2048, (c) => {
    const bg = c.createLinearGradient(0, 0, 512, 2048)
    bg.addColorStop(0, '#d29958')
    bg.addColorStop(0.29, '#edba72')
    bg.addColorStop(0.82, '#efbd78')
    bg.addColorStop(1, '#e0aa66')
    c.fillStyle = bg
    c.fillRect(0, 0, 2048, 2048)
    for (let j = 0; j < 2450; j++) {
      const v = r() * 2048,
        k = r() * 0.011 + 0.001,
        s = r() * 9 + 1
      c.strokeStyle =
        j % 3 === 0 ? 'rgba(255,241,163,' + r() * 0.16 + ')' : 'rgba(144,69,19,' + r() * 0.07 + ')'
      c.lineWidth = 0.25 + r() * 3
      c.beginPath()
      for (let i = -2; i < 2052; i += 14) {
        const y =
          v +
          s * Math.sin(i * k + v / 440) +
          Math.sin(i * 0.002 + v * 0.008) * 12 +
          Math.cos(i * 0.013 + v * 0.058) * 3
        c.lineTo(i, y)
      }
      c.stroke()
    }
    const edge = c.createRadialGradient(1024, 1024, 520, 1024, 1024, 1450)
    edge.addColorStop(0, '#99340b00')
    edge.addColorStop(1, '#76300b36')
    c.fillStyle = edge
    c.fillRect(0, 0, 2048, 2048)
    c.translate(1024, 1024)
    c.scale(2048 / 15.48, 2048 / 15.48)
    c.strokeStyle = '#724024'
    c.fillStyle = '#5a311e'
    c.lineWidth = 0.028
    for (let i = -7; i <= 7; i++) {
      c.beginPath()
      c.moveTo(i, -7)
      c.lineTo(i, 7)
      c.moveTo(-7, i)
      c.lineTo(7, i)
      c.stroke()
    }
    c.lineWidth = 0.045
    c.strokeRect(-7, -7, 14, 14)
    for (const [x, y] of [
      [-4, -4],
      [-4, 4],
      [0, 0],
      [4, -4],
      [4, 4],
    ]) {
      c.beginPath()
      c.arc(x, y, 0.088, 0, TAU)
      c.fill()
    }
    c.strokeStyle = '#9b5728'
    c.lineWidth = 0.022
    c.strokeRect(-7.52, -7.52, 15.04, 15.04)
    c.lineWidth = 0.036
    c.strokeRect(-7.59, -7.59, 15.18, 15.18)
    for (let i = 0; i < 4; i++) {
      c.rotate(PI / 2)
      c.save()
      c.translate(-7.36, -7.36)
      c.strokeStyle = '#905128'
      c.lineWidth = 0.038
      c.beginPath()
      c.moveTo(0, 0.96)
      c.lineTo(0, 0)
      c.lineTo(0.96, 0)
      c.stroke()
      for (let j = 0; j < 2; j++) {
        c.beginPath()
        c.moveTo(0.07, 0.57)
        c.lineTo(0.21, 0.57)
        c.lineTo(0.21, 0.35)
        c.lineTo(0.09, 0.35)
        c.lineTo(0.09, 0.09)
        c.lineTo(0.3, 0.09)
        c.stroke()
        c.transform(0, 1, 1, 0, 0, 0)
      }
      c.restore()
    }
  })
  const face = mesh(
    board,
    new T.PlaneGeometry(15.48, 15.48),
    new T.MeshPhongMaterial({ map, shininess: 18, specular: 0x15110b }),
  )
  face.rotation.x = -PI / 2
  face.receiveShadow = true
  const jade = color('#185053', 41),
    ochre = color('#683621', 30)
  const frame = group(board)
  for (const [y, w, h, mat, rad] of [
    [-0.3, 15.59, 0.58, ochre, 0.09],
    [-0.31, 15.99, 0.49, jade, 0.116],
    [-0.18, 15.73, 0.29, gold, 0.077],
    [-0.575, 15.86, 0.095, gold, 0.04],
    [-0.815, 15.66, 0.47, jade, 0.095],
    [-1.097, 15.88, 0.136, ochre, 0.049],
    [-1.2, 15.62, 0.14, gold, 0.05],
    [-1.326, 15.58, 0.22, jade, 0.064],
  ] as const)
    box(frame, mat, 0, y, 0, w, h, w, rad)
  for (let i = 0; i < 4; i++) {
    const rail = group(frame)
    rail.rotation.y = (i * PI) / 2
    box(rail, gold, 0, -0.34, 8, 0.69, 0.45, 0.076, 0.036)
    box(rail, jade, 0, -0.34, 8.055, 0.41, 0.29, 0.077, 0.024)
    orb(rail, gold, 0, -0.34, 8.097, 0.094, 0.094, 0.042, 0)
    for (const s of [-1, 1]) {
      const knot = group(rail, 7.784 * s, -0.029, 7.784)
      box(knot, gold, 0, 0, -0.45, 0.27, 0.137, 1.28, 0.065)
      box(knot, gold, -s * 0.45, 0, 0, 1.28, 0.137, 0.27, 0.065)
      orb(knot, jade, 0, 0.07, 0, 0.104, 0.045, 0.104, 0)
      for (let k = 0; k < 4; k++)
        box(rail, gold, s * (1.95 + k * 1.45), -0.816, 7.834, 0.218, 0.218, 0.042, 0.01).rotation.z =
          PI / 4
      curve(
        rail,
        gold,
        [
          new V(0.35 * s, -0.36, 8.014),
          new V(0.79 * s, -0.34, 8.014),
          new V(0.94 * s, -0.206, 8.014),
          new V(1.26 * s, -0.21, 8.014),
          new V(1.48 * s, -0.36, 8.014),
          new V(6.9 * s, -0.36, 8.014),
        ],
        0.025,
      )
    }
    box(rail, jade, 6.73, -1.47, 6.73, 1.56, 0.88, 1.56, 0.22)
    box(rail, gold, 6.73, -1.67, 6.73, 1.6, 0.132, 1.6, 0.055)
  }
  shadows(bake(frame, false))
  contact(board, 0, -1.739, 0, 25, 25)
  for (let k = 1; k <= 2; k++) {
    const { x, z } = bowls[k]
    const bowl = props.getObjectByName('Bowl')!.clone()
    bowl.position.set(x, -1.77, z)
    bowl.scale.setScalar(1.34)
    scene.add(bowl)
    contact(scene, x, -1.731, z, 4.47)
    const seeds = group(scene, x, -0.27, z)
    for (let j = 0; j < 20; j++) {
      const u = 2.4 * j,
        h = Math.sqrt(j / 22)
      const m = orb(
        seeds,
        k === 1 ? '#24263b' : '#fff6e3',
        Math.cos(u) * h,
        0.36 * (1 - h) + r() * 0.1,
        Math.sin(u) * h,
        0.292,
        0.17,
        0.296,
        0,
      )
      m.rotation.set(r() - 0.5, r(), r() - 0.5)
    }
    shadows(bake(seeds))
  }
  return board
}

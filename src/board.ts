import * as T from 'three'
import { group, mesh, texture, rng, TAU, PI, contact } from './art'
import { fixed } from './models'
import { bowls } from './spirits'
export function makeBoard(scene: T.Object3D) {
  const board = group(scene)
  board.name = 'Equipment'
  const table = group(board)
  table.name = 'GomokuBoard'
  const r = rng(491)
  const map = texture(2048, 2048, (c) => {
    const bg = c.createLinearGradient(0, 0, 512, 2048)
    bg.addColorStop(0, '#cf975f')
    bg.addColorStop(0.29, '#edbe85')
    bg.addColorStop(0.82, '#edbd83')
    bg.addColorStop(1, '#dfaa70')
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
    table,
    new T.PlaneGeometry(15.48, 15.48),
    new T.MeshPhongMaterial({ map, shininess: 22, specular: 0x0b0705 }),
  )
  face.rotation.x = -PI / 2
  face.receiveShadow = true
  table.add(fixed('equipment', 'Board'))
  contact(board, 0, -1.739, 0, 25, 25)
  for (let k = 1; k <= 2; k++) {
    const { x, z } = bowls[k]
    const tag = k === 1 ? 'Indigo' : 'Pearl'
    const jar = fixed('equipment', tag + 'Jar')
    jar.position.set(x, -1.783, z)
    const lid = fixed('equipment', tag + 'Lid')
    lid.position.set(x, -1.79, z + (k === 1 ? -2.72 : 2.72))
    board.add(jar, lid)
    contact(board, x, -1.745, z, 4.39)
    contact(board, x, -1.745, lid.position.z, 3.15)
  }
  return board
}

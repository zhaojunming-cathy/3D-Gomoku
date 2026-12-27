import * as T from 'three'
import { group, mesh, texture, PI, contact } from './art'
import { engrave } from './wood'
import { fixed } from './models'
import { bowls } from './spirits'
export function boardTexture(image?: ImageBitmap) {
  if (!image) return texture(2048, 2048, engrave)
  const map = new T.Texture(image)
  map.colorSpace = T.SRGBColorSpace
  map.anisotropy = 4
  map.flipY = false
  map.needsUpdate = true
  return map
}
export function makeBoard(scene: T.Object3D, map: T.Texture) {
  const board = group(scene)
  board.name = 'Equipment'
  const table = group(board)
  table.name = 'GomokuBoard'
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

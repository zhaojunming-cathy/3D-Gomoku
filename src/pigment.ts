import * as T from 'three'
import { mix, rng } from './art'

// A shared tile of faint pigment granulation. Sample in each sculpt's local
// coordinates so flecks stay on an ear or feather when it moves or bends.
const finishes = new Set([
  'Clay',
  'Silk',
  'Hair',
  'Leaf',
  'Glaze',
  'Brass',
  'Ink glaze',
  'Lunar porcelain',
  'Paws',
  'Satin brass',
])
function makePigment() {
  const r = rng(64841)
  const dim = 384
  const pixels = new Uint8Array(dim * dim * 4)
  const layer = (n: number) => {
    const grid = Float32Array.from({ length: n * n }, () => r() - 0.5)
    return (u: number, v: number) => {
      const x = (u + 2) * n,
        y = (v + 2) * n
      const i = Math.floor(x),
        j = Math.floor(y)
      const a = i % n,
        b = (i + 1) % n,
        c = (j % n) * n,
        d = ((j + 1) % n) * n
      return mix(mix(grid[a + c], grid[b + c], x - i), mix(grid[a + d], grid[b + d], x - i), y - j)
    }
  }
  const wash = layer(14),
    strokes = layer(54),
    dots = layer(177)
  for (let y = 0; y < dim; y++)
    for (let x = 0; x < dim; x++) {
      const u = x / dim,
        v = y / dim
      const cloud = wash(u, v)
      const brush = strokes(u, v + 0.026 * cloud)
      const grain = dots(u, v) + 0.7 * (r() - 0.5)
      const amount = 20 * cloud + 22 * brush + 27 * grain - (r() < 0.006 ? 31 : 0)
      const k = (y * dim + x) * 4
      pixels[k] = Math.min(255, 231 + amount * 0.925)
      pixels[k + 1] = Math.min(255, 231 + amount)
      pixels[k + 2] = Math.min(255, 230 + amount * 1.073)
      pixels[k + 3] = 255
    }
  const map = new T.DataTexture(pixels, dim, dim)
  map.wrapS = map.wrapT = T.RepeatWrapping
  map.minFilter = T.LinearMipmapLinearFilter
  map.magFilter = T.LinearFilter
  map.generateMipmaps = true
  map.needsUpdate = true
  return map
}
const pigment = makePigment()
export function applyPigment(mesh: T.Mesh<T.BufferGeometry, T.MeshStandardMaterial>) {
  const mat = mesh.material,
    g = mesh.geometry
  if (!finishes.has(mat.name)) return
  if (!mat.map) {
    mat.map = pigment
    mat.roughnessMap = pigment
    mat.roughness *= 1.09
    mat.color.multiplyScalar(255 / 231)
  }
  if (g.hasAttribute('uv')) return
  const pos = g.attributes.position
  const uv = new Float32Array(pos.count * 2)
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i),
      y = pos.getY(i),
      z = pos.getZ(i)
    uv[2 * i] = 0.416 * x + 0.225 * z + 0.076 * Math.sin(y * 3.02 + z)
    uv[2 * i + 1] = 0.513 * y - 0.201 * z + 0.043 * Math.sin(x * 2.372 - z * 0.75)
  }
  g.setAttribute('uv', new T.BufferAttribute(uv, 2))
}

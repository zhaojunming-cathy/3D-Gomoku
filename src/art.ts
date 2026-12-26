import * as T from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'

export const V = T.Vector3,
  PI = Math.PI,
  TAU = 2 * PI
export const clamp = (n: number, a = 0, b = 1) => Math.min(b, Math.max(n, a))
export const smooth = (t: number) => clamp(t) ** 2 * (3 - 2 * clamp(t))
export const mix = (a: number, b: number, t: number) => a + (b - a) * t
export const ease = (t: number) => 1 - (1 - clamp(t)) ** 3
export function rng(seed = 2718) {
  return () => (seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 4294967296
}
export function group(o: T.Object3D, x = 0, y = 0, z = 0) {
  const g = new T.Group()
  g.position.set(x, y, z)
  o.add(g)
  return g
}
const cache = new Map<string, T.Material>()
export type Paint = string | T.Material
export function color(c: Paint, shine = 20, metal = false) {
  if (typeof c !== 'string') return c
  const key = c + shine + metal
  if (!cache.has(key))
    cache.set(
      key,
      new T.MeshPhongMaterial({
        color: c,
        shininess: shine,
        specular: metal ? 0xc49954 : shine < 15 ? 0x090909 : 0x232020,
      }),
    )
  return cache.get(key)!
}
export function lit(c: string) {
  if (!cache.has(c + 'lit')) cache.set(c + 'lit', new T.MeshBasicMaterial({ color: c }))
  return cache.get(c + 'lit')!
}
export const gold = color('#e5a34c', 68, true),
  cream = color('#fff1ce'),
  coal = color('#191827', 72)
export function mesh(o: T.Object3D, geo: T.BufferGeometry, mat: Paint, x = 0, y = 0, z = 0) {
  const m = new T.Mesh(geo, color(mat))
  m.position.set(x, y, z)
  o.add(m)
  return m
}
const ball = new T.SphereGeometry(1, 22, 14),
  bead = new T.SphereGeometry(1, 10, 7),
  rock = new T.DodecahedronGeometry(1, 0),
  bud = new T.IcosahedronGeometry(1, 0)
export function orb(
  o: T.Object3D,
  c: Paint,
  x: number,
  y: number,
  z: number,
  w: number,
  h = w,
  d = w,
  res = 1,
) {
  const m = mesh(o, res === 0 ? bead : res === 2 ? rock : res === 3 ? bud : ball, c, x, y, z)
  m.scale.set(w, h, d)
  return m
}
export function box(
  o: T.Object3D,
  c: Paint,
  x: number,
  y: number,
  z: number,
  w: number,
  h: number,
  d: number,
  r = 0.06,
) {
  return mesh(o, r ? new RoundedBoxGeometry(w, h, d, 1, r) : new T.BoxGeometry(w, h, d), c, x, y, z)
}
export function rod(o: T.Object3D, c: Paint, a: T.Vector3, b: T.Vector3, r: number, r2 = r, sides = 8) {
  const d = b.clone().sub(a),
    q = a.clone().lerp(b, 0.5)
  const m = mesh(o, new T.CylinderGeometry(r2, r, d.length(), sides), c, q.x, q.y, q.z)
  m.quaternion.setFromUnitVectors(new V(0, 1, 0), d.normalize())
  return m
}
export function curve(o: T.Object3D, c: Paint, p: T.Vector3[], r: number, n = 12) {
  return mesh(o, new T.TubeGeometry(new T.CatmullRomCurve3(p), n, r, 6, false), c)
}
export function hoop(o: T.Object3D, c: Paint, x: number, y: number, z: number, r: number, w = 0.028) {
  const m = mesh(o, new T.TorusGeometry(r, w, 6, 56), c, x, y, z)
  m.rotation.x = -PI / 2
  return m
}
export function shadows(o: T.Object3D, cast = true, receive = true) {
  o.traverse((m) => {
    if (m instanceof T.Mesh && !m.material.transparent) {
      m.castShadow = cast
      m.receiveShadow = receive
    }
  })
  return o
}
// Bake static assemblies into a small set of draw calls. Preserve normals and palette.
export function bake(g: T.Group, paint = true) {
  g.updateWorldMatrix(true, true)
  const inv = g.matrixWorld.clone().invert()
  const sets = new Map<T.Material, T.BufferGeometry[]>()
  const standard = color('#ffffff', 10)
  const merged = new T.MeshPhongMaterial({ vertexColors: true, specular: 0x171414, shininess: 24 })
  g.traverse((o) => {
    if (!(o instanceof T.Mesh)) return
    const geo: T.BufferGeometry = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone()
    geo.applyMatrix4(new T.Matrix4().multiplyMatrices(inv, o.matrixWorld))
    for (const key of Object.keys(geo.attributes))
      if (!['position', 'normal'].includes(key) && !(key === 'uv' && o.material.map))
        geo.deleteAttribute(key)
    const m = paint && o.material instanceof T.MeshPhongMaterial ? standard : o.material
    if (m === standard) {
      const buf = new Float32Array(geo.attributes.position.count * 3)
      for (let i = 0; i < buf.length; i += 3) o.material.color.toArray(buf, i)
      geo.setAttribute('color', new T.BufferAttribute(buf, 3))
    }
    if (!sets.has(m)) sets.set(m, [])
    sets.get(m)!.push(geo)
  })
  g.clear()
  for (const [m, geos] of sets) mesh(g, mergeGeometries(geos), m === standard ? merged : m)
  return g
}
export function texture(w: number, h: number, draw: (c: CanvasRenderingContext2D) => void, srgb = true) {
  const cn = document.createElement('canvas')
  cn.width = w
  cn.height = h
  draw(cn.getContext('2d')!)
  const t = new T.CanvasTexture(cn)
  if (srgb) t.colorSpace = T.SRGBColorSpace
  t.anisotropy = 4
  return t
}
export const haze = texture(128, 128, (c) => {
  const g = c.createRadialGradient(64, 64, 0, 64, 64, 64)
  g.addColorStop(0, '#fff')
  g.addColorStop(0.24, '#ffffffa8')
  g.addColorStop(0.6, '#ffffff35')
  g.addColorStop(1, '#ffffff00')
  c.fillStyle = g
  c.fillRect(0, 0, 128, 128)
})
export function glow(o: T.Object3D, col: string, w: number, x = 0, y = 0, z = 0, p = 0.6) {
  const s = new T.Sprite(
    new T.SpriteMaterial({
      map: haze,
      color: col,
      transparent: true,
      opacity: p,
      depthWrite: false,
      blending: T.AdditiveBlending,
    }),
  )
  s.position.set(x, y, z)
  s.scale.setScalar(w)
  o.add(s)
  return s
}
const shadow = new T.MeshBasicMaterial({
  map: haze,
  color: '#421a17',
  transparent: true,
  depthWrite: false,
  opacity: 0.76,
})
const plane = new T.PlaneGeometry(1, 1)
export function contactBatch(capacity: number) {
  const batch = new T.InstancedMesh(plane, shadow, capacity)
  batch.instanceMatrix.setUsage(T.DynamicDrawUsage)
  batch.frustumCulled = false
  batch.count = 0
  return batch
}
export function contact(o: T.Object3D, x: number, y: number, z: number, w: number, d = w) {
  const m = mesh(o, plane, shadow, x, y, z)
  m.rotation.x = -PI / 2
  m.scale.set(w, d, 1)
  return m
}
// A curved solid with smoothly changing elliptical cross section along its axis.
export function plume(o: T.Object3D, c: Paint, p: T.Vector3[], r: number[], depth = 1, n = 12) {
  const verts: number[] = [],
    idx: number[] = []
  const path = new T.CatmullRomCurve3(p)
  const count = (p.length - 1) * 4
  const frames = path.computeFrenetFrames(count, false)
  for (let i = 0; i <= count; i++) {
    const t = i / count,
      pos = path.getPointAt(t),
      v = t * (r.length - 1),
      k = Math.min(r.length - 2, Math.floor(v))
    const radius = mix(r[k], r[k + 1], v - k)
    for (let j = 0; j < n; j++) {
      const a = (TAU * j) / n
      const pt = pos
        .clone()
        .addScaledVector(frames.normals[i], Math.cos(a) * radius)
        .addScaledVector(frames.binormals[i], Math.sin(a) * radius * depth)
      verts.push(...pt.toArray())
      if (i) {
        const u = i * n + j,
          v = i * n + ((j + 1) % n)
        idx.push(u - n, v - n, u, v - n, v, u)
      }
    }
  }
  const geo = new T.BufferGeometry()
  geo.setAttribute('position', new T.Float32BufferAttribute(verts, 3))
  geo.setIndex(idx)
  geo.computeVertexNormals()
  return mesh(o, geo, c)
}

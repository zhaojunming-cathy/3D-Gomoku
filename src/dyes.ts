import * as T from 'three'
import { clamp } from './art'

// Clone just the pigment attribute. Position, index and normal buffers stay
// shared with the original GLB. The gallery always shows the original paint.
export function tintable(mesh: T.Mesh) {
  const src = mesh.geometry
  const color = src.getAttribute('color') as T.BufferAttribute
  const copy = new T.BufferGeometry()
  copy.setIndex(src.index)
  for (const [key, attr] of Object.entries(src.attributes)) copy.setAttribute(key, attr)
  const dst = color.clone()
  copy.setAttribute('color', dst)
  mesh.geometry = copy
  const c = new T.Color()
  return (apply?: (base: T.Color, index: number) => void) => {
    if (!apply) dst.copyArray(color.array)
    else
      for (let i = 0; i < color.count; i++) {
        c.fromBufferAttribute(color, i)
        apply(c, i)
        dst.setXYZ(i, c.r, c.g, c.b)
      }
    dst.needsUpdate = true
  }
}

// Fur shadow, midtone, sunlit tips, scarf, iris and crest. Keep the original
// pale cheeks, eye glints, embroidery, nose, lashes and brass bell.
const dyes = [
  ['#98371f', '#d64b22', '#fa7934', '#245350', '#a43623', '#edb658'],
  ['#0b4750', '#168879', '#63cfa9', '#8e2336', '#1aa88c', '#ffc44a'],
  ['#a4410e', '#ef8910', '#ffd058', '#ad2124', '#db5325', '#ff910a'],
  ['#7490b9', '#b3cdef', '#f2faff', '#305699', '#3374cf', '#397bd9'],
  ['#211839', '#443471', '#7856af', '#733daf', '#fe9436', '#ffe37b'],
].map((row) => row.map((v) => new T.Color(v)))

export function foxDyes(sculpt: T.Object3D) {
  let worn = 0
  const pieces: ((colors?: T.Color[]) => void)[] = []
  sculpt.traverse((o) => {
    if (
      !(o instanceof T.Mesh) ||
      !/^(Face|Fur|FoxEar.|FoxArm.|FoxEye.|Scarf|ScarfEnd|Brush|FoxDiamond)$/.test(o.name)
    )
      return
    const dye = tintable(o)
    pieces.push((palette) => {
      if (!palette) {
        dye()
        return
      }
      const [dark, mid, bright, cloth, iris, gem] = palette
      dye((c) => {
        const { r, g, b } = c
        if (o.name.startsWith('Scarf')) {
          if (g > r) c.copy(cloth).multiplyScalar(0.42 + g * 6.6)
        } else if (o.name === 'FoxDiamond') {
          if (r > 0.16 && g > b) c.copy(gem).multiplyScalar(0.35 + r * 0.87)
        } else if (o.name.startsWith('FoxEye')) {
          if (r > 0.108 && g < 0.51 && b < 0.13) c.copy(iris).multiplyScalar(0.29 + r * 0.92)
        } else if (
          (r > g * 2.3 && g < 0.292 && b < 0.13) ||
          (o.name.startsWith('FoxEar') && r > 2.06 * g && g < 0.456 && b < 0.174)
        ) {
          // Interpolate in linear light to preserve the baked gradients.
          if (r < 0.63)
            c.copy(dark)
              .lerp(mid, clamp((r - 0.27) / 0.36))
              .multiplyScalar(Math.min(1, 0.24 + 2.8 * r))
          else c.copy(mid).lerp(bright, clamp((r - 0.63) / 0.36))
        }
      })
    })
  })
  return (index: number) => {
    if (index === worn) return
    worn = index
    for (const paint of pieces) paint(index ? dyes[index] : undefined)
  }
}

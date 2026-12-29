import { image } from './package'
// The seal paths use only absolute M, L, Q, C and Z. Some native 2D
// contexts only accept commands on the current path, not a browser Path2D.
export class InkPath {
  constructor(d) {
    this.tokens = d.match(/[MLQCZ]|-?[\d.]+/g)
  }
  trace(c) {
    c.beginPath()
    const t = this.tokens
    let i = 0
    const n = () => Number(t[i++])
    while (i < t.length) {
      switch (t[i++]) {
        case 'M':
          c.moveTo(n(), n())
          break
        case 'L':
          c.lineTo(n(), n())
          break
        case 'Q':
          c.quadraticCurveTo(n(), n(), n(), n())
          break
        case 'C':
          c.bezierCurveTo(n(), n(), n(), n(), n(), n())
          break
        case 'Z':
          c.closePath()
          break
        default:
          throw Error('Unsupported seal path')
      }
    }
  }
}
const patched = new WeakSet()
function context(canvas) {
  const c = canvas.getContext('2d')
  if (patched.has(c)) return c
  patched.add(c)
  for (const op of ['fill', 'stroke', 'drawImage']) {
    const draw = c[op].bind(c)
    c[op] = (...args) => {
      if (args[0] instanceof InkPath) {
        args[0].trace(c)
        return draw()
      }
      if (args[0]?.nativeCanvas) args[0] = args[0].nativeCanvas
      return draw(...args)
    }
  }
  return c
}
export function setupCanvases(doc, screen, gl) {
  for (const el of doc.querySelectorAll('canvas')) {
    const native = tt.createCanvas()
    el.nativeCanvas = native
    for (const key of ['width', 'height']) {
      native[key] = Number(el.getAttribute(key)) || (key === 'width' ? 300 : 150)
      Object.defineProperty(el, key, {
        get: () => native[key],
        set: (v) => {
          native[key] = Math.max(1, v)
        },
      })
    }
    el.getContext = () => context(native)
  }
  const create = doc.createElement.bind(doc),
    ns = doc.createElementNS.bind(doc)
  doc.createElement = (tag, ...rest) => {
    if (tag !== 'canvas') return create(tag, ...rest)
    const c = tt.createCanvas()
    context(c)
    return c
  }
  const surface = create('canvas')
  surface.width = screen.width
  surface.height = screen.height
  surface.getContext = (type) => (type === 'webgl2' ? gl : null)
  doc.createElementNS = (uri, name, ...rest) => {
    if (name === 'canvas') return surface
    if (name === 'img') {
      const listeners = {}
      return {
        addEventListener(type, fn) {
          listeners[type] = fn
        },
        removeEventListener(type) {
          delete listeners[type]
        },
        set src(path) {
          image(path).then(
            (native) => listeners.load?.call(native),
            (e) => listeners.error?.(e),
          )
        },
      }
    }
    return ns(uri, name, ...rest)
  }
  return surface
}

import * as T from 'three'
import { texture, PI, TAU, mesh, group } from './art'

type Stamp = 'aim' | 'guide' | 'last' | 'link' | 'ripple' | 'tide'
const plane = new T.PlaneGeometry(1, 1)

// Draw at atlas resolution, then let mipmaps keep the tiny tips legible at
// glancing angles. All centres stay exactly on the grid, even when pulsing.
const inks = new Map<Stamp, T.Texture>()
export function seal(type: Stamp) {
  const size = type === 'tide' ? 1024 : 384
  if (!inks.has(type))
    inks.set(
      type,
      texture(size, size, (c) => {
        c.translate(size / 2, size / 2)
        c.scale(size / 256, size / 256)
        c.lineCap = 'round'
        c.lineJoin = 'round'
        const wash = (col: string, r: number) => {
          const g = c.createRadialGradient(0, 0, 1, 0, 0, r)
          g.addColorStop(0, col + '8a')
          g.addColorStop(0.56, col + '47')
          g.addColorStop(1, col + '00')
          c.fillStyle = g
          c.fillRect(-r, -r, r * 2, r * 2)
        }
        // Mini-game canvases have the drawing primitives but may lack Path2D.
        function trace(d: string) {
          const path = d.match(/[MLCQZ]|-?\d+/g)!
          let i = 0
          const n = () => Number(path[i++])
          c.beginPath()
          while (i < path.length) {
            switch (path[i++]) {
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
            }
          }
        }
        function stroke(d: string, color: string, size: number) {
          c.lineWidth = size
          c.strokeStyle = color
          trace(d)
          c.stroke()
        }
        function fill(d: string, color: string | CanvasGradient) {
          c.fillStyle = color
          trace(d)
          c.fill()
        }
        if (type === 'tide') {
          // The faint inner wake, double crests and floating sparks all share one
          // annular mesh. The shader only shades the narrow moving wave front.
          const mist = c.createRadialGradient(0, 0, 78, 0, 0, 127)
          for (const [offset, alpha] of [
            [0, 0],
            [0.42, 0.14],
            [0.715, 0.53],
            [0.78, 0.16],
            [1, 0],
          ]) {
            mist.addColorStop(offset, 'rgba(255,255,255,' + alpha + ')')
          }
          c.fillStyle = mist
          c.fillRect(-128, -128, 256, 256)
          for (let j = 0; j < 12; j++) {
            c.rotate(PI / 6)
            fill('M -38 -108 Q -12 -122 17 -113 Q -7 -118 -38 -108', '#fffff5f9')
            fill('M -8 -110 Q 9 -113 40 -98 Q 15 -108 -8 -110', '#fffffff0')
            fill('M -18 -97 Q 1 -106 18 -99 Q 4 -103 -18 -97', '#fffae8b3')
            fill('M -4 -118 L 0 -124 L 4 -118 L 0 -115 Z', '#fffdf4')
            fill('M 11 -111 L 15 -114 L 16 -110 L 12 -109 Z', '#fffff4b0')
          }
          return
        }
        if (type === 'link' || type === 'ripple') {
          const glow = c.createRadialGradient(0, 0, 14, 0, 0, 128)
          glow.addColorStop(0, '#ffffff08')
          glow.addColorStop(0.43, '#ffffff4a')
          glow.addColorStop(0.65, '#ffffff8e')
          glow.addColorStop(0.93, '#ffffff00')
          c.fillStyle = glow
          c.fillRect(-128, -128, 256, 256)
          if (type === 'ripple') {
            for (let j = 0; j < 6; j++) {
              c.rotate(PI / 3)
              fill('M -52 -65 Q -18 -103 29 -79 Q 0 -91 -52 -65', '#fffffff0')
              fill('M -4 -89 Q -1 -102 4 -112 Q 7 -98 -4 -89', '#fffffff0')
              fill('M 16 -100 Q 18 -109 24 -111 Q 22 -102 16 -100', '#ffffffe0')
            }
            return
          }
          for (let i = 0; i < 3; i++) {
            c.rotate(TAU / 3)
            fill('M -72 -43 Q -26 -112 67 -52 Q -23 -102 -72 -43', '#ffffffde')
            fill('M -28 -92 Q 19 -110 64 -74 Q 13 -103 -28 -92', '#ffffffa8')
            fill('M 77 -55 Q 76 -63 61 -68 Q 74 -69 73 -80 Q 78 -70 91 -67 Q 80 -65 77 -55', '#ffffffed')
          }
          return
        }
        if (type === 'last') {
          // A broken cinnabar print, visible from above and from either side.
          for (let j = 0; j < 4; j++) {
            c.rotate(PI * 0.5)
            const leaf = 'M -30 -90 Q -7 -95 0 -112 Q 8 -95 30 -90 Q 9 -94 0 -82 Q -8 -94 -30 -90'
            stroke(leaf, '#fff2ae', 6)
            fill(leaf, '#ad271f')
          }
          return
        }
        const gold = type === 'guide'
        const ink = gold ? '#843410' : '#053e40'
        const edge = gold ? '#ffb229' : '#31c9b1'
        const light = gold ? '#fffaac' : '#9affeb'
        wash(gold ? '#ffc433' : '#128580', 119)
        const lacquer = c.createLinearGradient(-50, -100, 65, 104)
        lacquer.addColorStop(0, '#fffedd')
        lacquer.addColorStop(0.48, light)
        lacquer.addColorStop(0.85, edge)
        lacquer.addColorStop(1, light)
        // Four split leaves fold inwards. The crosshair remains open between them.
        for (let i = 0; i < 4; i++) {
          c.rotate(PI * 0.5)
          const leaf =
            'M -48 -47 C -42 -78 -16 -85 0 -109 C 16 -85 42 -78 48 -47 Q 18 -80 0 -49 Q -18 -80 -48 -47Z'
          stroke(leaf, ink, 11)
          fill(leaf, lacquer)
          fill('M -12 -73 Q 0 -80 0 -94 Q 2 -80 12 -73 Q 3 -73 0 -60 Q -3 -73 -12 -73', ink)
          stroke('M -40 -59 Q -31 -73 -19 -79', '#fffce2', 3)
          const bud = 'M 54 -62 L 67 -67 L 62 -54 L 52 -52 Z'
          stroke(bud, ink, 6)
          fill(bud, '#fffbc7')
        }
        const star = 'M 0 -37 Q 5 -5 37 0 Q 5 5 0 37 Q -5 5 -37 0 Q -5 -5 0 -37Z'
        stroke(star, ink, 9)
        fill(star, '#fffde5')
      }),
    )
  return inks.get(type)!
}
export function marker(root: T.Object3D, type: Stamp, width: number) {
  const body = group(root)
  const material = new T.MeshBasicMaterial({
    map: seal(type),
    transparent: true,
    depthWrite: false,
    toneMapped: false,
  })
  if (type === 'tide') material.blending = T.AdditiveBlending
  const ink = mesh(body, type === 'tide' ? new T.RingGeometry(0.303, 0.5, 112) : plane, material)
  ink.scale.setScalar(width)
  ink.rotation.x = -PI / 2
  ink.renderOrder = 2
  return body
}

export function guideGem(root: T.Object3D) {
  const geo = new T.OctahedronGeometry(1)
  const pos = geo.attributes.position
  const colors = []
  for (let k = 0; k < pos.count; k++) {
    const gold = ['#FFFBE4', '#ffba24', '#ffed8a', '#fffceb', '#e88c20', '#a95613', '#ffcf43', '#b36713']
    const mid = Math.floor(k / 3)
    colors.push(...new T.Color(gold[mid]).toArray())
  }
  geo.setAttribute('color', new T.Float32BufferAttribute(colors, 3))
  const gem = mesh(root, geo, new T.MeshBasicMaterial({ vertexColors: true, toneMapped: false }))
  gem.scale.set(0.106, 0.176, 0.106)
  return gem
}

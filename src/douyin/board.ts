import * as T from 'three'
import { xOf, zOf } from '../rules.ts'
type C = CanvasRenderingContext2D
const size = 960
export function makeBoard(make: () => HTMLCanvasElement) {
  const wood = make()
  wood.width = wood.height = size
  const c = wood.getContext('2d')!
  c.scale(60, 60)
  c.translate(8, 8)
  c.fillStyle = '#703b25'
  c.fillRect(-8, -8, 16, 16)
  const grain = c.createLinearGradient(-8, -6, 6, 7)
  ;['#ffe5ac', '#d99a53', '#f2c17e', '#d69a59'].forEach((v, i) => grain.addColorStop(i / 3, v))
  c.fillStyle = grain
  c.fillRect(-7.87, -7.87, 15.74, 15.74)
  for (let i = 0; i < 400; i++) {
    c.fillStyle = 'rgba(110,55,20,0.055)'
    c.fillRect(-8, i / 25 - 8, 16, 0.015 + 0.012 * Math.cos(i * 23))
  }
  c.strokeStyle = '#643d20'
  c.lineWidth = 0.036
  c.strokeRect(-7.55, -7.55, 15.1, 15.1)
  c.beginPath()
  for (let i = -7; i <= 7; i++) {
    c.moveTo(-7, i)
    c.lineTo(7, i)
    c.moveTo(i, -7)
    c.lineTo(i, 7)
  }
  c.stroke()
  c.fillStyle = '#55341d'
  for (const i of [48, 56, 112, 168, 176]) {
    c.beginPath()
    c.arc(xOf(i), zOf(i), 0.125, 0, 7)
    c.fill()
  }
  let three: ReturnType<typeof scene> | undefined
  try {
    three = scene(make(), wood)
  } catch (e) {
    console.warn('3D unavailable', String(e))
  }
  return {
    get active() {
      return !!three
    },
    draw(ctx: C, moves: number[], tilt: boolean) {
      if (three) {
        try {
          ctx.drawImage(three(moves, tilt), -8, -8, 16, 16)
          return
        } catch (e) {
          console.warn('Using flat board', String(e))
          three = undefined
        }
      }
      ctx.drawImage(wood, -8, -8, 16, 16)
      moves.forEach((i, k) => {
        const x = xOf(i),
          y = zOf(i)
        const g = ctx.createRadialGradient(x - 0.16, y - 0.18, 0.02, x, y, 0.49)
        g.addColorStop(0, k % 2 ? '#fff' : '#667784')
        g.addColorStop(1, k % 2 ? '#c3b7a5' : '#080e17')
        ctx.fillStyle = g
        ctx.beginPath()
        ctx.arc(x, y, 0.46, 0, 7)
        ctx.fill()
      })
    },
  }
}
export const angle = 0.45
function scene(canvas: HTMLCanvasElement, wood: HTMLCanvasElement) {
  canvas.width = canvas.height = size
  const gl = canvas.getContext('webgl2', { alpha: true, antialias: true, preserveDrawingBuffer: true })
  if (!gl) throw Error('WebGL2')
  const renderer = new T.WebGLRenderer({ canvas, context: gl, alpha: true })
  renderer.setSize(size, size, false)
  const camera = new T.OrthographicCamera(-8, 8, 8, -8, 0.1, 70)
  camera.position.z = 32
  const world = new T.Scene(),
    table = new T.Group()
  world.add(table, new T.HemisphereLight(0xfff8ee, 0xd5c4b2, 1.7))
  const sun = new T.DirectionalLight(0xfff6e9, 2.3)
  sun.position.set(-5, 8, 9)
  world.add(sun)
  const map = new T.CanvasTexture(wood)
  map.colorSpace = T.SRGBColorSpace
  const slab = new T.Mesh(new T.BoxGeometry(16, 16, 0.34), new T.MeshBasicMaterial({ color: 0x733b21 }))
  slab.position.z = -0.18
  table.add(slab, new T.Mesh(new T.PlaneGeometry(16, 16), new T.MeshBasicMaterial({ map })))
  const geo = new T.SphereGeometry(0.46, 24, 16)
  const stones = [0x141b24, 0xfffaf2].map(
    (color) =>
      new T.InstancedMesh(
        geo,
        new T.MeshPhongMaterial({ color, shininess: 32, specular: 0x888888 }),
        113,
      ),
  )
  const shade = new T.InstancedMesh(
    new T.CircleGeometry(0.48, 24),
    new T.MeshBasicMaterial({ transparent: true, opacity: 0.28, color: 0x31170d }),
    225,
  )
  for (const group of [...stones, shade]) {
    group.frustumCulled = false
    table.add(group)
  }
  const m = new T.Matrix4()
  return (moves: number[], tilt: boolean) => {
    table.rotation.x = tilt ? -angle : 0
    stones.forEach((g) => (g.count = 0))
    shade.count = moves.length
    moves.forEach((i, k) => {
      const g = stones[k % 2],
        x = xOf(i),
        y = -zOf(i)
      g.setMatrixAt(g.count++, m.makeScale(1, 1, 0.62).setPosition(x, y, 0.235))
      shade.setMatrixAt(k, m.makeTranslation(x + 0.07, y - 0.075, 0.012))
    })
    for (const g of [...stones, shade]) g.instanceMatrix.needsUpdate = true
    renderer.render(world, camera)
    return canvas
  }
}

import { screen, W, H, sys, createSurface, loadPackage, nextFrame, nativeImage, toast } from './runtime'
import * as T from 'three'
import { courtyard, animation } from '../courtyard'
import { boardTexture } from '../board'
import { garden } from '../garden'
import { roomTexture } from '../room'
import { loadModels } from '../models'
import { realms } from '../realms'
import { boardPicker } from '../pick'
import { Match } from '../game'
import { V } from '../art'
import { candidates } from '../ai'
import { FrameBudget } from '../performance'
import { NativeSound } from './audio'
import { xOf, zOf } from '../rules'

export class NativeMatch extends Match {
  // The IDE and standard mini-game do not expose browser Blob Workers.
  // Keep the selected rival's full search depth.
  override async search() {
    return candidates(this.board, this.difficulty, this.next)
  }
}
export const audio = new NativeSound()
const budget = new FrameBudget()

function makeRenderer() {
  if (!screen.addEventListener)
    Object.assign(screen, { addEventListener: () => {}, removeEventListener: () => {} })
  const context = screen.getContext('webgl2', {
    alpha: false,
    antialias: true,
    powerPreference: 'high-performance',
  })
  if (!context || typeof context.createVertexArray !== 'function')
    throw Error('请升级抖音或使用支持 WebGL 2 的设备。')
  const renderer = new T.WebGLRenderer({ canvas: screen, context, antialias: true, alpha: false })
  budget.resize(1, W, H, sys.pixelRatio || 1)
  renderer.setDrawingBufferSize(W, H, budget.ratio)
  return renderer
}

// The screen stays WebGL throughout. Only menus and text use a 2D texture,
// refreshed on UI changes. No readback or full-scene copy on each frame.
export function display() {
  const renderer = makeRenderer()
  const overlay = createSurface(),
    scale = Math.min(2, sys.pixelRatio || 1)
  overlay.width = Math.round(W * scale)
  overlay.height = Math.round(H * scale)
  const g = overlay.getContext('2d')!
  g.scale(scale, scale)
  const scene = new T.Scene()
  const camera = new T.OrthographicCamera(-1, 1, 1, -1, 0, 2)
  camera.position.z = 1
  const map = new T.CanvasTexture(overlay)
  map.colorSpace = T.SRGBColorSpace
  map.generateMipmaps = false
  map.minFilter = T.LinearFilter
  scene.add(
    new T.Mesh(
      new T.PlaneGeometry(2, 2),
      new T.MeshBasicMaterial({
        map,
        depthWrite: false,
        depthTest: false,
        transparent: true,
        toneMapped: false,
      }),
    ),
  )
  function compose(clear: boolean, changed: boolean) {
    if (changed) map.needsUpdate = true
    renderer.autoClear = clear
    renderer.render(scene, camera)
    renderer.autoClear = true
  }
  return { renderer, g, compose }
}

export async function enter(
  renderer: T.WebGLRenderer,
  progress: (value: number, title: string) => void,
  refresh: () => void,
) {
  progress(2, '唤醒棋灵')
  await nextFrame()
  await loadPackage('models', (n) => progress(Math.round(2 + n * 0.32), '迎接棋灵'))
  progress(35, '铺开山河')
  await nextFrame()
  const room = await roomTexture()
  await loadModels((n) => progress(Math.round(35 + n * 42), '棋灵入庭'), true, nextFrame)
  const court = courtyard(renderer, 1)
  const { scene, rig, light, skyU } = court
  scene.environment = room
  scene.environmentIntensity = 0.56
  rig.frameBothPlayers = true
  rig.resize(W, H)
  progress(80, '镌刻棋盘')
  await nextFrame()
  const surface = boardTexture()
  renderer.initTexture(surface)
  const world = garden(scene, surface)
  progress(88, '点亮山灯')
  await nextFrame()
  const game = new NativeMatch(scene, rig, audio)
  game.reset([])
  rig.preset('home', new V(), 0)
  game.fx.dust.density = 1
  light.shadow.needsUpdate = true
  let busy = false
  const environment = realms(
    scene,
    world,
    skyU,
    () => {
      light.shadow.needsUpdate = true
      refresh()
    },
    {
      async load(n) {
        const texture = new T.Texture(await nativeImage('scape' + n + '.jpg'))
        texture.needsUpdate = true
        return texture
      },
      busy(value) {
        busy = value
        refresh()
      },
      failure: toast,
    },
  )
  const animate = animation(court, world, game, environment)
  const pick = boardPicker(game)
  function project(id: number) {
    if (id < 0) return null
    const pos = new V(xOf(id), 0, zOf(id)).project(rig.camera)
    return [Math.round(((1 + pos.x) * W) / 2), Math.round(((1 - pos.y) * H) / 2)]
  }
  progress(95, '请君入局')
  await nextFrame()
  animate(0, 1)
  renderer.render(scene, rig.camera)
  budget.reset()
  progress(100, '请君入局')
  return {
    scene,
    rig,
    game,
    pick,
    project,
    environment,
    budget,
    quality(level: 1 | 2) {
      budget.resize(level, W, H, sys.pixelRatio || 1)
      renderer.setDrawingBufferSize(W, H, budget.ratio)
      game.fx.dust.density = level === 2 ? 1.15 : 1
      light.shadow.mapSize.setScalar(level === 2 ? 2048 : 1536)
      light.shadow.map?.dispose()
      light.shadow.map = null
      light.shadow.needsUpdate = true
    },
    get busy() {
      return busy
    },
    render(dt: number, elapsed: number) {
      if (budget.tick(elapsed) && renderer.getPixelRatio() !== budget.ratio)
        renderer.setDrawingBufferSize(W, H, budget.ratio)
      animate(dt, budget.quality)
      renderer.render(scene, rig.camera)
    },
  }
}
export type Court = Awaited<ReturnType<typeof enter>>

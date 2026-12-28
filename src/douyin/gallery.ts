import { collection, exhibition } from '../exhibits'
import { clamp, PI, V } from '../art'
import { W, H, top, bottom } from './runtime'
import type * as T from 'three'

export class Gallery {
  private stage: ReturnType<typeof exhibition>
  readonly entries: ReturnType<typeof collection>[number][1]
  index = 0
  posed = false
  inspecting = false
  rotating = true
  elapsed = 0
  yaw = 0
  pitch = 0
  distance = 0
  private scale = 1
  private target = new V()
  constructor(scene: T.Scene) {
    this.stage = exhibition(scene)
    this.stage.scene.background = this.stage.paper()
    this.entries = collection(scene).flatMap(([, items]) => items)
    this.show(0)
  }
  get item() {
    return this.entries[this.index]
  }
  show(i: number, alternate = false) {
    const n = this.entries.length
    this.index = (i + n) % n
    this.posed = alternate && !!this.item.alternate
    this.stage.mount(this.item, this.index + (this.posed ? n : 0), this.posed)
    this.fit()
  }
  fit(near = false) {
    this.inspecting = near && !!this.item.portrait
    const area = { width: W - 24, height: bottom - top - 216, left: 12, top: top + 66 }
    const { center, d, pitch, yaw } = this.stage.frame(
      this.item,
      this.index,
      this.posed,
      this.inspecting,
      area,
      W,
      H,
    )
    this.distance = this.scale = d
    this.pitch = pitch
    this.yaw = yaw
    this.target.copy(center)
  }
  orbit(dx: number, dy: number) {
    this.rotating = false
    this.yaw -= dx * 0.009
    this.pitch = clamp(this.pitch + dy * 0.009, -1.56, 1.56)
  }
  zoom(m: number) {
    this.distance = clamp(
      this.distance * m,
      this.scale * (this.inspecting ? 0.34 : 0.213),
      this.scale * (this.inspecting ? 5 : 2.3),
    )
  }
  render(renderer: T.WebGLRenderer, dt: number) {
    const { scene, camera, animate } = this.stage
    this.elapsed += dt
    if (this.rotating) this.yaw -= dt * 0.128
    camera.position.setFromSphericalCoords(this.distance, PI / 2 - this.pitch, this.yaw).add(this.target)
    camera.lookAt(this.target)
    animate(this.index, this.posed, this.elapsed)
    renderer.render(scene, camera)
  }
}

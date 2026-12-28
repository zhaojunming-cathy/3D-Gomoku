import * as T from 'three'
import { V, PI, mix, smooth, clamp } from './art'
export type Shot = { angle: number; pitch: number; distance: number; target: T.Vector3 }
const rad = PI / 180
export class CameraRig {
  camera = new T.PerspectiveCamera(40, 1, 0.08, 210)
  now: Shot = { angle: -0.16, pitch: 41 * rad, distance: 30, target: new V(0, 0.2, 0) }
  start: Shot = this.now
  dest: Shot = this.now
  age = 1
  duration = 0
  tour = false
  frameBothPlayers = false
  mode = 'home'
  width = 1
  height = 1
  edge = 0
  resize(w: number, h: number, edge = 0) {
    this.width = w
    this.height = h
    this.edge = edge
    this.camera.aspect = w / h
    this.camera.updateProjectionMatrix()
  }
  get factor() {
    return Math.max(1, 0.94 / this.camera.aspect)
  }
  go(angle: number, deg: number, distance: number, target = new V(), duration = 0.83) {
    this.start = { ...this.now, target: this.now.target.clone() }
    const change = angle - this.now.angle
    this.dest = {
      angle: this.now.angle + Math.atan2(Math.sin(change), Math.cos(change)),
      pitch: deg * rad,
      distance,
      target,
    }
    this.age = 0
    this.duration = duration
    this.tour = false
    if (!duration) this.now = this.dest
  }
  preset(mode: string, focus = new V(), time = 0.78) {
    this.mode = mode
    if (mode === 'top') {
      // A landscape phone places the turn indicator beside the grid. All
      // other layouts reserve the top and bottom edges for play controls.
      const { width: w, height: h } = this
      const sidePanel = (h <= 540 && w / h >= 5 / 3) || (h <= 620 && w >= 742 && w / h >= 1.5)
      const gutter = w <= 650 ? (w / h < 0.6 ? (w <= 355 ? 161 : 193) : 106) : w < 1100 ? 99 : 84
      const available = sidePanel
        ? w - 2 * Math.max(167, this.edge + (w <= 680 ? 150 : 164))
        : h - gutter * 2
      const fit = Math.max(1, 1.04 / this.camera.aspect, (0.762 * h) / Math.max(130, available))
      this.go(0, 89.9, 25.3 * fit, new V(), time)
    } else if (mode === 'close') this.go(-0.22, 21, 7.5 * this.factor, focus.clone().setY(0.59), time)
    else if (mode === 'keeper') this.go(0.32, 15, 5.69 * this.factor, new V(-10.36, -0.584, 6.64), time)
    else if (mode === 'island') this.go(1.2, 20, 45.7 * this.factor, new V(0, -3.42, 0), time)
    else if (mode === 'pavilion')
      this.go(-0.36, 9, 13.95 * this.factor, new V(-5.24, 0.05, -19.43), time)
    else if (mode === 'hero') this.go(2.71, 9, 12.42 * this.factor, new V(-3.43, 1.64, 10.41), time)
    else if (mode === 'fox') this.go(-0.47, 12, 14 * this.factor, new V(3.5, 1.68, -9.57), time)
    else if (mode === 'tour') {
      this.go(this.now.angle, 22, 24 * this.factor, new V(0, 0.45, 0), time)
      this.tour = true
    } else if (mode === 'home' && this.frameBothPlayers)
      this.go(-0.11, 59, 29.7 * this.factor, new V(0, 0.04, -0.64), time)
    else this.go(-0.15, 40, 29.7 * this.factor, new V(0, 0.04, -0.64), time)
  }
  free() {
    this.age = this.duration
    this.tour = false
    this.mode = 'free'
  }
  orbit(dx: number, dy: number) {
    this.free()
    this.now.angle -= dx * 0.006
    this.now.pitch = clamp(
      this.now.pitch + dy * 0.006,
      (this.now.distance > 21 ? -84 : 2.4) * rad,
      89.99 * rad,
    )
  }
  pan(dx: number, dy: number) {
    this.free()
    const { angle, target, distance, pitch } = this.now
    const scale = (0.74 * distance) / this.height
    const sx = -dx * scale,
      sy = (-dy * scale) / Math.max(0.42, Math.sin(pitch))
    target.x = clamp(target.x + sx * Math.cos(angle) + sy * Math.sin(angle), -10, 10)
    target.z = clamp(target.z - sx * Math.sin(angle) + sy * Math.cos(angle), -11, 10)
  }
  zoom(m: number) {
    this.free()
    this.now.distance = clamp(
      this.now.distance * m,
      this.now.pitch <= 0 ? 21.01 : 2.35,
      52 * this.factor,
    )
  }
  update(dt: number) {
    if (this.age < this.duration) {
      this.age += dt
      const t = smooth(this.age / this.duration),
        a = this.start,
        b = this.dest
      this.now = {
        angle: mix(a.angle, b.angle, t),
        pitch: mix(a.pitch, b.pitch, t),
        distance: mix(a.distance, b.distance, t),
        target: a.target.clone().lerp(b.target, t),
      }
    } else if (this.tour) this.now.angle += dt * 0.19
    const { target, distance, angle, pitch } = this.now
    this.camera.position.setFromSphericalCoords(distance, PI / 2 - pitch, angle).add(target)
    this.camera.lookAt(target)
    this.camera.updateMatrixWorld()
  }
}

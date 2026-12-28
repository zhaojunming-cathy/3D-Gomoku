import * as T from 'three'
import { V, smooth } from './art'
// Fade only scenery sitting between the eye and playable intersections.
// Keep depth writes when opaque. Distinct materials isolate matching props.
export function occlusion(obj: T.Object3D, local: T.Vector3, bound: number) {
  const parts: { mat: T.Material; alpha: number; transparent: boolean; depthWrite: boolean }[] = []
  const copies = new Map<T.Material, T.Material>()
  obj.traverse((o) => {
    if (!(o instanceof T.Mesh || o instanceof T.Sprite)) return
    const source: T.Material = o.material
    if (!copies.has(source)) {
      const mat = source.clone()
      copies.set(source, mat)
      parts.push({ mat, alpha: mat.opacity, transparent: mat.transparent, depthWrite: mat.depthWrite })
    }
    o.material = copies.get(source)
  })
  const v = new V(),
    point = new V()
  const center = obj.localToWorld(local.clone())
  let prev = -1
  return (eye: T.Vector3, air?: T.Vector3[], showcase = false, radius = bound) => {
    let min = Infinity
    const dist = eye.distanceTo(center)
    if (showcase) min = Infinity
    else if (eye.y < 12 && dist < radius * 1.07) min = 0
    else {
      for (let i = -7; i <= 7; i += 2)
        for (let j = -7; j <= 7; j += 2) {
          v.set(i, 0.32, j).sub(eye)
          const t = point.copy(center).sub(eye).dot(v) / v.lengthSq()
          if (t < 0 || t > 1.01) continue
          const d = point.copy(eye).addScaledVector(v, t).distanceToSquared(center)
          min = Math.min(min, d)
        }
    }
    // A tree behind the last row can still stand between the camera and a
    // guardian's head. Only extend the sight lines while the creature is aloft.
    if (!showcase && air)
      for (const focus of air) {
        v.copy(focus).sub(eye)
        const t = point.copy(center).sub(eye).dot(v) / v.lengthSq()
        if (t <= 0 || t > 1.32) continue
        const d = point.copy(eye).addScaledVector(v, Math.min(1, t)).distanceToSquared(center)
        min = Math.min(min, d * 0.624)
      }
    const opacity = smooth((Math.sqrt(min) - radius * 0.92) / (radius * 0.247))
    if (opacity === prev) return
    obj.userData.opacity = opacity
    obj.visible = opacity > 0.01
    for (const p of parts) {
      p.mat.opacity = p.alpha * opacity
      const transparent = opacity < 1 || p.transparent
      if (p.mat.transparent !== transparent) {
        p.mat.transparent = transparent
        p.mat.needsUpdate = true
      }
      p.mat.depthWrite = opacity >= 1 && p.depthWrite
    }
    prev = opacity
  }
}

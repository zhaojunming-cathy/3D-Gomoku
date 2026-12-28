import * as T from 'three'
import { V } from './art'
import { id, inside } from './rules'
import type { Match } from './game'

export function boardPicker(game: Match) {
  const { rig, fox } = game
  const target = new V()
  const ray = new T.Raycaster(),
    ground = new T.Plane(new V(0, 1, 0), 0)
  const p = new T.Vector2()
  const hit = new V(),
    foxHead = new V()
  const person = new T.Sphere(new V(), 1.18)
  const ball = new T.Sphere(new V(), 0.405),
    head = new T.Sphere(foxHead, 1.96)
  return function pick(x: number, y: number, flat = false) {
    if (rig.camera.position.y < 0.03) return -1
    p.set((2 * x) / rig.width - 1, 1 - (2 * y) / rig.height)
    ray.setFromCamera(p, rig.camera)
    const point = ray.ray.intersectPlane(ground, hit)
    let item = -1,
      dist = point ? point.distanceTo(ray.ray.origin) : Infinity
    if (point && inside(Math.round(point.x), Math.round(point.z))) {
      item = id(Math.round(point.x), Math.round(point.z))
    }
    if (flat) return item
    for (const s of game.team.list) {
      ball.center.copy(s.point)
      ball.center.y += 0.441
      const pos = ray.ray.intersectSphere(ball, target)
      if (pos && pos.distanceTo(ray.ray.origin) < dist) {
        item = s.i
        dist = pos.distanceTo(ray.ray.origin)
      }
    }
    fox.head.getWorldPosition(foxHead)
    const onHead = ray.ray.intersectSphere(head, target)
    if (fox.root.visible && onHead && onHead.distanceTo(ray.ray.origin) < dist) return -2
    game.hero.head.getWorldPosition(person.center)
    const onPerson = ray.ray.intersectSphere(person, target)
    if (game.hero.root.visible && onPerson && onPerson.distanceTo(ray.ray.origin) < dist) return -3
    return item
  }
}

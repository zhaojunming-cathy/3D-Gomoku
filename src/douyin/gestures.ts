export type GestureHost = {
  button(x: number, y: number): (() => void) | undefined
  touch(x: number, y: number): boolean
  lens(x: number, y: number): void
  release(): void
  tap(x: number, y: number, precise: boolean): void
  orbit(dx: number, dy: number): void
  pinch(ratio: number, dx: number, dy: number): void
}
function point(fingers: Finger[]) {
  const a = fingers[0],
    b = fingers[1] ?? a
  return {
    x: (a.clientX + b.clientX) / 2,
    y: (a.clientY + b.clientY) / 2,
    distance: Math.hypot(b.clientX - a.clientX, b.clientY - a.clientY),
  }
}
// Losing the second finger ends the pinch but can never turn it into a tap.
// Keep a copy of the coordinates because some clients recycle touch objects.
export function gestures(host: GestureHost) {
  let last: ReturnType<typeof point> | undefined
  let action: (() => void) | undefined
  let dragged = false,
    aiming = false,
    multi = false
  let timer: ReturnType<typeof setTimeout> | undefined
  function cancel() {
    clearTimeout(timer)
    action = last = undefined
    dragged = aiming = multi = false
    host.release()
  }
  function start(fingers: Finger[]) {
    cancel()
    if (!fingers.length) return
    const p = (last = point(fingers))
    if (fingers.length > 1) {
      multi = dragged = true
      return
    }
    action = host.button(p.x, p.y)
    if (!action && host.touch(p.x, p.y))
      timer = setTimeout(() => {
        aiming = true
        host.lens(p.x, p.y)
      }, 240)
  }
  function move(fingers: Finger[]) {
    if (!last || !fingers.length) return
    const p = point(fingers),
      dx = p.x - last.x,
      dy = p.y - last.y
    if (fingers.length > 1) {
      clearTimeout(timer)
      if (!multi) host.release()
      if (last.distance > 0 && p.distance > 0)
        host.pinch(Math.max(0.55, Math.min(2, last.distance / p.distance)), dx, dy)
      multi = dragged = true
      aiming = false
      action = undefined
    } else if (aiming) {
      host.lens(p.x, p.y)
    } else if (!multi) {
      if (!dragged && Math.hypot(dx, dy) < 8) return
      clearTimeout(timer)
      if (!dragged) host.release()
      dragged = true
      if (!action) host.orbit(dx, dy)
    }
    last = p
  }
  function end(remaining: Finger[], changed: Finger[]) {
    if (remaining.length) {
      multi = dragged = true
      last = point(remaining)
      clearTimeout(timer)
      host.release()
      return
    }
    const f = changed[0],
      button = action,
      precise = aiming
    const valid =
      last && f && !dragged && (precise || Math.hypot(f.clientX - last.x, f.clientY - last.y) < 12)
    cancel()
    if (!valid) return
    if (button) {
      if (host.button(f.clientX, f.clientY) === button) button()
    } else host.tap(f.clientX, f.clientY, precise)
  }
  return { start, move, end, cancel }
}

import { W, H, top, bottom } from './runtime'
import { xOf, zOf } from '../rules'
import type { Match } from '../game'
export const ink = '#143f3e',
  paper = '#fff7dc',
  gold = '#f5cf85',
  red = '#ab482d'
export const mid = W / 2,
  span = bottom - top
type Action = () => void
export type Choice = [string, Action, boolean?]

export function hud(g: CanvasRenderingContext2D) {
  const buttons: { x: number; y: number; w: number; h: number; act: Action }[] = []
  const find = (x: number, y: number) =>
    buttons.find((b) => Math.abs(b.x - x) <= b.w / 2 && Math.abs(b.y - y) <= b.h / 2)?.act
  function clear() {
    buttons.length = 0
    g.clearRect(0, 0, W, H)
  }
  function box(x: number, y: number, w: number, h: number, fill: string, radius = 12) {
    const a = x - w / 2,
      b = y - h / 2,
      d = Math.min(radius, h / 2)
    g.beginPath()
    g.moveTo(a + d, b)
    g.arcTo(a + w, b, a + w, b + h, d)
    g.arcTo(a + w, b + h, a, b + h, d)
    g.arcTo(a, b + h, a, b, d)
    g.arcTo(a, b, a + w, b, d)
    g.closePath()
    g.fillStyle = fill
    g.fill()
  }
  function text(label: string, x: number, y: number, size = 16, color = ink, bold = false) {
    g.fillStyle = color
    g.font = (bold ? 'bold ' : '') + size + 'px sans-serif'
    g.textAlign = 'center'
    g.textBaseline = 'middle'
    g.fillText(label, x, y)
  }
  function button(
    label: string,
    x: number,
    y: number,
    w: number,
    act: () => void,
    primary = false,
    h = 44,
  ) {
    box(x, y + 2, w, h, '#ad8552', h / 2)
    box(x, y, w, h, primary ? ink : paper, h / 2)
    text(label, x, y, Math.min(17, w / (label.length + 1)), primary ? paper : ink, true)
    buttons.push({ x, y, w, h, act })
  }
  function row(y: number, items: Choice[], h = 40, inset = 10) {
    const step = (W - inset * 2 + 6) / items.length
    items.forEach(([label, act, primary], i) =>
      button(label, mid + step * (i + 0.5 - items.length * 0.5), y, step - 6, act, primary, h),
    )
  }
  function banner(label: string, y: number, color = paper, width = W - 32, h = 34) {
    box(mid, y, width, h, 'rgba(12,49,51,0.88)', h / 2)
    text(label, mid, y, Math.min(15, (width - 18) / Math.max(1, label.length)), color, true)
  }
  function magnify(game: Match, at: { x: number; y: number; i: number }) {
    const { x, y, i } = at,
      a = Math.max(73, Math.min(W - 73, x)),
      b = y > top + 194 ? y - 126 : y + 122
    const active = i >= 0 && !game.board[i]
    box(a, b, 134, 158, ink, 19)
    if (i >= 0) {
      g.save()
      g.beginPath()
      g.arc(a, b - 12, 59, 0, Math.PI * 2)
      g.clip()
      g.translate(a, b - 12)
      g.rotate(game.rig.now.angle)
      g.fillStyle = '#edbe85'
      g.fillRect(-100, -100, 200, 200)
      const x0 = xOf(i),
        z0 = zOf(i)
      g.lineWidth = 1
      g.strokeStyle = '#865329'
      for (let k = -7; k <= 7; k++) {
        g.beginPath()
        g.moveTo((k - x0) * 25, (-7 - z0) * 25)
        g.lineTo((k - x0) * 25, (7 - z0) * 25)
        g.moveTo((-7 - x0) * 25, (k - z0) * 25)
        g.lineTo((7 - x0) * 25, (k - z0) * 25)
        g.stroke()
      }
      for (const j of [...game.moves, ...(active ? [i] : [])]) {
        const side = game.board[j] || game.next
        g.fillStyle = side === 1 ? '#18253f' : '#fffdf1'
        g.beginPath()
        g.arc((xOf(j) - x0) * 25, (zOf(j) - z0) * 25, 9.5, 0, Math.PI * 2)
        g.fill()
      }
      g.strokeStyle = active ? '#008a72' : red
      g.lineWidth = 3
      g.beginPath()
      g.arc(0, 0, 13, 0, Math.PI * 2)
      g.stroke()
      g.restore()
    }
    text(i < 0 ? '松开取消' : active ? '松开落子' : '此处有子', a, i < 0 ? b : b + 62, 14, paper, true)
  }
  return { box, text, button, find, clear, row, banner, magnify }
}

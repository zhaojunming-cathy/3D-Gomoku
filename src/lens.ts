import { put } from './language'
import type { Match } from './game'
import { clamp } from './art'
import { $, by, preview } from './ui'

// Long-press on an intersection to opt into fine positioning. A quick tap
// and a regular camera drag keep their original behaviour. The lens reads a
// small 2D chart, so it doesn't need to copy the framebuffer on each move.
export function aimingLens(game: Match) {
  const box = by('lens')
  const chart = $<HTMLCanvasElement>('#aimChart')
  const glass = $<HTMLCanvasElement>('#aimGlass')
  const c = glass.getContext('2d')!
  let timer = 0,
    active = false,
    selected = -1
  function close() {
    clearTimeout(timer)
    timer = 0
    active = false
    selected = -1
    box.hidden = true
  }
  function aim(x: number, y: number, i: number) {
    game.hover = i
    game.pressed = i >= 0 && !game.board[i]
    const w = box.offsetWidth,
      h = box.offsetHeight
    const top = y > h + 52 ? y - h - 40 : y + 45
    box.style.transform =
      'translate3d(' +
      clamp(x - w / 2, 5, innerWidth - w - 5) +
      'px,' +
      clamp(top, 6, innerHeight - h - 6) +
      'px,0)'
    if (i === selected) return
    selected = i
    box.classList.toggle('blocked', !game.pressed)
    put(by('aimLabel'), i < 0 ? '松开取消' : game.board[i] ? '此处有子' : '松开落子')
    if (i < 0) return
    c.save()
    const half = glass.width / 2
    c.fillStyle = '#b48449'
    c.fillRect(0, 0, glass.width, glass.height)
    c.translate(half, half)
    c.rotate(game.rig.now.angle)
    const scale = glass.width / (40 * 4.9)
    c.scale(scale, scale)
    c.drawImage(chart, -((i % 15) + 1) * 40, -(Math.floor(i / 15) + 1) * 40)
    c.restore()
    c.beginPath()
    c.arc(half, half, glass.width / 9.2, 0, Math.PI * 2)
    c.strokeStyle = game.pressed ? '#15645a' : '#a93b23'
    c.lineWidth = 7
    c.stroke()
    if (game.pressed) {
      c.fillStyle = game.next === 1 ? '#192032' : '#fffcef'
      c.beginPath()
      c.arc(half, half, glass.width / 14, 0, Math.PI * 2)
      c.fill()
    }
  }
  return {
    get active() {
      return active
    },
    aim,
    close,
    hold(x: number, y: number, index: number) {
      close()
      if (index < 0) return
      timer = window.setTimeout(() => {
        if (game.phase !== 'ready' || $('dialog[open]') || document.hidden || !by('collection').hidden)
          return
        active = true
        preview('aimChart', game.moves)
        box.hidden = false
        aim(x, y, index)
      }, 240)
    },
  }
}

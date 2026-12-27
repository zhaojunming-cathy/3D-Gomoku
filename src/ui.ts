import { attribute, put, original } from './language'
import {
  createElement,
  Play,
  Pause,
  Home,
  Expand,
  Shrink,
  Volume2,
  VolumeX,
  Music2,
  Settings,
  RotateCcw,
  Undo2,
  PawPrint,
  UsersRound,
  Sparkles,
  Eye,
  Orbit,
  Scan,
  X,
  ArrowLeft,
  Waves,
  CircleHelp,
  BookOpen,
  ChevronLeft,
  ChevronRight,
  ChevronDown,
  MountainSnow,
  ScrollText,
  Repeat2,
  Focus,
  Link2,
  Copy,
  Share2,
  QrCode,
  Globe2,
  Flag,
} from 'lucide'
import { file } from './files'
import { xOf, zOf } from './rules.ts'
const icons: Record<string, typeof Eye> = {
  pause: Pause,
  play: Play,
  home: Focus,
  house: Home,
  expand: Expand,
  shrink: Shrink,
  sound: Volume2,
  mute: VolumeX,
  notes: Music2,
  settings: Settings,
  replay: RotateCcw,
  undo: Undo2,
  paw: PawPrint,
  people: UsersRound,
  stars: Sparkles,
  eye: Eye,
  orbit: Orbit,
  top: Scan,
  exit: X,
  back: ArrowLeft,
  wave: Waves,
  help: CircleHelp,
  book: BookOpen,
  prev: ChevronLeft,
  next: ChevronRight,
  down: ChevronDown,
  scene: MountainSnow,
  scroll: ScrollText,
  turn: Repeat2,
  link: Link2,
  copy: Copy,
  share: Share2,
  qr: QrCode,
  globe: Globe2,
  flag: Flag,
}
export const $ = <T extends HTMLElement = HTMLElement>(s: string) => document.querySelector<T>(s)!
export const by = (id: string) => document.getElementById(id)!
export const checkbox = (id: string) => $<HTMLInputElement>('#' + id)
export const button = (id: string) => $<HTMLButtonElement>('#' + id)
export function setIcon(el: HTMLElement, key: string) {
  el.querySelector('svg')?.remove()
  const icon = createElement(icons[key])
  icon.setAttribute('aria-hidden', 'true')
  el.prepend(icon)
  if (el.title) attribute(el, 'aria-label', original(el, 'title'))
}
const vector = (id: string, box: string) =>
  '<svg aria-hidden="true" viewBox="' +
  box +
  '" preserveAspectRatio="none"><use href="#' +
  id +
  '"/></svg>'
export function plate(el: HTMLElement, label: string) {
  el.innerHTML = vector('silk', '0 0 320 64') + '<span></span>'
  put(el.lastElementChild!, label)
}
export function stars(n: number) {
  return (
    '<span class="stars" aria-label="' +
    n +
    ' 星">' +
    [1, 2, 3]
      .map((k) => '<i class="' + (n >= k ? 'lit' : '') + '">' + vector('wish', '0 0 40 40') + '</i>')
      .join('') +
    '</span>'
  )
}
export const backdrop = (key: string) => 'url("' + file(key) + '")'
export function face(el: HTMLElement, index: number) {
  if (el.dataset.fox === String(index)) return
  el.dataset.fox = String(index)
  el.style.backgroundImage = 'var(--faces)'
  el.style.backgroundPosition = (index % 3) * 50 + '% ' + (index < 3 ? 0 : 100) + '%'
}
export function ornaments() {
  for (const el of document.querySelectorAll<HTMLElement>('[data-i]')) setIcon(el, el.dataset.i!)
  for (const el of document.querySelectorAll<HTMLElement>('.plaque')) plate(el, el.textContent!.trim())
  document.documentElement.style.setProperty('--relics', backdrop('relics'))
  document.documentElement.style.setProperty('--faces', backdrop('faces'))
  for (let i = 0; i < 15; i++) {
    const el = document.createElement('i')
    el.style.cssText =
      'left:' +
      ((i * 71 + 3) % 100) +
      '%;animation-delay:-' +
      i * 1.81 +
      's;animation-duration:' +
      (10 + (i % 6) * 2) +
      's'
    $('.petals').append(el)
  }
}
let timer = 0
export function notice(message: string) {
  put(by('notice'), message)
  by('notice').hidden = false
  clearTimeout(timer)
  timer = window.setTimeout(() => (by('notice').hidden = true), 2200)
}

export function preview(
  id: string,
  moves: number[],
  review?: { from: number; points: number[]; line?: number[] },
) {
  const canvas = $<HTMLCanvasElement>('#' + id)
  const c = canvas.getContext('2d')!
  const side = canvas.width
  c.setTransform(side / 320, 0, 0, side / 320, 0, 0)
  const parchment = c.createLinearGradient(0, 0, 320, 320)
  parchment.addColorStop(0, '#efbf7e')
  parchment.addColorStop(0.55, '#ffe0a5')
  parchment.addColorStop(1, '#d99d5e')
  c.fillStyle = parchment
  c.fillRect(0, 0, 320, 320)
  c.strokeStyle = '#965820'
  c.lineWidth = 1.1
  c.strokeRect(9, 9, 302, 302)
  c.lineWidth = id === 'mapDiagram' ? 2.8 : 1.18
  for (let i = 20; i <= 300; i += 20) {
    c.beginPath()
    c.moveTo(i, 20)
    c.lineTo(i, 300)
    c.moveTo(20, i)
    c.lineTo(300, i)
    c.stroke()
  }
  const dot = (x: number, y: number, r: number) => {
    c.beginPath()
    c.arc(x, y, r, 0, Math.PI * 2)
    c.fill()
  }
  c.fillStyle = '#82471c'
  for (const [x, y] of [
    [80, 80],
    [240, 80],
    [160, 160],
    [80, 240],
    [240, 240],
  ])
    dot(x, y, 3.6)
  moves.forEach((i, k) => {
    const x = xOf(i) * 20 + 160,
      y = zOf(i) * 20 + 160
    const gloss = c.createRadialGradient(x - 3, y - 4, 0, x, y, 10)
    gloss.addColorStop(0, k % 2 ? '#ffffff' : '#706479')
    gloss.addColorStop(0.5, k % 2 ? '#fffdf5' : '#2a293c')
    gloss.addColorStop(1, k % 2 ? '#d0bca3' : '#0a0713')
    c.fillStyle = '#552b1666'
    dot(x, y + 2, 9.8)
    c.fillStyle = gloss
    dot(x, y, 9.6)
    if (review && k >= review.from) {
      const last = k === moves.length - 1
      if (last) {
        c.lineWidth = 2.1
        c.strokeStyle = '#c1381f'
        c.beginPath()
        c.arc(x, y, 9.35, 0, 2 * Math.PI)
        c.stroke()
      }
      if (last || moves.length - review.from <= 18) {
        const n = k - review.from + 1
        c.font = 'bold ' + (n > 99 ? 8 : n > 9 ? 10 : 12) + 'px Arial,sans-serif'
        c.textAlign = 'center'
        c.textBaseline = 'middle'
        c.fillStyle = k % 2 ? '#212f37' : '#ffeecc'
        c.fillText(String(n), x, y + 0.5)
      }
    }
  })
  if (!review) return
  c.fillStyle = '#b82d17'
  for (const i of review.points) {
    const x = xOf(i) * 20 + 160,
      y = zOf(i) * 20 + 160
    c.strokeStyle = '#a02d16'
    c.lineWidth = 1.8
    c.beginPath()
    c.arc(x, y, 7.9, 0, 2 * Math.PI)
    c.stroke()
    dot(x, y, 2.8)
  }
  if (review.line) {
    const a = review.line[0],
      b = review.line.at(-1)!
    c.strokeStyle = '#d94320bb'
    c.lineWidth = 2.5
    c.beginPath()
    c.moveTo(xOf(a) * 20 + 160, zOf(a) * 20 + 160)
    c.lineTo(xOf(b) * 20 + 160, zOf(b) * 20 + 160)
    c.stroke()
  }
}

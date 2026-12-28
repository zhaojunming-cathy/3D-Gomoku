import { Session } from './match'
import { makeBoard, angle } from './board'
import {
  Journey,
  challenge,
  today,
  keepers,
  count,
  sideName,
  goalText,
  rating,
  type Round,
} from '../journey'
import { xOf, zOf, id, inside } from '../rules'
import { installPlatform } from '../platform'
import { languagePreference } from '../platform/language'
type Touch = { clientX: number; clientY: number }
type Audio = { src: string; loop: boolean; play(): void; pause(): void; volume: number }
declare const tt: {
  checkScene?(options: { scene: 'sidebar'; success: (value: { isExist: boolean }) => void }): void
  navigateToScene?(options: { scene: 'sidebar'; fail: () => void }): void
  showToast?(options: { title: string; icon: 'none' }): void
  createCanvas(): HTMLCanvasElement
  createImage(): HTMLImageElement
  createInnerAudioContext(): Audio
  getSystemInfoSync(): {
    windowWidth: number
    windowHeight: number
    pixelRatio: number
    safeArea?: { top: number; bottom: number }
  }
  getStorageSync(key: string): unknown
  setStorageSync(key: string, value: string): void
  removeStorageSync(key: string): void
  onTouchEnd(f: (e: { changedTouches: Touch[] }) => void): void
  onTouchStart(f: (e: { touches: Touch[] }) => void): void
  onTouchCancel(f: () => void): void
  onHide(f: () => void): void
  onShow(f: () => void): void
}
const screen = tt.createCanvas(),
  sys = tt.getSystemInfoSync()
const W = sys.windowWidth,
  H = sys.windowHeight,
  r = Math.min(2, sys.pixelRatio || 1)
screen.width = Math.round(W * r)
screen.height = Math.round(H * r)
const g = screen.getContext('2d')!
g.scale(r, r)
const store = {
  getItem(k: string) {
    const v = tt.getStorageSync(k)
    return typeof v === 'string' ? v : null
  },
  setItem(k: string, v: string) {
    tt.setStorageSync(k, v)
  },
  removeItem(k: string) {
    tt.removeStorageSync(k)
  },
}
installPlatform({ channel: 'douyin', fullscreen: false, friends: false, progress: store })
const lang = languagePreference('douyin', store).resolve().automatic
const journal = new Journey(store),
  board = makeBoard(() => tt.createCanvas())
const ink = '#143f3e',
  paper = '#fff7dc',
  gold = '#f5cf85',
  red = '#ab482d'
const top = Math.max(60, (sys.safeArea?.top ?? 20) + 42),
  bottom = Math.min(sys.safeArea?.bottom ?? H, H) - 12
const span = bottom - top,
  mid = W / 2,
  S = Math.min(W - 24, span - 198),
  cy = top + span * 0.46,
  unit = S / 16
let mode: 'home' | 'game' | 'levels' | 'rivals' | 'replace' = 'home'
let session: Session,
  chapter = 0,
  tilted = true,
  hint = -1,
  hidden = false,
  pending: Round | undefined
let sidebar = false,
  flipped = false,
  review = -1
let task: ReturnType<typeof setTimeout> | undefined,
  music: Audio | undefined,
  sound = false
const images: Record<string, HTMLImageElement> = {}
const buttons: { x: number; y: number; w: number; h: number; act: () => void }[] = []
function log() {
  console.log(
    'YIJING',
    JSON.stringify({
      mode,
      lang,
      sidebar,
      flipped,
      review,
      tilted,
      three: board.active,
      ply: session?.ply,
      last: session?.moves.slice(-1)[0],
      end: session?.outcome?.solved,
      stars: journal.earned,
      hint,
    }),
  )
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
function backdrop(key: string) {
  g.fillStyle = '#f4ecd6'
  g.fillRect(0, 0, W, H)
  if (!images[key]) {
    const image = tt.createImage()
    images[key] = image
    image.onload = () => {
      if (key === (mode === 'game' ? 'scape' + session.round.fox : 'mobile')) draw()
    }
    image.onerror = () => console.warn('Image load failed', key)
    image.src = key + '.jpg'
  }
  const im = images[key]
  if (im.width && im.height) {
    const f = Math.max(W / im.width, H / im.height)
    g.drawImage(im, (W - im.width * f) / 2, 0, im.width * f, im.height * f)
  }
}
function home() {
  clearTimeout(task)
  mode = 'home'
  draw()
}
function begin(round: Round, resume = false) {
  if (!resume && journal.current?.played?.length) {
    pending = round
    mode = 'replace'
    draw()
    return
  }
  clearTimeout(task)
  session = new Session(round)
  flipped = false
  review = -1
  mode = 'game'
  hint = -1
  sync()
}
function sync() {
  clearTimeout(task)
  const s = session,
    o = s.outcome
  if (o) journal.complete(s.round, o.winner, o.solved, rating(!!s.round.hinted, !!s.round.rewound))
  else {
    journal.current = s.snapshot()
    journal.store()
  }
  draw()
  if (!hidden && !o && !s.human)
    task = setTimeout(() => {
      if (!hidden && mode === 'game' && session === s && s.play(s.suggest())) sync()
    }, 360)
}
function toggle() {
  try {
    if (!music) {
      music = tt.createInnerAudioContext()
      music.loop = true
      music.volume = 0.35
      music.src = 'garden.mp3'
    }
    if (sound) music.pause()
    else music.play()
    sound = !sound
  } catch {
    sound = false
  }
  draw()
}
function draw() {
  buttons.length = 0
  if (mode === 'game') playfield()
  else {
    backdrop('mobile')
    if (mode === 'home') {
      const step = Math.min(60, span * 0.089),
        base = bottom - step * 3.5
      box(mid, base - step * 0.05, W - 34, step * 1.72, 'rgba(255,248,224,0.90)', 20)
      text('弈 境 · 灵 棋', mid, base - step * 0.3, Math.min(32, step * 0.59), ink, true)
      text(
        '五 子 棋    /    ' + journal.cleared + ' 关    ·    ' + journal.earned + ' 星',
        mid,
        base + step * 0.34,
        14,
        red,
      )
      const gap = (W - 48) / 2
      button(
        journal.current?.played?.length ? '继续棋局' : '开始闯关　·　第 ' + (journal.next + 1) + ' 关',
        mid,
        base + step,
        W - 40,
        () =>
          journal.current?.played?.length
            ? begin(journal.current, true)
            : begin(challenge(journal.next)),
        true,
        step * 0.8,
      )
      for (const [i, label] of ['关卡图卷', '每日一局', '人机对弈', '同屏双人'].entries()) {
        button(
          label,
          mid + ((i % 2 ? 1 : -1) * (gap + 8)) / 2,
          base + (2 + Math.floor(i / 2)) * step,
          gap,
          () => {
            if (i === 0) {
              chapter = Math.floor(journal.next / 12)
              mode = 'levels'
              draw()
            }
            if (i === 1) begin(challenge(today()))
            if (i === 2) {
              mode = 'rivals'
              draw()
            }
            if (i === 3) begin({ mode: 'pair', side: 1, fox: 0 })
          },
          false,
          step * 0.8,
        )
      }
      if (sidebar)
        button(
          '侧边栏',
          55,
          top + 46,
          82,
          () =>
            tt.navigateToScene?.({
              scene: 'sidebar',
              fail: () => tt.showToast?.({ title: '暂时无法打开侧边栏', icon: 'none' }),
            }),
          false,
          35,
        )
      button(sound ? '音乐开' : '音乐关', 55, top, 82, toggle, false, 35)
    } else {
      const y = top + span * 0.52,
        u = Math.min(62, span / 8)
      box(mid, y, W - 30, u * 7.55, 'rgba(255,248,224,0.97)', 24)
      if (mode === 'replace') {
        text('替换未完成的棋局？', mid, y - u, 21, ink, true)
        button(
          '开始新局',
          mid,
          y + u * 0.25,
          W - 90,
          () => {
            journal.current = undefined
            begin(pending!)
          },
          true,
        )
        button('取消', mid, y + u * 1.3, W - 90, home)
      } else if (mode === 'levels') {
        text(keepers[chapter].chapter, mid, y - 3 * u, 22, ink, true)
        for (const dir of [-1, 1])
          button(
            dir < 0 ? '上一卷' : '下一卷',
            mid + dir * (mid - 62),
            y - 3 * u,
            70,
            () => {
              chapter = (chapter + dir + 5) % 5
              draw()
            },
            false,
            34,
          )
        for (let i = 0; i < 12; i++) {
          const k = chapter * 12 + i,
            x = mid + (((i % 3) - 1) * (W - 58)) / 3,
            Y = y + (Math.floor(i / 3) - 1.72) * u
          button(
            String(k + 1) + (journal.stars[k] ? '　' + '★'.repeat(journal.stars[k]) : ''),
            x,
            Y,
            (W - 74) / 3,
            () => begin(challenge(k)),
            k === journal.next,
            u * 0.74,
          )
        }
      } else {
        text('选择对手', mid, y - 3 * u, 22, ink, true)
        keepers.forEach((v, i) =>
          button(
            v.name + '　 ·　' + v.rank,
            mid,
            y + (i - 2) * u,
            W - 84,
            () => begin({ mode: 'game', side: 1, fox: i }),
            i === 0,
            u * 0.78,
          ),
        )
      }
      if (mode !== 'replace') button('返回主庭', mid, y + 3 * u, W - 90, home, false, u * 0.72)
    }
  }
  log()
}
function scaleY() {
  return tilted && board.active ? Math.cos(angle) : 1
}
function playfield() {
  const s = session,
    p = s.puzzle,
    o = s.outcome,
    k = s.round.key
  backdrop('scape' + s.round.fox)
  const title = p
    ? (typeof k === 'number' ? '第 ' + (k + 1) + ' 关 · ' : '') + p.title
    : s.round.mode === 'pair'
      ? '同屏双人'
      : '对弈 · ' + keepers[s.round.fox].name
  const reviewing = review >= 0
  const visible = reviewing ? s.moves.slice(0, s.start.length + review) : s.moves
  const orient = (i: number) => (flipped ? 224 - i : i)
  const header = cy - S / 2 - 42
  box(mid, header, W - 24, 63, ink)
  text(title, mid, header - 12, 19, paper, true)
  text(
    reviewing
      ? '复盘 · ' + review + ' / ' + s.ply
      : o
        ? '终局'
        : !s.human
          ? '对手思考中…'
          : sideName(s.side) +
            '棋落子' +
            (p ? '　·　' + goalText(p, s.remaining) : '　·　第 ' + (s.ply + 1) + ' 手'),
    mid,
    header + 13,
    14,
    gold,
  )
  g.save()
  g.translate(mid, cy)
  g.scale(unit, unit)
  board.draw(g, visible.map(orient), tilted)
  const mark = (i: number, color: string, radius: number) => {
    g.beginPath()
    g.arc(xOf(orient(i)), zOf(orient(i)) * scaleY(), radius, 0, 7)
    g.fillStyle = color
    g.fill()
  }
  if (visible.length > s.start.length) mark(visible[visible.length - 1], '#db5336', 0.13)
  if (o && !reviewing) for (const i of o.line) mark(i, '#faac28', 0.18)
  const point = hint >= 0 ? hint : k === 0 && !s.ply ? p!.line[0] : -1
  if (point >= 0 && !o) {
    mark(point, '#b43c20', 0.36)
    mark(point, '#fff6b5', 0.21)
  }
  g.restore()
  const y = cy + S / 2 + 31,
    h = Math.min(46, (bottom - y) / 1.8)
  if (reviewing) {
    for (const [i, label] of ['初始', '上一步', '下一步', '结束'].entries())
      button(
        label,
        (W * (i + 0.5)) / 4,
        y,
        W / 4 - 9,
        () => {
          review = [0, Math.max(0, review - 1), Math.min(s.ply, review + 1), -1][i]
          draw()
        },
        i === 2,
        40,
      )
    return
  }
  if (o) {
    const title = p
      ? o.solved
        ? '破局成功　' + '★'.repeat(rating(!!s.round.hinted, !!s.round.rewound))
        : '未能破局'
      : o.winner
        ? (o.winner === 1 ? '黑' : '白') + '棋获胜'
        : '和棋'
    box(mid, y, W - 32, 42, ink)
    text(title, mid, y, 18, gold, true)
    const next = o.solved && typeof k === 'number' && k < count - 1 ? k + 1 : undefined
    button('主庭', W * 0.15, bottom - h / 2, W * 0.25, home, false, h)
    button(
      '复盘',
      W * 0.425,
      bottom - h / 2,
      W * 0.25,
      () => {
        review = s.ply
        draw()
      },
      false,
      h,
    )
    button(
      next !== undefined ? '下一关' : '再来一局',
      W * 0.775,
      bottom - h / 2,
      W * 0.4,
      () =>
        begin(
          next !== undefined
            ? challenge(next)
            : p
              ? challenge(p.key)
              : { mode: s.round.mode, side: 1, fox: s.round.fox },
        ),
      true,
      h,
    )
  } else {
    for (const [i, label] of [
      '主庭',
      '悔棋',
      '提示',
      board.active ? (tilted ? '俯视' : '立体') : '音乐',
    ].entries()) {
      button(
        label,
        (W * (i + 0.5)) / 4,
        y,
        W / 4 - 9,
        () => {
          if (i === 0) return home()
          if (i === 1) {
            hint = -1
            s.undo()
            return sync()
          }
          if (i === 2 && s.human) {
            hint = s.suggest()
            s.round.hinted = true
            return sync()
          }
          if (i === 3) {
            if (board.active) tilted = !tilted
            else toggle()
          }
          draw()
        },
        i === 2,
        40,
      )
    }
    box(mid, bottom - 21, W - 28, 39, 'rgba(255,248,224,0.94)')
    text(
      !journal.writable
        ? '存档不可用，请勿退出'
        : point >= 0
          ? '点击金色标记处落子'
          : p?.defend
            ? '堵住对方所有成五点'
            : '先连五子获胜　·　横滑可转向',
      mid,
      bottom - 21,
      14,
    )
  }
}
let down: Touch | undefined
tt.onTouchStart((e) => {
  down = e.touches.length === 1 ? e.touches[0] : undefined
})
tt.onTouchCancel(() => {
  down = undefined
})
tt.onTouchEnd((e) => {
  const t = e.changedTouches[0],
    a = down
  down = undefined
  if (!a || !t || hidden) return
  const dx = Math.abs(t.clientX - a.clientX),
    dy = Math.abs(t.clientY - a.clientY)
  if (mode === 'game' && Math.abs(a.clientY - cy) < S / 2 && dx > 65 && dx > 2 * dy) {
    flipped = !flipped
    draw()
    return
  }
  if (Math.hypot(dx, dy) > 12) return
  const x = t.clientX,
    y = t.clientY
  const b = buttons.find((b) => Math.abs(x - b.x) <= b.w / 2 && Math.abs(y - b.y) <= b.h / 2)
  if (b) return b.act()
  if (mode !== 'game' || session.outcome || !session.human) return
  const col = Math.round((x - mid) / unit),
    row = Math.round((y - cy) / unit / scaleY())
  if (inside(col, row) && session.play(flipped ? 224 - id(col, row) : id(col, row))) {
    hint = -1
    sync()
  }
})
tt.onHide(() => {
  hidden = true
  down = undefined
  clearTimeout(task)
  music?.pause()
})
tt.onShow(() => {
  hidden = false
  if (sound) music?.play()
  if (mode === 'game' && !session.outcome) sync()
  else draw()
})
draw()

if (tt.navigateToScene)
  tt.checkScene?.({
    scene: 'sidebar',
    success: (res) => {
      sidebar = !!res.isExist
      if (mode === 'home') draw()
    },
  })

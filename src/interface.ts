import * as T from 'three'
import {
  createElement,
  Play,
  Pause,
  Camera,
  Home,
  Expand,
  Shrink,
  Volume2,
  VolumeX,
  Settings2,
  RotateCcw,
  Undo2,
  PawPrint,
  UsersRound,
  Sparkles,
  Eye,
  Orbit,
  Scan,
  Plus,
  X,
  ArrowLeft,
  Flame,
  Waves,
  CircleHelp,
} from 'lucide'
import { V, clamp } from './art'
import { Match, type Mode } from './game'
import { id, inside } from './rules.ts'
const icons: Record<string, typeof Camera> = {
  pause: Pause,
  play: Play,
  cam: Camera,
  home: Home,
  expand: Expand,
  shrink: Shrink,
  sound: Volume2,
  mute: VolumeX,
  settings: Settings2,
  replay: RotateCcw,
  undo: Undo2,
  paw: PawPrint,
  people: UsersRound,
  stars: Sparkles,
  eye: Eye,
  orbit: Orbit,
  top: Scan,
  new: Plus,
  exit: X,
  back: ArrowLeft,
  flame: Flame,
  wave: Waves,
  help: CircleHelp,
}
const $ = <T extends HTMLElement = HTMLElement>(s: string) => document.querySelector<T>(s)!
const by = (id: string) => $('#' + id)
const checkbox = (id: string) => $<HTMLInputElement>('#' + id)
const button = (id: string) => $<HTMLButtonElement>('#' + id)
function setIcon(el: HTMLElement, key: string) {
  el.querySelector('svg')?.remove()
  el.prepend(createElement(icons[key]))
  if (el.title) el.setAttribute('aria-label', el.title)
}
type Options = { level: number; quality: number; movie: boolean; music: boolean; mute: boolean }
export function wire(game: Match, renderer: T.WebGLRenderer, resize: (q: number) => void) {
  const { audio, rig, fox } = game
  const dialog = $<HTMLDialogElement>('#menu'),
    camera = by('cameraMenu')
  const talk = by('talk'),
    guide = by('guide')
  const target = new V()
  const canvas = renderer.domElement
  const modes = ['home', 'top', 'close', 'fox', 'tour']
  const settings: Options = { level: 1, quality: 1, movie: game.cinema, music: true, mute: false }
  try {
    Object.assign(settings, JSON.parse(localStorage.getItem('yijing_options') || '{}'))
  } catch {}
  const save = () => {
    try {
      localStorage.setItem('yijing_options', JSON.stringify(settings))
    } catch {}
  }
  for (const el of document.querySelectorAll<HTMLElement>('[data-i]')) setIcon(el, el.dataset.i!)
  checkbox('movie').checked = game.cinema = settings.movie
  checkbox('music').checked = audio.bgm = settings.music
  audio.muted = settings.mute
  setIcon(by('sound'), audio.muted ? 'mute' : 'sound')
  $<HTMLSelectElement>('#level').selectedIndex = game.difficulty = settings.level
  $<HTMLSelectElement>('#quality').selectedIndex = settings.quality
  resize(settings.quality)
  let hintTimer = 0
  function notice(text: string) {
    by('notice').textContent = text
    by('notice').hidden = false
    clearTimeout(hintTimer)
    hintTimer = window.setTimeout(() => (by('notice').hidden = true), 2000)
  }
  function update() {
    const { phase, mode, playingMovie, endedGame, moves, winner } = game
    const pair = mode === 'pair',
      black = phase === 'flying' ? game.next === 2 : game.next === 1
    by('mode').textContent =
      mode === 'intro'
        ? '墨灵唤龙'
        : mode === 'rival'
          ? '玉兔引凤'
          : pair
            ? '同屏双人'
            : '云庭 · ' + game.difficultyNames[game.difficulty]
    by('moves').textContent = (game.demo ? '试演 · ' : '') + moves.length + ' 手'
    by('turn').classList.toggle('white', !black)
    by('turn').hidden = endedGame
    $('#turn b').textContent =
      phase === 'thinking'
        ? '阿栗思考中…'
        : phase === 'flying'
          ? black
            ? '墨灵落子'
            : '玉兔落子'
          : pair
            ? black
              ? '黑方 · 墨灵'
              : '白方 · 玉兔'
            : '轮到你 · 黑棋'
    $('#turn small').textContent =
      game.networkInfo || (game.message && !game.demo ? '上一手 · ' + game.message : '')
    $('#talk span').textContent = game.speech
    talk.hidden = !game.speech
    by('return').hidden = !game.demo || !game.saved
    button('undo').disabled = moves.length <= game.base
    button('demo').disabled = !game.demo && (phase === 'thinking' || phase === 'flying')
    by('freeze').hidden = by('skip').hidden = !playingMovie
    by('photoHint').hidden = !game.frozen
    $('#freeze span').textContent = game.frozen ? '继续' : '定格'
    setIcon(by('freeze'), game.frozen ? 'play' : 'pause')
    document.body.classList.toggle('movie', playingMovie)
    by('result').hidden = !endedGame || playingMovie
    $('#result strong').textContent = winner === 1 ? '墨灵胜' : winner === 2 ? '玉兔胜' : '和棋'
    $('#result small').textContent = winner
      ? (winner === 1 ? '苍龙破云' : '金凤燎原') + ' · ' + moves.length + ' 手'
      : '不分伯仲'
    by('again').hidden = !winner
    by('rematch').textContent = game.saved ? '回到原局' : game.demo ? '从空盘开始' : '再来一局'
    guide.hidden = endedGame
    const intro =
      game.hint >= 0
        ? moves.length === game.base
          ? '点金圈，让三只墨灵连成四子'
          : '点另一端的金圈，唤醒苍龙'
        : '自由落子 · 五子相连唤醒苍龙'
    $('#guide span').textContent =
      phase === 'thinking'
        ? '阿栗正准备出招'
        : phase === 'flying'
          ? '棋灵正在入阵'
          : mode === 'intro'
            ? intro
            : mode === 'rival'
              ? '试着封住四只玉兔的一端'
              : moves.length === 0
                ? '点交叉处落子 · 拖动环视'
                : moves.length < 7
                  ? '双击棋灵近看 · 按 R 归位'
                  : '横、竖或斜向连成五子'
  }
  game.change = update
  const showPanel = (name: string) => {
    camera.hidden = true
    for (const section of dialog.querySelectorAll('section'))
      section.hidden = section.id !== name + 'Panel'
    by('newInfo').textContent =
      (game.moves.length && !game.endedGame && !game.demo) || game.saved
        ? '开始后将替换当前对局。'
        : '黑方先手，横竖斜连成五子或更多即胜。'
    dialog.showModal()
  }
  for (const id of ['settings', 'help', 'new', 'demo']) by(id).onclick = () => showPanel(id)
  by('cancel').onclick = () => dialog.close()
  for (const b of document.querySelectorAll<HTMLElement>('.done')) b.onclick = () => dialog.close()
  dialog.onclick = (e) => {
    if (e.target !== dialog) return
    const r = dialog.getBoundingClientRect()
    if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom)
      dialog.close()
  }
  dialog.onclose = () => {
    canvas.focus({ preventScroll: true })
  }
  for (const el of document.querySelectorAll<HTMLElement>('[data-mode]')) {
    el.onclick = () => {
      dialog.close()
      game.begin(el.dataset.mode as Mode)
    }
  }
  by('undo').onclick = () => game.undo()
  by('return').onclick = () => game.back()
  by('again').onclick = () => game.replay()
  by('rematch').onclick = () =>
    game.saved ? game.back() : game.begin(game.mode === 'pair' ? 'pair' : 'game')
  by('freeze').onclick = () => game.toggleFreeze()
  by('skip').onclick = () => game.skip()
  by('music').onchange = () => {
    settings.music = audio.bgm = checkbox('music').checked
    audio.update()
    save()
  }
  by('sound').onclick = () => {
    settings.mute = audio.muted = !audio.muted
    setIcon(by('sound'), audio.muted ? 'mute' : 'sound')
    audio.update()
    save()
  }
  by('fs').onclick = async () => {
    try {
      if (document.fullscreenElement) await document.exitFullscreen()
      else await document.documentElement.requestFullscreen()
    } catch {
      notice('此窗口暂不支持全屏')
    }
  }
  document.onfullscreenchange = () => setIcon(by('fs'), document.fullscreenElement ? 'shrink' : 'expand')
  by('quality').onchange = () => {
    settings.quality = $<HTMLSelectElement>('#quality').selectedIndex
    resize(settings.quality)
    save()
  }
  by('movie').onchange = () => {
    settings.movie = game.cinema = checkbox('movie').checked
    save()
  }
  by('level').onchange = () => {
    settings.level = game.difficulty = $<HTMLSelectElement>('#level').selectedIndex
    save()
    update()
  }
  by('network').textContent = '当前为离线模式。运行“启动弈境.command”后可选用 DeepSeek。'
  if (location.protocol === 'http:' && ['127.0.0.1', 'localhost'].includes(location.hostname)) {
    void fetch('/api/status')
      .then((r) => r.json())
      .then(({ enabled }) => {
        checkbox('llm').disabled = !enabled
        by('network').textContent = enabled
          ? '仅在与阿栗正式对弈时发送棋局和候选落点，按你的 API 账户计费。超时自动改用本地 AI。'
          : '未配置密钥，当前使用本地 AI。'
      })
      .catch(() => {})
  }
  by('llm').onchange = () => {
    game.online = checkbox('llm').checked
    if (!game.online) {
      game.abort?.abort()
      game.networkInfo = ''
    }
    update()
  }
  by('view').onclick = () => {
    camera.hidden = !camera.hidden
  }
  function preset(mode: string) {
    game.directing = false
    camera.hidden = true
    rig.preset(mode, game.focus, game.reduced ? 0 : 0.8)
    if (mode === 'close') notice('拖动环视 · 按 R 回到棋盘')
  }
  by('home').onclick = () => preset('home')
  for (const el of document.querySelectorAll<HTMLElement>('[data-view]'))
    el.onclick = () => preset(el.dataset.view!)
  document.addEventListener('pointerdown', (e) => {
    if (!(e.target as HTMLElement).closest('#view,#cameraMenu')) camera.hidden = true
    if (!game.frozen && !(e.target as HTMLElement).closest('#sound')) audio.unlock()
  })
  addEventListener('keydown', (e) => {
    if (e.metaKey || e.altKey || e.ctrlKey || dialog.open || e.repeat) return
    const key = e.key.toLowerCase()
    if (e.code === 'Space' && game.playingMovie) {
      e.preventDefault()
      game.toggleFreeze()
      return
    }
    if (key === 'escape') {
      camera.hidden = true
      if (game.playingMovie) game.skip()
    }
    if (key === 'h') document.body.classList.toggle('clean')
    if (key === 'r') preset('home')
    if (key === 'v' && !game.playingMovie) camera.hidden = !camera.hidden
    if (key === 'z' && !game.playingMovie) game.undo()
    if (/^[1-5]$/.test(key)) preset(modes[+key - 1])
  })
  const ray = new T.Raycaster(),
    ground = new T.Plane(new V(0, 1, 0), 0)
  const p = new T.Vector2()
  const pointers = new Map<number, T.Vector2>()
  let dragged = false,
    start = p.clone(),
    buttonIndex = 0
  const hit = new V(),
    foxHead = new V()
  const ball = new T.Sphere(new V(), 0.405),
    head = new T.Sphere(foxHead, 1.96)
  function pick(x: number, y: number) {
    if (rig.camera.position.y < 0.03) return -1
    p.set((2 * x) / innerWidth - 1, 1 - (2 * y) / innerHeight)
    ray.setFromCamera(p, rig.camera)
    const point = ray.ray.intersectPlane(ground, hit)
    let item = -1,
      dist = point ? point.distanceTo(ray.ray.origin) : Infinity
    if (point && inside(Math.round(point.x), Math.round(point.z))) {
      item = id(Math.round(point.x), Math.round(point.z))
    }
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
    return item
  }
  canvas.oncontextmenu = (e) => e.preventDefault()
  canvas.onpointerdown = (e) => {
    canvas.setPointerCapture(e.pointerId)
    pointers.set(e.pointerId, new T.Vector2(e.clientX, e.clientY))
    if (pointers.size === 1) {
      start.set(e.clientX, e.clientY)
      dragged = false
      buttonIndex = e.button
    } else dragged = true
  }
  canvas.onpointermove = (e) => {
    const here = new T.Vector2(e.clientX, e.clientY),
      prev = pointers.get(e.pointerId)
    if (!prev) {
      if (e.pointerType === 'mouse' && game.phase === 'ready') {
        const h = pick(here.x, here.y)
        game.hover = h
        canvas.style.cursor = h === -1 ? 'grab' : 'pointer'
      }
      return
    }
    if (!dragged && here.distanceTo(start) < 5) return
    dragged = true
    game.directing = false
    game.hover = -1
    canvas.style.cursor = 'grabbing'
    const dx = here.x - prev.x,
      dy = here.y - prev.y
    if (pointers.size > 1) {
      const other = Array.from(pointers.values()).find((pt) => pt !== prev)!
      rig.zoom(clamp(prev.distanceTo(other) / Math.max(0.01, here.distanceTo(other)), 0.55, 2))
      rig.pan(dx * 0.5, dy * 0.5)
    } else if (buttonIndex === 2 || e.shiftKey || buttonIndex === 1) rig.pan(dx, dy)
    else rig.orbit(dx, dy)
    prev.copy(here)
  }
  canvas.onpointerup = (e) => {
    if (!pointers.has(e.pointerId)) return
    pointers.delete(e.pointerId)
    if (!dragged && buttonIndex === 0 && !game.playingMovie && !game.endedGame) {
      const h = pick(e.clientX, e.clientY)
      if (h === -2) game.tapFox()
      else game.tap(h)
    }
    canvas.style.cursor = 'grab'
    if (!pointers.size) game.hover = -1
  }
  canvas.onpointercancel = (e) => pointers.delete(e.pointerId)
  canvas.onlostpointercapture = (e) => pointers.delete(e.pointerId)
  canvas.onpointerleave = () => {
    game.hover = -1
  }
  canvas.addEventListener(
    'wheel',
    (e) => {
      e.preventDefault()
      game.directing = false
      rig.zoom(Math.exp(clamp(e.deltaY * (e.ctrlKey ? 0.009 : 0.00114), -0.46, 0.46)))
    },
    { passive: false },
  )
  let prevSpeech = ''
  let tw = 0,
    th = 0
  return () => {
    if (!game.speech || game.playingMovie) {
      talk.hidden = true
      return
    }
    fox.head.getWorldPosition(foxHead)
    const projected = foxHead.project(rig.camera)
    if (
      !fox.root.visible ||
      fox.root.userData.opacity < 0.95 ||
      Math.abs(projected.x) > 0.92 ||
      Math.abs(projected.y) > 1 ||
      projected.z > 1
    ) {
      talk.hidden = true
      return
    }
    talk.hidden = false
    if (prevSpeech !== game.speech || !tw) {
      tw = talk.offsetWidth
      th = talk.offsetHeight
      prevSpeech = game.speech
    }
    const x = (projected.x + 1) * innerWidth * 0.5,
      y = (1 - projected.y) * innerHeight * 0.5
    const half = (innerHeight * 0.068 * 30) / rig.now.distance
    const left = x - half - tw - 12
    const top = clamp(y - th * 0.73, 12, innerHeight - th - 90)
    talk.hidden =
      (top < 124 && left < Math.min(innerWidth * 0.39, 256)) || left < 8 || top + th > innerHeight - 75
    talk.style.transform = 'translate3d(' + Math.round(left) + 'px,' + Math.round(top) + 'px,0)'
  }
}

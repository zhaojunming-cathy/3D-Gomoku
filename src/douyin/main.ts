import { screen, W, H, top, bottom, store, nativeImage, toast } from './runtime'
import { audio, display, enter, type Court } from './graphics'
import { gestures } from './gestures'
import { Gallery } from './gallery'
import { hud, mid, span, ink, red, gold, paper, type Choice } from './hud'
import { reviewRound, saveRound, summon } from './round'
import {
  Journey,
  challenge,
  today,
  keepers,
  count,
  sideName,
  puzzleStatus,
  type Round,
} from '../journey'
import { installPlatform } from '../platform'
import { languagePreference } from '../platform/language'
import { V, clamp } from '../art'
import type { Side } from '../rules'

installPlatform({ channel: 'douyin', fullscreen: false, friends: false, progress: store })
const lang = languagePreference('douyin', store).resolve().automatic
const journal = new Journey(store)
const { renderer, g, compose } = startDisplay()
function startDisplay() {
  try {
    return display()
  } catch (error) {
    console.error('弈境 WebGL 2 初始化失败', error)
    tt.showModal?.({
      title: '无法开启 3D 画面',
      content: '请升级抖音或使用支持 WebGL 2 的设备重新打开。',
      showCancel: false,
    })
    throw error
  }
}
const { box, text, button, row, find, clear, banner, magnify } = hud(g)
type Mode = 'home' | 'levels' | 'rivals' | 'replace' | 'loading' | 'failed' | 'game' | 'gallery'
type Panel = 'camera' | 'scenery' | 'options' | undefined
let mode: Mode = 'home',
  panel: Panel
let chapter = 0,
  sidebar = false,
  hidden = false,
  dirty = true,
  record = false,
  clean = false
let pending: Round | undefined
let court: Court | undefined,
  gallery: Gallery | undefined,
  galleryFrom: 'game' | 'home' = 'home'
let review: ReturnType<typeof reviewRound> | undefined
let lens: { x: number; y: number; i: number } | undefined
let background: HTMLImageElement | undefined
let loading = 0,
  label = '',
  retry: () => void
let last = Date.now()
const draw = () => {
  dirty = true
}
void nativeImage('mobile.jpg')
  .then((image) => {
    background = image
    draw()
  })
  .catch(console.warn)
try {
  audio.enabled = store.getItem('yijing_douyin_sound') === 'on'
} catch {}
function toggle() {
  audio.enabled = !audio.enabled
  if (audio.enabled) audio.unlock()
  else {
    audio.music.pause()
    audio.cancel()
  }
  try {
    store.setItem('yijing_douyin_sound', audio.enabled ? 'on' : 'off')
  } catch {}
  draw()
}
function progress(n: number, title: string) {
  loading = n
  label = title
  draw()
}
async function ready(action: (c: Court) => void) {
  if (mode === 'loading') return
  mode = 'loading'
  retry = () => void ready(action)
  try {
    court ??= await enter(renderer, progress, draw)
    last = Date.now()
    court.budget.reset()
    court.game.change = () => {
      record = dirty = true
    }
    action(court)
    draw()
  } catch (error) {
    console.error('弈境加载失败', String(error), error instanceof Error ? error.stack : '')
    mode = 'failed'
    draw()
  }
}
function sync() {
  if (record && court && mode === 'game' && !review) saveRound(court.game, journal)
  record = false
}
function home() {
  sync()
  if (court) {
    const { game } = court
    if (game.frozen) game.toggleFreeze()
    game.cancelReply()
    game.hover = -1
  }
  panel = review = undefined
  clean = false
  mode = 'home'
  audio.cancel()
  audio.visit(0)
  draw()
}
function landscape(index: number) {
  const { environment } = court!
  void environment.select(index).then(() => {
    if (mode === 'game' && environment.choice === index) audio.visit(environment.index + 1)
    draw()
  })
}
function begin(round: Round, resume = false) {
  if (!resume && journal.current?.played?.length) {
    pending = round
    mode = 'replace'
    draw()
    return
  }
  void ready(({ game, rig }) => {
    review = panel = undefined
    clean = false
    mode = 'game'
    game.start(round)
    rig.preset('home', new V(), 0)
    game.update(0)
    landscape(round.fox)
    sync()
  })
}
function movie(side: Side) {
  void ready(({ rig, game }) => {
    mode = 'game'
    panel = review = undefined
    clean = false
    rig.preset('home', new V(), 0)
    summon(game, side)
    landscape(0)
  })
}
function visit() {
  galleryFrom = mode === 'game' ? 'game' : 'home'
  void ready(({ scene }) => {
    gallery ??= new Gallery(scene)
    panel = undefined
    mode = 'gallery'
  })
}
function backdrop() {
  g.fillStyle = '#f4ecd6'
  g.fillRect(0, 0, W, H)
  if (background) {
    const im = background,
      f = Math.max(W / im.width, H / im.height)
    g.drawImage(im, (W - im.width * f) / 2, 0, im.width * f, im.height * f)
  }
}
function menus() {
  backdrop()
  if (mode === 'failed' || mode === 'loading') {
    const y = bottom - 115
    box(mid, y, W - 40, 134, paper, 20)
    text(mode === 'failed' ? '山庭未能载入' : label, mid, y - 29, 21, ink, true)
    if (mode === 'failed')
      row(
        y + 25,
        [
          ['回主庭', home],
          ['重新加载', retry, true],
        ],
        42,
        39,
      )
    else {
      box(mid, y + 12, W - 88, 8, '#e0cda3')
      const w = ((W - 88) * loading) / 100
      box(44 + w / 2, y + 12, w, 8, ink, Math.min(4, w / 2))
      text(loading + '%', mid, y + 38, 14, red, true)
    }
    return
  }
  if (mode === 'home') {
    const step = Math.min(60, span * 0.089),
      base = bottom - step * 4.5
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
        journal.current?.played?.length ? begin(journal.current, true) : begin(challenge(journal.next)),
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
    row(
      base + 4 * step,
      [
        ['玄澜 · 龙', () => movie(1)],
        ['曦羽 · 凤', () => movie(2)],
        ['赏模型', visit],
      ],
      step * 0.72,
      20,
    )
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
    button(audio.enabled ? '声音开' : '声音关', 55, top, 82, toggle, false, 35)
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
const shots = [
  ['home', '全局'],
  ['top', '俯视'],
  ['close', '棋灵'],
  ['hero', '听岚'],
  ['fox', '灵狐'],
  ['keeper', '花栗鼠'],
  ['island', '浮岛'],
  ['pavilion', '松风亭'],
  ['tour', '环游'],
] as const
function menu(page: Panel) {
  panel = page
  draw()
}
function preset(name: string) {
  court!.game.directing = false
  court!.rig.preset(name, court!.game.focus)
  menu(undefined)
}
function options() {
  const { game, rig, environment } = court!
  const y = top + span / 2,
    u = Math.min(56, span / 7.5)
  const camera = panel === 'camera'
  const scenery = panel === 'scenery'
  box(mid, y, W - 32, u * 7, paper, 25)
  text(camera ? '选择视角' : scenery ? '游历五境' : '棋局设置', mid, y - 2.84 * u, 21, ink, true)
  if (camera) {
    for (let i = 0; i < 3; i++)
      row(
        y + u * (i - 1.55),
        shots
          .slice(3 * i, 3 * i + 3)
          .map(([name, label]) => [label, () => preset(name), rig.mode === name]),
        u * 0.76,
        30,
      )
    row(
      y + 1.45 * u,
      [
        [
          '放大',
          () => {
            rig.zoom(0.72)
            menu(undefined)
          },
        ],
        [
          '缩小',
          () => {
            rig.zoom(1.38)
            menu(undefined)
          },
        ],
        ['原景', () => preset('oblique'), rig.mode === 'oblique'],
      ],
      u * 0.76,
      30,
    )
  } else if (scenery) {
    keepers.forEach((keeper, index) =>
      button(
        keeper.scene,
        mid,
        y + (index - 2) * u * 0.94,
        W - 82,
        () => {
          landscape(index)
          menu(undefined)
        },
        environment.index === index,
        u * 0.73,
      ),
    )
  } else {
    row(
      y - 1.65 * u,
      [
        [audio.enabled ? '关闭声音' : '开启声音', toggle],
        [
          '隐藏界面',
          () => {
            clean = true
            menu(undefined)
          },
        ],
      ],
      u * 0.77,
      32,
    )
    row(
      y - 0.63 * u,
      [
        ['赏模型', visit],
        [
          court!.budget.quality === 2 ? '画质 · 高清' : '画质 · 自动',
          () => {
            court!.quality(court!.budget.quality === 2 ? 1 : 2)
            draw()
          },
        ],
        [
          '重开本局',
          () => {
            const { mode, fox, key, side } = game.snapshot()
            menu(undefined)
            begin({ mode, fox, key, side }, true)
          },
        ],
      ],
      u * 0.77,
      32,
    )
    text('单指旋转　·　双指缩放、平移', mid, y + 0.53 * u, 14, ink, true)
    text('长按瞄准，松开落子', mid, y + 1.23 * u, 14)
    text('轻触人物或棋灵，双击棋灵看特写', mid, y + 1.93 * u, 14)
  }
  button('返回棋局', mid, y + 2.74 * u, W - 80, () => menu(undefined), true, u * 0.76)
}
function gameUI() {
  const { game, rig, environment, busy } = court!
  const { puzzle: p } = game
  const k = p?.key
  const y = bottom - 23
  if (clean) {
    button(
      '显示',
      41,
      top,
      58,
      () => {
        clean = false
        draw()
      },
      false,
      30,
    )
    return
  }
  if (panel) {
    options()
    return
  }
  if (game.playingMovie || (game.demo && !game.endedGame)) {
    const dragon = (game.winner || game.flying?.side) === 1
    banner(dragon ? '玄 澜　·　游 龙' : '曦 羽　·　鸣 凤', top, gold, 184, 39)
    if (game.playingMovie) {
      row(
        y,
        [
          ['主庭', home],
          [game.frozen ? '继续' : '定格', () => game.toggleFreeze(), true],
          ['跳过', () => game.skip()],
        ],
        40,
        18,
      )
      if (game.frozen) banner('拖动旋转　·　双指缩放、平移', y - 48)
    }
    return
  }
  if (review) {
    banner('复盘　' + (review.example ? '解法' : '实战') + '　' + review.ply + ' / ' + review.total, top)
    if (p)
      button(
        review.example ? '看实战' : '看解法',
        mid,
        top + 43,
        110,
        () => review?.switchLine(),
        false,
        34,
      )
    row(y, [
      ['初始', () => review!.seek(0)],
      ['上一步', () => review!.seek(review!.ply - 1)],
      ['下一步', () => review!.seek(review!.ply + 1), true],
      [
        '结束',
        () => {
          review!.close()
          review = undefined
          draw()
        },
      ],
    ])
    return
  }
  if (game.endedGame) {
    const result = game.demo
      ? game.winner === 1
        ? '玄澜 · 游龙'
        : '曦羽 · 鸣凤'
      : p
        ? game.solved
          ? '破局成功　' + '★'.repeat(game.score)
          : '未能破局'
        : game.winner
          ? (game.winner === 1 ? '黑' : '白') + '棋获胜'
          : '和棋'
    banner(result, top, gold, 232, 42)
    const next = game.solved && typeof k === 'number' && k < count - 1 ? k + 1 : undefined
    const actions: Choice[] = [['主庭', home]]
    if (game.demo) {
      actions.push(
        [game.winner === 1 ? '看凤凰' : '看游龙', () => movie(game.winner === 1 ? 2 : 1)],
        ['重播', () => game.replay(), true],
      )
    } else {
      actions.push([
        '复盘',
        () => {
          review = reviewRound(game)
          review.seek(review.total)
          draw()
        },
      ])
      if (game.win) actions.push(['重播', () => game.replay()])
      actions.push([
        next !== undefined ? '下一关' : '再来一局',
        () => {
          const { mode, fox, side } = game.snapshot()
          begin(next !== undefined ? challenge(next) : p ? challenge(p.key) : { mode, fox, side })
        },
        true,
      ])
    }
    row(y, actions)
    return
  }
  const title = p
    ? (typeof k === 'number' ? '第 ' + (k + 1) + ' 关 · ' : '') + p.title
    : game.mode === 'pair'
      ? '同屏双人'
      : '对弈 · ' + game.keeper.name
  button('主庭', 40, top, 62, home, false, 35)
  button('更多', W - 40, top, 62, () => menu('options'), false, 35)
  box(mid, top + 7, W - 156, 56, 'rgba(12,49,51,0.89)', 17)
  text(title, mid, top - 4, Math.min(17, (W - 174) / title.length), paper, true)
  const status =
    game.phase === 'thinking'
      ? '思考中…'
      : game.phase === 'flying'
        ? '落子中…'
        : p
          ? puzzleStatus(p, game.remaining)
          : sideName(game.next) + '棋落子' + ' · 第 ' + (game.moves.length + 1) + ' 手'
  text(status, mid, top + 18, Math.min(14, (W - 170) / status.length), gold)
  if (busy) banner('山景载入中…', top + 61, paper, 150, 30)
  else if (game.speech)
    banner(game.speech, top + 62, paper, Math.min(W - 26, game.speech.length * 15 + 34), 32)
  const tips = !journal.writable
    ? '存档不可用，请勿退出'
    : game.hint >= 0
      ? '点金色花印落子　·　长按可瞄准'
      : rig.mode === 'home'
        ? '单指旋转　·　双指缩放平移　·　长按瞄准'
        : keepers[environment.index].scene + '　·　轻触「归位」回到棋盘'
  banner(tips, y - 48, paper, W - 30, 32)
  row(
    y,
    [
      ['视角', () => menu('camera')],
      ['换景', () => menu('scenery')],
      ['归位', () => preset('home'), true],
      [
        '提示',
        () => {
          if (game.phase === 'ready') game.reveal()
          else toast('请等棋子落定')
        },
      ],
      [
        '悔棋',
        () => {
          if (game.flying) return
          if (game.canUndo) game.undo()
          else toast('还没有可撤回的棋子')
        },
      ],
    ],
    40,
    8,
  )
  if (lens) magnify(game, lens)
}
function galleryUI() {
  const a = gallery!,
    e = a.item
  button(
    '返回',
    43,
    top,
    64,
    () => {
      mode = galleryFrom
      last = Date.now()
      court?.budget.reset()
      draw()
    },
    false,
    36,
  )
  text(e.name, mid, top - 6, 22, ink, true)
  text(a.index + 1 + ' / ' + a.entries.length, mid, top + 18, 13, red)
  button(
    a.rotating ? '停止' : '环绕',
    W - 43,
    top,
    64,
    () => {
      a.rotating = !a.rotating
      draw()
    },
    false,
    36,
  )
  const note = a.posed ? e.alternateNote! : e.note
  const chars = Math.floor((W - 34) / 15)
  const lines = note.match(new RegExp('.{1,' + chars + '}', 'g')) ?? []
  lines.forEach((line, i) => text(line, mid, bottom - 119 - (lines.length - 1 - i) * 20, 14))
  const actions: Choice[] = [
    [
      '还原',
      () => {
        a.fit()
        draw()
      },
    ],
  ]
  if (e.portrait)
    actions.push([
      a.inspecting ? '全身' : '特写',
      () => {
        a.fit(!a.inspecting)
        draw()
      },
      a.inspecting,
    ])
  if (e.alternate)
    actions.push([
      '换姿势',
      () => {
        a.show(a.index, !a.posed)
        draw()
      },
      a.posed,
    ])
  row(bottom - 75, actions, 35, 32)
  row(
    bottom - 25,
    [
      [
        '上一个',
        () => {
          a.show(a.index - 1)
          draw()
        },
      ],
      [
        '下一个',
        () => {
          a.show(a.index + 1)
          draw()
        },
        true,
      ],
    ],
    41,
    20,
  )
}
const input = gestures({
  button: find,
  touch(x, y) {
    if (mode !== 'game' || panel || review || court!.game.phase !== 'ready' || clean) return false
    const { pick, game } = court!
    game.hover = pick(x, y)
    game.pressed = game.hover >= 0 && !game.board[game.hover]
    return game.hover >= 0
  },
  lens(x, y) {
    if (mode !== 'game' || panel || review || court!.game.phase !== 'ready') return
    const { pick, game } = court!,
      i = pick(x, y, true)
    game.hover = i
    game.pressed = i >= 0 && !game.board[i]
    lens = { x, y, i }
    draw()
  },
  release() {
    if (lens) {
      lens = undefined
      draw()
    }
    if (court) {
      court.game.hover = -1
      court.game.pressed = false
    }
  },
  tap(x, y, precise) {
    if (mode !== 'game' || panel || review || clean) return
    const { pick, game } = court!
    if (game.phase !== 'ready') return
    const i = pick(x, y, precise)
    if (precise) {
      if (i >= 0 && !game.board[i]) game.tap(i)
    } else if (i === -3) {
      game.hero.tapped = game.t
      audio.pluck(440, 0, 0.08)
    } else if (i === -2) game.tapFox()
    else game.tap(i)
  },
  orbit(dx, dy) {
    if (mode === 'gallery') {
      if (gallery!.rotating) draw()
      gallery!.orbit(dx, dy)
    }
    if (mode !== 'game' || panel) return
    if (court!.rig.mode !== 'free') draw()
    court!.game.directing = false
    court!.rig.orbit(dx, dy)
  },
  pinch(ratio, dx, dy) {
    if (mode === 'gallery') gallery!.zoom(ratio)
    if (mode !== 'game' || panel) return
    const { game, rig } = court!
    game.directing = false
    if (rig.mode !== 'free') draw()
    rig.zoom(ratio)
    rig.pan(dx, dy)
  },
})
tt.onTouchStart((e) => {
  if (!hidden) input.start(e.touches)
})
tt.onTouchMove((e) => {
  if (!hidden) input.move(e.touches)
})
tt.onTouchCancel(input.cancel)
tt.onTouchEnd((e) => {
  if (!hidden) input.end(e.touches ?? [], e.changedTouches)
})
tt.onHide(() => {
  hidden = audio.hidden = true
  input.cancel()
  sync()
  audio.music.pause()
})
tt.onShow(() => {
  hidden = audio.hidden = false
  last = Date.now()
  court?.budget.reset()
  audio.unlock()
  draw()
})
if (tt.navigateToScene)
  tt.checkScene?.({
    scene: 'sidebar',
    success: (r) => {
      sidebar = !!r.isExist
      draw()
    },
  })
function state() {
  const c = court,
    game = c?.game,
    rig = c?.rig
  return {
    mode,
    panel,
    lang,
    sidebar,
    sound: audio.enabled,
    loaded: !!c,
    loading,
    view: rig?.mode,
    scene: c?.environment.index,
    phase: game?.phase,
    ply: game && !game.demo ? game.moves.length - game.base : undefined,
    last: game?.last,
    hint: game?.hint,
    aim: game && c?.project(game.hint),
    lens: lens?.i,
    stars: journal.earned,
    save: journal.current?.played?.length,
    yaw: rig?.now.angle,
    pitch: rig?.now.pitch,
    distance: rig?.now.distance,
    movie: game?.playingMovie,
    time: game?.endT,
    frozen: game?.frozen,
    winner: game?.winner,
    dragon: game?.fx.dragon?.root.visible,
    phoenix: game?.fx.phoenix?.root.visible,
    review: review?.ply,
    exhibit: mode === 'gallery' ? gallery?.item.name : undefined,
    posed: gallery?.posed,
    fps: c?.budget.fps,
    quality: c?.budget.quality,
    hero: game?.hero.root.visible,
    fox: game?.fox.root.visible,
    inspecting: gallery?.inspecting,
    rotating: gallery?.rotating,
    ratio: renderer.getPixelRatio(),
    webgl: renderer.capabilities.isWebGL2,
  }
}
if (typeof globalThis !== 'undefined') Object.assign(globalThis, { __yijing: state })
let previous = '',
  event = ''
function frame() {
  // A settings sheet pauses the world. Hold its last presented frame
  // instead of shading every mesh behind an unchanged menu.
  if (hidden || (panel && !dirty)) {
    last = Date.now()
    requestAnimationFrame(frame)
    return
  }
  const now = Date.now(),
    elapsed = (now - last) * 0.001,
    dt = clamp(elapsed, 0, 0.115)
  last = now
  const active = mode === 'game' || mode === 'gallery'
  if (mode === 'game') {
    court!.render(panel ? 0 : dt, panel ? 0 : elapsed)
    sync()
    const g = court!.game
    const nowVisible = g.fx.dragon?.root.visible ? 'dragon' : g.fx.phoenix?.root.visible ? 'phoenix' : ''
    if (nowVisible !== event) {
      event = nowVisible
      console.log('YIJING', JSON.stringify(state()))
    }
  } else if (mode === 'gallery') gallery!.render(renderer, dt)
  if (dirty) {
    dirty = false
    clear()
    if (mode === 'game') gameUI()
    else if (mode === 'gallery') galleryUI()
    else menus()
    compose(!active, true)
    const summary = [
      mode,
      panel,
      court?.game.phase,
      court?.budget.quality,
      court?.game.last,
      court?.rig.mode,
      court?.environment.index,
      court?.game.frozen,
      review?.ply,
      gallery?.index,
      gallery?.posed,
      gallery?.rotating,
      gallery?.inspecting,
      court?.game.playingMovie,
      court?.game.marked,
      audio.enabled,
      clean,
      court?.rig.mode === 'free' ? court.rig.now.distance : undefined,
    ].join('-')
    if (summary !== previous) {
      console.log('YIJING', JSON.stringify(state()))
      previous = summary
    }
  } else if (active) compose(false, false)
  requestAnimationFrame(frame)
}
screen.addEventListener('webglcontextlost', (event) => {
  event.preventDefault()
  input.cancel()
  sync()
})
screen.addEventListener('webglcontextrestored', () => {
  last = Date.now()
  if (court) court.budget.reset()
  draw()
})
frame()

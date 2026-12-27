import { attribute, put, paintLabels } from './language'
import { localRival } from './local-rival'
import * as T from 'three'
import { aimingLens } from './lens'
import { V, clamp } from './art'
import { id, inside } from './rules.ts'
import type { Match } from './game'
import type { Hall } from './hall'
import { count, digits, goalText, sideName, teaching } from './journey'
import { $, by, button, face, notice, plate, setIcon, stars } from './ui'

export function wire(game: Match, renderer: T.WebGLRenderer, hall: Hall) {
  const { audio, rig, fox } = game
  const { dialog, journal, friends } = hall
  const lens = aimingLens(game)
  const touch = matchMedia('(pointer:coarse)')
  const camera = by('cameraMenu'),
    talk = by('talk'),
    guide = by('guide')
  const canvas = renderer.domElement,
    target = new V()
  const views = Array.from(camera.querySelectorAll<HTMLElement>('[data-view]'))
  canvas.tabIndex = -1
  attribute(canvas, 'aria-label', '十五路五子棋棋盘，拖动环视，点交叉点落子')
  by('skip').onclick = () => game.skip()
  by('freeze').onclick = () => game.toggleFreeze()
  by('again').onclick = () => game.replay()
  game.friendMove = (point) => friends?.move(point)
  const undo = () => (game.mode === 'friend' ? friends?.ask() : game.undo())
  by('undo').onclick = undo
  by('swap').onclick = () => {
    rig.go(
      rig.now.angle + Math.PI,
      (rig.now.pitch * 180) / Math.PI,
      rig.now.distance,
      rig.now.target.clone(),
      game.reduced ? 0 : 0.55,
    )
    rig.mode = 'free'
  }
  by('hint').onclick = () => {
    if (game.reveal() < 0) notice('这条路很难在限手内取胜，试试悔棋。')
  }
  function result() {
    const { winner, puzzle: s, score, solved } = game
    const campaign = typeof s?.key === 'number'
    const final = s?.key === count - 1
    const pair = game.mode === 'pair'
    const friend = game.mode === 'friend'
    const side = winner === 1 ? '墨灵' : '玉兔'
    put(
      $('#result small'),
      s
        ? (campaign ? '第 ' + digits(Number(s.key) + 1) + ' 关 · ' : '') + s.title
        : winner
          ? (winner === 1 ? '玄澜破云' : '曦羽燎原') + ' · ' + game.moves.length + ' 手'
          : '不分伯仲',
    )
    put(
      $('#result strong'),
      s
        ? solved
          ? game.held
            ? '守阵成功'
            : final
              ? journal.cleared === count
                ? '五境通关'
                : '星河破局'
              : '破局成功'
          : game.phase === 'limit'
            ? '手数用尽'
            : '惜败'
        : winner
          ? side + '胜'
          : '和棋',
    )
    by('resultMark').hidden = !(solved || (pair && winner)) || game.demo
    put(by('resultMark'), s ? (score === 3 ? '圆满' : '过关') : '胜')
    by('medals').hidden = !s || !solved
    by('medals').innerHTML = s && solved ? stars(score) : ''
    paintLabels(by('medals'))
    const record = journal.rivals[game.difficulty]
    put(
      by('verdict'),
      s
        ? solved
          ? !campaign
            ? '连续破局 ' + journal.streak() + ' 天 · 明日再会'
            : score === 3
              ? game.used +
                ' 手完成 · ' +
                (journal.cleared === count ? '五卷通关' : journal.earned + ' 星已收集')
              : (game.usedHint ? '未用提示可加一星' : '') +
                (game.usedHint && game.rewound ? ' · ' : '') +
                (game.rewound ? '不悔棋可加一星' : '')
          : teaching(s)
        : pair
          ? '黑方 ' + journal.pair.wins + '　∶　' + journal.pair.losses + ' 白方'
          : game.demo
            ? '五子相连，灵兽降临。'
            : (winner === 0 ? '和棋' : solved ? '你赢了' : game.keeper.name + '胜') +
              ' · ' +
              record.wins +
              ' 胜 ' +
              record.losses +
              ' 负 ' +
              record.draws +
              ' 和',
    )
    if (game.master)
      put(
        by('verdict'),
        (winner === 0 ? '和棋' : solved ? '你赢了' : '高手获胜') +
          ' · ' +
          (game.online ? localRival!.name : '本地 AI'),
      )
    if (friend && friends) {
      const resigned = friends.round?.resigned
      if (resigned) put($('#result small'), sideName(resigned) + '方认输')
      put(
        by('verdict'),
        (winner ? (solved ? '你赢了' : '好友获胜') : '平分秋色') +
          ' · ' +
          (friends.state || '你执' + sideName(game.human)),
      )
    }
    by('again').hidden = !game.win
    put($('#review span'), s && !solved ? '看解法' : '复盘')
    by('improve').hidden = !s || !solved || score === 3
    by('resultsList').hidden = game.demo || friend
    by('leave').hidden = !!s && !campaign
    plate(by('resultsList'), s ? (campaign ? '关卡图卷' : '主庭') : pair ? '自由对弈' : '换对手')
    plate(
      by('rematch'),
      s
        ? solved
          ? !campaign
            ? '关卡图卷'
            : final
              ? '挑战星阑'
              : '下一关'
          : '再试一次'
        : game.demo
          ? journal.current
            ? '继续棋局'
            : '自由对弈'
          : '再来一局',
    )
    button('rematch').disabled = false
    button('resultsList').disabled = false
    if (friend && friends) {
      const invited = friends.invitedAgain
      by('resultsList').hidden = !invited
      button('resultsList').disabled = !friends.available
      button('rematch').disabled =
        friends.connected && (!friends.available || (!invited && !friends.canAsk))
      plate(by('resultsList'), '谢绝')
      plate(
        by('rematch'),
        !friends.connected ? '重新邀请' : invited ? '同意再战' : friends.state ? '等待答复' : '换色再战',
      )
    }
    by('result').classList.toggle('success', solved || (!!winner && pair))
  }
  function update() {
    if (hall.atTitle) return
    if (game.mode === 'friend' && friends) {
      if (friends.sync()) return
      if (!friends.canMove) {
        lens.close()
        game.pressed = false
        game.hover = -1
      }
    }
    hall.track()
    const { phase, puzzle: s, mode, playingMovie, endedGame, moves, keeper } = game
    const pair = mode === 'pair'
    const friend = mode === 'friend'
    by('mode').translate = true
    by('mode').removeAttribute('title')
    const side = phase === 'flying' ? (game.next === 1 ? 2 : 1) : game.next
    const intro = s?.key === 0 || mode === 'intro'
    face(by('portrait'), game.demo ? 0 : game.difficulty)
    by('portrait').classList.toggle('pair', pair || friend)
    put(
      by('mode'),
      s
        ? (typeof s.key === 'number' ? digits(s.key + 1) + ' · ' : '') + s.title
        : mode === 'intro'
          ? '墨灵唤龙'
          : mode === 'rival'
            ? '玉兔引凤'
            : pair
              ? '同屏双人'
              : game.master
                ? '顶级 AI 高手'
                : keeper.name + ' · ' + keeper.rank,
    )
    put(
      by('moves'),
      s
        ? s.kind + ' · ' + (game.remaining > 0 ? goalText(s, game.remaining) : '最后一手')
        : (mode === 'game' ? (game.online ? localRival!.name + ' · ' : '本地 AI · ') : '') +
            moves.length +
            ' 手',
    )
    $('#turn i').className = 'relic ' + (side === 1 ? 'black' : 'white')
    put(
      $('#turn b'),
      phase === 'thinking'
        ? (game.online ? localRival!.name : keeper.name) + '思考中…'
        : phase === 'flying'
          ? side === 1
            ? '墨灵落子'
            : '玉兔落子'
          : pair
            ? sideName(side) + '方落子'
            : '轮到你 · ' + sideName(side) + '棋',
    )
    put(
      $('#turn small'),
      game.remote
        ? '正在思考…'
        : game.networkInfo ||
            (phase === 'ready' && game.message && !intro
              ? '上一手 · ' + game.message
              : s
                ? keeper.name + ' · ' + (s.defend ? '守住棋路' : '挑战中')
                : pair
                  ? '轮流落子'
                  : game.demo
                    ? ''
                    : game.human === 1
                      ? '你执黑 · 先手'
                      : '你执白 · 后手'),
    )
    if (friend && friends) {
      if (friends.names) {
        const label = by('mode')
        label.translate = false
        label.textContent = friends.names
        label.title = friends.names
      } else put(by('mode'), '好友联机')
      if (!friends.available) put(by('moves'), friends.state + ' · ' + moves.length + ' 手')
      put(
        $('#turn b'),
        friends.state ||
          (phase === 'flying'
            ? sideName(side) + '棋落子'
            : game.next === game.human
              ? '轮到你'
              : '等待好友'),
      )
      put(
        $('#turn small'),
        '你执' +
          sideName(game.human) +
          ' · ' +
          (friends.connected ? '好友执' + sideName(game.human === 1 ? 2 : 1) : '可重连'),
      )
    }
    put($('#talk b'), game.demo ? '阿绯' : game.online ? localRival!.name : keeper.name)
    put($('#talk span'), game.speech)
    put(by('caption'), game.speech)
    talk.hidden = !game.speech || endedGame
    by('turn').hidden = guide.hidden = by('tools').hidden = endedGame
    by('restart').hidden = !s
    by('reconnect').hidden = !friend || !!friends?.available
    by('hint').hidden = friend || pair || intro || mode === 'rival'
    by('rivals').hidden = friend || pair || !!s || game.demo
    by('swap').hidden = !pair
    button('hint').disabled = phase !== 'ready' || game.marked >= 0
    button('undo').disabled = friend ? !friends?.canAsk : !game.canUndo
    by('undo').hidden = friend && !friends?.available
    by('skip').hidden = by('freeze').hidden = !playingMovie
    by('photoHint').hidden = !game.frozen
    put($('#freeze span'), game.frozen ? '继续' : '定格')
    setIcon(by('freeze'), game.frozen ? 'play' : 'pause')
    document.body.classList.toggle('movie', playingMovie)
    document.body.classList.toggle('finished', endedGame && !playingMovie)
    by('result').hidden = !endedGame || playingMovie
    if (endedGame) {
      camera.hidden = true
      if (!playingMovie) result()
    }
    put(
      $('#guide span'),
      friend
        ? !friends?.connected
          ? '棋局已保留 · 点重连'
          : ''
        : phase !== 'ready'
          ? ''
          : intro
            ? game.hint < 0
              ? '试试悔棋，先连成活四'
              : moves.length === game.base
                ? '点金色花印，先连成四子'
                : '点另一端的花印，连五唤龙'
            : mode === 'rival'
              ? '试着封住四只玉兔的一端'
              : game.marked >= 0
                ? '金色花印是建议落点'
                : s
                  ? s.defend
                    ? '封住对手所有成五点'
                    : s.key === 1
                      ? touch.matches
                        ? '长按放大瞄准，松手落子'
                        : '再接一子，横向连五'
                      : s.key === 2
                        ? '留意斜线中间的缺口'
                        : ''
                  : !moves.length
                    ? '点交叉点落子 · 拖动环视'
                    : '',
    )
  }
  game.change = update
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
  for (const el of views) el.onclick = () => preset(el.dataset.view!)
  document.addEventListener('pointerdown', (e) => {
    if (!(e.target as HTMLElement).closest('#view,#cameraMenu')) camera.hidden = true
  })
  addEventListener('keydown', (e) => {
    if (
      hall.atTitle ||
      hall.adBusy ||
      e.metaKey ||
      e.altKey ||
      e.ctrlKey ||
      dialog.open ||
      e.repeat ||
      !by('collection').hidden
    )
      return
    const key = e.key.toLowerCase()
    if (e.code === 'Space' && game.playingMovie) {
      e.preventDefault()
      game.toggleFreeze()
      return
    }
    if (key === 'escape') {
      if (!camera.hidden) camera.hidden = true
      else if (document.body.classList.contains('clean')) document.body.classList.remove('clean')
      else if (game.playingMovie) game.skip()
      else if (!game.endedGame) hall.show('pause')
      return
    }
    if (key === 'h') document.body.classList.toggle('clean')
    if (key === 'r') preset('home')
    if (key === 'v' && !game.endedGame) camera.hidden = !camera.hidden
    if (key === 'z' && !game.endedGame) undo()
    if (/^[1-9]$/.test(key)) preset(views[+key - 1].dataset.view!)
  })
  const canAim = () => (game.mode === 'friend' ? friends?.canMove : game.phase === 'ready')
  const ray = new T.Raycaster(),
    ground = new T.Plane(new V(0, 1, 0), 0)
  const p = new T.Vector2()
  const pointers = new Map<number, T.Vector2>()
  let dragged = false,
    start = p.clone(),
    buttonIndex = 0
  const hit = new V(),
    foxHead = new V()
  const person = new T.Sphere(new V(), 1.18)
  const ball = new T.Sphere(new V(), 0.405),
    head = new T.Sphere(foxHead, 1.96)
  function pick(x: number, y: number, flat = false) {
    if (rig.camera.position.y < 0.03) return -1
    p.set((2 * x) / innerWidth - 1, 1 - (2 * y) / innerHeight)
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
  canvas.oncontextmenu = (e) => e.preventDefault()
  canvas.onpointerdown = (e) => {
    if (!camera.hidden) camera.hidden = true
    canvas.setPointerCapture(e.pointerId)
    pointers.set(e.pointerId, new T.Vector2(e.clientX, e.clientY))
    if (pointers.size === 1) {
      start.set(e.clientX, e.clientY)
      dragged = false
      buttonIndex = e.button
      if (!buttonIndex && canAim()) {
        game.hover = pick(e.clientX, e.clientY)
        game.pressed = game.hover >= 0 && !game.board[game.hover]
        if (e.pointerType === 'touch' && game.hover >= 0)
          lens.hold(e.clientX, e.clientY, pick(e.clientX, e.clientY, true))
      }
    } else {
      lens.close()
      dragged = true
      game.pressed = false
      game.hover = -1
    }
  }
  canvas.onpointermove = (e) => {
    const here = new T.Vector2(e.clientX, e.clientY),
      prev = pointers.get(e.pointerId)
    if (!prev) {
      if (e.pointerType === 'mouse' && canAim()) {
        const h = pick(here.x, here.y)
        game.hover = h
        canvas.style.cursor = h === -1 ? 'grab' : 'pointer'
      }
      return
    }
    if (lens.active) {
      lens.aim(here.x, here.y, pick(here.x, here.y, true))
      prev.copy(here)
      return
    }
    if (!dragged && here.distanceTo(start) < (e.pointerType === 'touch' ? 8 : 5)) return
    if (!dragged) lens.close()
    dragged = true
    game.directing = false
    game.pressed = false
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
    const magnified = lens.active
    lens.close()
    game.pressed = false
    if (
      !dragged &&
      !dialog.open &&
      !hall.atTitle &&
      buttonIndex === 0 &&
      !game.playingMovie &&
      !game.endedGame
    ) {
      const h = pick(e.clientX, e.clientY, magnified)
      if (magnified) {
        if (h >= 0 && !game.board[h]) game.tap(h)
      } else if (h === -3) {
        game.hero.tapped = game.t
        audio.pluck(440, 0, 0.08)
      } else if (h === -2) game.tapFox()
      else game.tap(h)
    }
    canvas.style.cursor = 'grab'
    if (!pointers.size) game.hover = -1
  }
  canvas.onpointercancel = canvas.onlostpointercapture = (e: PointerEvent) => {
    if (!pointers.delete(e.pointerId)) return
    lens.close()
    game.pressed = false
    game.hover = -1
    canvas.style.cursor = 'grab'
  }
  addEventListener('blur', () => {
    lens.close()
    pointers.clear()
    game.pressed = false
    game.hover = -1
  })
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
  let measuredWidth = 0
  let tw = 0,
    th = 0
  return () => {
    if (document.body.dataset.sight !== rig.mode) document.body.dataset.sight = rig.mode
    const isHome = rig.mode === 'home'
    if (by('home').hidden !== isHome) by('home').hidden = isHome
    if (!game.speech || game.endedGame) {
      if (!talk.hidden) talk.hidden = true
      guide.classList.remove('speaking')
      return
    }
    // Keep a reply readable even when the fox is behind the camera. The
    // tutorial retains its move instructions, and a real game uses the footer.
    const anchor = (onFox: boolean) => {
      if (talk.hidden === onFox) talk.hidden = !onFox
      guide.classList.toggle('speaking', !onFox && game.mode === 'game')
    }
    fox.head.getWorldPosition(foxHead)
    const projected = foxHead.project(rig.camera)
    if (
      rig.mode === 'top' ||
      !fox.root.visible ||
      fox.root.userData.opacity < 0.95 ||
      Math.abs(projected.x) > 0.92 ||
      Math.abs(projected.y) > 1 ||
      projected.z > 1
    ) {
      anchor(false)
      return
    }
    if (prevSpeech !== game.speech || !tw || measuredWidth !== innerWidth) {
      talk.hidden = false
      measuredWidth = innerWidth
      tw = talk.offsetWidth
      th = talk.offsetHeight
      prevSpeech = game.speech
    }
    const x = (projected.x + 1) * innerWidth * 0.5,
      y = (1 - projected.y) * innerHeight * 0.5
    const half = (innerHeight * 0.068 * 30) / rig.now.distance
    const left = x - half - tw - 12
    const top = clamp(y - th * 0.73, 12, innerHeight - th - 90)
    anchor(
      !(top < 136 && left < Math.min(innerWidth * 0.39, 273)) &&
        left >= 8 &&
        top + th <= innerHeight - 75,
    )
    if (!talk.hidden)
      talk.style.transform = 'translate3d(' + Math.round(left) + 'px,' + Math.round(top) + 'px,0)'
  }
}

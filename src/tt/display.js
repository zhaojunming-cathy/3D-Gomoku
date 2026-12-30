import { image } from './package'
import {
  rounded,
  gradient,
  box,
  cover,
  dialog,
  mapSky,
  route,
  petals,
  star,
  slider,
  playMark,
} from './paint'
import { label } from './labels'

const clamp = (v, a, b) => Math.min(b, Math.max(a, v))
const bounds = ([left, top, width, height]) => ({
  left,
  top,
  width,
  height,
  right: left + width,
  bottom: top + height,
})
const contains = ({ left, top, right, bottom }, x, y) =>
  left <= x && x <= right && top <= y && y <= bottom
const relics = ['scroll', 'lantern', 'table', 'black', 'white', 'lotus']
const transformed = (el) => (el.style.transform || '').match(/-?[.\d]+(?=px)/g)?.map(Number) || [0, 0]
export function display(doc, win, layout, screen, restart) {
  const canvas = tt.createCanvas(),
    c = canvas.getContext('2d')
  const { sprites, density } = layout
  let nextLanguage
  let frames, W, H, wide, edge, margin, contentW
  let scroll = 0,
    limit = 0,
    previousPanel = '',
    openedAt = 0,
    awardedAt = 0,
    wasResult = false
  const backdrop = { canvas: tt.createCanvas(), revision: 0 }
  let captured = false
  const by = (id) => doc.getElementById(id)
  const body = doc.body,
    menu = by('menu'),
    languages = by('languageMenu')
  let failed = false
  const failedImages = new Set()
  let presentedPanel
  const art = {},
    hits = [],
    boxes = new Map()
  const atlases = new Map()
  let pendingArt = false
  let w,
    h,
    top,
    bottom,
    s,
    dirty = true,
    pressed,
    now = 0,
    last = 0,
    picker
  const invalidate = () => (dirty = true)
  const resize = () => {
    w = win.innerWidth
    h = win.innerHeight
    canvas.width = screen.width
    canvas.height = screen.height
    backdrop.width = w
    backdrop.height = h
    backdrop.canvas.width = Math.ceil(w / 3)
    backdrop.canvas.height = Math.ceil(h / 3)
    captured = false
    wide = w > h
    const profile = layout.profiles[wide ? 3 : w / h >= 0.61 ? 2 : w / h >= 0.515 ? 1 : 0]
    W = profile.width
    H = profile.height
    frames = profile.frames
    margin = frames.header[0].r[0]
    edge = Math.max(0, win.safe.left || 0, w - win.safe.right)
    contentW = w - 2 * edge
    s = Math.min(contentW / W, h / (H * 0.88))
    top = Math.max(margin * s, win.safe.top, win.capsule?.bottom ? win.capsule.bottom + 9 : 0)
    bottom = Math.max(margin * s, h - win.safe.bottom)
    scroll = limit = 0
    previousPanel = ''
    invalidate()
  }
  resize()
  const request = (key, path = FILES[key]) => {
    if (key in art) return art[key]
    art[key] = null
    image(path)
      .then((img) => {
        art[key] = img
        captured = false
        invalidate()
      })
      .catch((e) => {
        failedImages.add(key)
        console.error('UI image', key, e.message || String(e))
        if (failed) return
        failed = true
        tt.showModal({
          title: '弈境 · 灵棋',
          content: '连接中断，请重试',
          confirmText: '重试',
          showCancel: menu.open,
          success: ({ confirm }) => {
            if (confirm) return restart()
            // Drop only failed entries. Other images may still be decoding.
            for (const name of failedImages) delete art[name]
            failedImages.clear()
            failed = false
            if (menu.open) by('cancel').click()
            captured = false
            invalidate()
          },
        })
      })
  }
  for (const key of ['mobile', 'logo', 'relics', 'faces']) request(key)
  function atlas(i) {
    const key = 'ui' + i
    atlases.delete(key)
    atlases.set(key, true)
    return request(key, layout.sources[i])
  }
  function trim(keep) {
    // Drop only decoded surfaces. The lossless originals remain on disk.
    for (const key of atlases.keys()) {
      if (atlases.size <= keep) break
      if (!art[key]) continue
      atlases.delete(key)
      delete art[key]
    }
  }
  for (const [i, name] of layout.pages.entries())
    if (name === 'title' || name === 'common' || name === 'board') atlas(i)
  const observer = new doc.defaultView.MutationObserver((records) => {
    // The UI is a retained layer. Repainting it is independent of 3D frames.
    if (
      records.some(
        (r) => r.type !== 'attributes' || r.oldValue !== r.target.getAttribute(r.attributeName),
      )
    )
      invalidate()
  })
  observer.observe(body, {
    attributes: true,
    attributeOldValue: true,
    childList: true,
    subtree: true,
    characterData: true,
  })
  function element(k) {
    const [id, ...children] = k.split('/')
    let el = by(id)
    for (const i of children) el = el?.children[i]
    return el
  }
  function sprite(id, x, y, w, h) {
    if (id == null) return
    const [i, a, b, sw, sh, p] = sprites[id]
    const img = atlas(i)
    if (!img) {
      pendingArt = true
      return
    }
    const px = (p * w) / sw,
      py = (p * h) / sh
    c.drawImage(
      img,
      a * density,
      b * density,
      (sw + p * 2) * density,
      (sh + p * 2) * density,
      x - px,
      y - py,
      w + 2 * px,
      h + 2 * py,
    )
  }
  function slice(img, i, x, y, w, h) {
    if (!img) return
    c.drawImage(
      img,
      ((i % 3) * img.width) / 3,
      (Math.floor(i / 3) * img.height) / 2,
      img.width / 3,
      img.height / 2,
      x,
      y,
      w,
      h,
    )
  }
  function paint(row, el, rect) {
    const [x, y, r, b] = rect
    const k = row.k
    let a = row.a
    if (row.disabled != null && el.closest('button')?.disabled) a = row.disabled
    if (k === 'menu') dialog(c, x, y, r, b, menu.dataset.panel === 'map')
    if (el.classList.contains('mapSky') || el.classList.contains('duelVista')) {
      const key = el.style.backgroundImage?.match(/scape\d/)?.[0] || 'scape0'
      const img = request(key)
      if (el.classList.contains('mapSky')) mapSky(c, img, x, y, r, b)
      else cover(c, img, x, y, r, b, 0.5, 0.5, 9)
    }
    if (el.classList.contains('avatar')) {
      const pair = el.classList.contains('pair')
      c.save()
      rounded(c, x, y, r, b, r * 0.5)
      c.clip()
      if (pair) {
        c.fillStyle = '#ffe6ae'
        c.fillRect(x, y, r, b)
      }
      slice(pair ? art.relics : art.faces, pair ? 2 : +el.dataset.fox || 0, x, y, r, b)
      c.restore()
    }
    if (el.classList.contains('relic')) {
      const index = relics.findIndex((v) => el.classList.contains(v))
      if (index >= 0) slice(art.relics, index, x, y, r, b)
    }
    if (el.localName === 'h1') cover(c, art.logo, x, y, r, b)
    if (el.classList.contains('tagline')) {
      for (const dir of [-1, 1]) {
        const edge = x + r / 2 + dir * r * 0.25
        c.fillStyle = gradient(
          c.createLinearGradient(edge, 0, edge + dir * r * 0.25, 0),
          '#b67934',
          '#c5924a00',
        )
        c.fillRect(edge, y + b / 2, dir * r * 0.25, 1)
        c.save()
        c.translate(edge, y + b / 2)
        c.rotate(0.785)
        c.fillRect(-2, -2, 5, 5)
        c.restore()
      }
    }
    if (el.parentNode.id === 'tracks' || el.parentNode.id === 'landscapes') {
      const idx = Number(k.split('/')[1]),
        album = el.parentNode.id === 'tracks'
      const main = album && !idx
      cover(
        c,
        request(main ? (wide ? 'title' : 'mobile') : 'swatch' + (idx - Number(album))),
        x,
        y,
        r,
        b,
        0.5,
        main ? 0.23 : 0.5,
        12,
      )
    }
    if (k === 'route') route(c, el, x, y, r, b)
    if (el.parentNode.classList.contains('stars')) {
      const lit = el.classList.contains('lit')
      if (lit && k.startsWith('medals/')) {
        const index = Number(k.slice(-1))
        const t = clamp((now - awardedAt - index * 160) / 460, 0, 1)
        const scale = 1 + 0.95 * (1 - t) ** 3 - 0.12 * Math.sin(Math.PI * t)
        c.translate(x + r / 2, y + b / 2 - 25 * (1 - t) ** 3)
        c.rotate((1 - t) ** 3 * 0.454)
        c.scale(scale, scale)
        c.translate(-x - r / 2, -y - b / 2)
        c.globalAlpha *= Math.min(1, t * 3)
        c.shadowColor = '#844817'
        c.shadowOffsetY = 3
        c.shadowBlur = 3
      }
      star(c, lit, x, y, r, b)
    }
    if (el.type === 'range') slider(c, el, x, y, r, b)
    if (el.nativeCanvas) {
      c.save()
      const radius = el.id === 'aimGlass' ? r / 2 : 5
      const p = ['reviewBoard', 'todayDiagram', 'mapDiagram'].includes(k) ? 4 : 0
      if (p) {
        c.shadowBlur = 12
        c.shadowOffsetY = 6
        c.shadowColor = '#5c240d54'
        box(c, x, y, r, b, radius, '#fff2b4', '#8c511f', 3)
        c.shadowBlur = 0
        c.shadowOffsetY = 0
      }
      rounded(c, x + p, y + p, r - p * 2, b - p * 2, radius)
      c.clip()
      c.drawImage(el.nativeCanvas, x + p, y + p, r - p * 2, b - p * 2)
      c.restore()
    }
    if (el.localName === 'svg') {
      const alt =
        (k === 'titleSound/0' || k === 'sound/0') && el.querySelector('line')
          ? 'mute' + el.parentNode.id
          : k === 'freeze/0' && !by('photoHint').hidden
            ? 'playfreeze'
            : k === 'scorePlay/0' && el.querySelector('rect')
              ? 'pausescorePlay'
              : k === 'follow/0' && el.querySelector('rect')
                ? 'pausefollow'
                : k === 'fs/0' && doc.fullscreenElement
                  ? 'shrinkfs'
                  : null
      if (alt) a = frames[alt][1]?.a ?? a
    }
    if (
      el.parentNode.id === 'route' &&
      el.classList.contains('won') &&
      el.getAttribute('aria-pressed') !== 'true'
    )
      a = frames.won[0].a
    if (k === 'fill') sprite(a, x, y, (r * (parseFloat(el.style.width) || 0)) / 100, b)
    else if (el.parentNode.classList.contains('beads') && !el.classList.contains('lit'))
      box(c, x, y, r, b, r * 0.5, '#ffdfa9', '#aa762d')
    else sprite(a, x, y, r, b)
    if (el.parentNode.id === 'tracks' || el.parentNode.id === 'landscapes')
      playMark(c, el, x, y, r, b, now, el.parentNode.id === 'tracks')
    if (k === 'scenery' && el.getAttribute('aria-busy') === 'true') {
      const angle = (now / 1100) * 2 * Math.PI
      c.strokeStyle = '#ffeeb0'
      c.lineWidth = 2
      c.beginPath()
      c.arc(x + r / 2, y + b / 2, r / 2 + 4, angle, angle + Math.PI)
      c.stroke()
    }
    if (el.getAttribute('aria-checked') === 'true') {
      c.fillStyle = '#ffde91'
      c.textAlign = 'center'
      c.font = 'bold 17px sans-serif'
      c.fillText('✓', x + r - 24, y + b * 0.6)
    }
    if (el.classList.contains('doneToday')) {
      box(c, x + r - 17, y, 19, 19, 10, '#15594e', '#f7d789')
      c.fillStyle = '#fff4c9'
      c.fillText('✓', x + r - 13, y + 14)
    }
    if (row.t) label(c, el, row, rect, doc, s)
  }
  function group(name, project, clip) {
    const rows = frames[name]
    if (!rows) return
    for (const source of rows) {
      const el = element(source.k)
      if (!el || el.closest('[hidden]')) continue
      if (clip && el === menu) continue
      const button = el.closest('button')
      let row = source
      if (row.alt) {
        const on =
          el.type === 'checkbox'
            ? el.checked
            : ['aria-current', 'aria-pressed', 'aria-checked'].some(
                (k) => button?.getAttribute(k) === 'true',
              )
        if (on !== row.on) row = row.alt
      }
      const rect = project(row.r, row.k, el)
      if (!rect) continue
      const area = bounds(rect)
      boxes.set(el, area)
      if (row.hit) hits.push({ el, area, clip })
      c.save()
      if (button?.disabled) c.globalAlpha *= button.parentNode.classList.contains('dock') ? 0.76 : 0.55
      if (pressed && button === pressed) {
        const rect = boxes.get(button)
        if (rect) {
          const dx = rect.left + rect.width / 2,
            dy = rect.top + rect.height / 2
          c.translate(dx, dy)
          c.scale(0.95, 0.95)
          c.translate(-dx, -dy)
        }
      }
      if (row.k === 'step') c.globalAlpha *= 0.8 - 0.2 * Math.cos((now / 1800) * 2 * Math.PI)
      paint(row, el, rect)
      c.restore()
    }
  }
  const place =
    (scale, dx, dy, sy = scale) =>
    ([x, y, r, b]) => [dx + x * scale, dy + y * sy, r * scale, b * sy]
  const center = (factor = s, offset = 0) =>
    place(factor, (w - W * factor) / 2, (h - H * factor) / 2 + offset)
  const footer = () => place(s, (w - W * s) / 2, h - bottom - (H - margin) * s)
  const bar = () => place(s, (w - W * s) / 2, top - margin * s)
  function guideBox(overhead) {
    const name = overhead ? 'guideTop' : 'guide'
    const rows = frames[name],
      container = rows[0].r,
      inner = rows[1].r
    const [, , , , size, weight, , spacing, family, , lineHeight] = rows[1].t
    const el = by('guide'),
      speaking = el.classList.contains('speaking')
    const text = (speaking ? by('caption') : el.firstElementChild).textContent
    const [anchorX, y, anchorW, anchorH] = (wide ? center() : overhead ? bar() : footer())(container)
    const padding = (container[2] - inner[2]) * s
    const max = wide ? anchorW : Math.min(w * (speaking ? 0.88 : 0.95), contentW - 8)
    c.font = (+weight >= 600 ? 'bold ' : '') + size * s + 'px ' + family
    const length = c.measureText(text).width + (text.length - 1) * spacing * s
    let width = wide ? max : Math.min(max, Math.max(54 * s, Math.ceil(length) + padding + s))
    let extra = (Math.max(1, Math.ceil(length / (max - padding))) - 1) * lineHeight * s
    let left = wide ? anchorX : (w - width) / 2,
      topY = y
    // The overhead grid spans at most 74% of the phone width. On a short
    // window with a tall cutout the extra system row would cover the first
    // intersections. Use the clear strip beside the capsule in that case.
    if (
      !wide &&
      overhead &&
      W < 650 &&
      win.capsule?.left &&
      y + anchorH + extra + 4 > (h - 0.74 * w) / 2
    ) {
      const end = win.capsule.left - 8
      width = Math.min(width, end - edge - 6)
      extra = clamp(Math.ceil(length / (width - padding)) - 1, 0, 1) * lineHeight * s
      left = Math.min((w - width) / 2, end - width)
      topY = Math.max(win.safe.top, (top + win.safe.top - anchorH - extra) / 2)
    }
    group(name, (rect, key) => {
      const inset = key === 'guide' ? 0 : padding
      return [
        left + inset / 2,
        topY + (rect[1] - container[1]) * s - (overhead ? 0 : extra),
        width - inset,
        rect[3] * s + extra,
      ]
    })
  }
  function title() {
    c.fillStyle = '#fff7e7'
    c.fillRect(0, 0, w, h)
    const bg = art.mobile
    if (wide) {
      cover(c, request('title'), 0, 0, w, h, 0.5, 0.51)
      if (w / h <= 1.5) {
        c.fillStyle = gradient(
          c.createLinearGradient(0, 0, w, 0),
          [0.08, '#fff8e7a3'],
          [0.36, '#fff8e750'],
          [0.56, '#fff8e700'],
        )
        c.fillRect(0, 0, w, h)
      }
    } else if (bg) {
      const height = (w * bg.height) / bg.width
      if (w / h >= 0.61) {
        const img = request('title')
        if (img) {
          const width = (0.56 * h * img.width) / img.height
          c.drawImage(img, (w - width) * 0.92, 0, width, 0.56 * h)
        }
        // The tablet stylesheet uses wide art above and the mobile
        // illustration below, with a parchment fade in the centre.
        c.drawImage(
          bg,
          0,
          bg.height - (0.34 * h * bg.width) / w,
          bg.width,
          (0.34 * h * bg.width) / w,
          0,
          0.66 * h,
          w,
          0.34 * h,
        )
        c.fillStyle = gradient(
          c.createLinearGradient(0, 0, 0, h),
          [0.39, '#fff6e400'],
          [0.53, '#fff6e4'],
          [0.66, '#fff6e4'],
          '#fff6e400',
        )
        c.fillRect(0, 0, w, h)
      } else {
        const squat = w / h >= 0.5
        c.drawImage(bg, 0, squat ? -h * 0.02 : (h - height) * 0.19, w, height)
        if (squat) {
          c.fillStyle = gradient(
            c.createLinearGradient(0, h * 0.38, 0, h * 0.53),
            '#fff6e400',
            '#fff6e4',
          )
          c.fillRect(0, h * 0.38, w, h * 0.62)
        }
      }
    }
    petals(c, now, w, h)
    const m = Math.min(contentW / W, h / (W === 393 ? 788 : H))
    const end = H * (1 - 0.078)
    const project = wide
      ? place(m, edge + (contentW - W * m) * 0.196, (h - H * m) / 2)
      : place(
          m,
          (w - W * m) / 2,
          h - Math.max(0.078 * h, bottom + (by('loading').hidden ? 24 : 55) * m) - end * m,
        )
    const buttons = place(s, w - W * s - edge, top - margin * s)
    group(
      body.classList.contains('load-error') ? 'failure' : by('boarding').hidden ? 'lobby' : 'boarding',
      (r, k) => {
        if (/^(language|preferences|titleSound)/.test(k)) return buttons(r)
        if (k === 'lobby' || k === 'titleArt') return
        const p = project(r)
        if (k === 'daily/0' || (k.startsWith('boarding/') && element(k)?.classList.contains('relic'))) {
          const period = k === 'daily/0' ? 4200 : 1400
          p[1] -= 3 * (1 - Math.cos((now / period) * Math.PI * 2))
        }
        return p
      },
    )
    const note = frames.resume[0].r
    if (by('loading').hidden && !by('resumeNote').hidden)
      group(
        'resume',
        place(
          m,
          wide ? edge + (contentW - W * m) * 0.196 : (w - W * m) / 2,
          h - bottom - (note[1] + note[3]) * m,
        ),
      )
  }
  function game() {
    if (body.classList.contains('clean')) return
    c.fillStyle = gradient(
      c.createLinearGradient(0, 0, 0, h),
      '#0a2b2e26',
      [0.16, '#0a2b2e00'],
      [0.8, '#0f282900'],
      '#0f282952',
    )
    c.fillRect(0, 0, w, h)
    if (body.classList.contains('movie')) {
      for (const k of ['freeze', 'skip', 'photoHint']) group(k, footer())
    } else if (!by('result').hidden) {
      const buttons = ['review', 'again', 'improve', 'leave'].filter((id) => !by(id).hidden)
      const key = 'result' + Number(!by('medals').hidden) + buttons.join(',')
      group(key, (r, k) => {
        const p = footer()(r)
        if (!wide) p[1] += Math.min(bottom - margin * s, H * 0.05 * s - margin * s)
        if (by('resultsList').hidden && k.startsWith('rematch')) {
          const button = frames[key].find((row) => row.k === 'rematch').r
          p[0] -= (button[0] + button[2] / 2 - W / 2) * s
        }
        return p
      })
    } else {
      group('header', bar())
      const mode = !by('swap').hidden
        ? 'pair'
        : !by('rivals').hidden
          ? 'game'
          : !by('restart').hidden
            ? by('hint').hidden
              ? 'intro'
              : 'puzzle'
            : by('reconnect').hidden
              ? 'friend'
              : 'reconnect'
      group('tools' + mode + Number(!by('home').hidden), footer())
      group('turn', wide ? center() : footer())
      const guide = by('guide')
      if (guide.firstElementChild.textContent || guide.classList.contains('speaking')) {
        const overhead = body.dataset.sight === 'top' || wide
        guideBox(overhead)
      }
      if (!by('talk').hidden && frames.talk.length) {
        const [x, y] = transformed(by('talk'))
        const { width, height } = talkSize()
        group('talk', ([a, b, r, h], k) => {
          if (k === 'talk') return [x, y, width, height]
          if (k === 'talk/0') return [x + 14 * s, y + 10 * s, r * s, h * s]
          return [x + 48 * s, y + 10 * s, width - 62 * s, height - 20 * s]
        })
      }
      if (!by('cameraMenu').hidden) group('cameraMenu', footer())
      if (!by('peerAsk').hidden) group('peerAsk', wide ? center() : bar())
      if (!by('lens').hidden) {
        const lens = by('lens'),
          [x, y] = transformed(lens)
        const [, , lw, lh] = frames.lens[0].r
        group(
          lens.classList.contains('blocked') ? 'lensBlocked' : 'lens',
          place(
            s,
            clamp(x, edge + 6, w - lw * s - edge - 6),
            clamp(y, top + 6, h - bottom - lh * s - 6),
          ),
        )
      }
    }
  }
  function pad() {
    const [x, y, r, b] = frames.collection11.find((v) => v.k === 'studioPad').r
    const start = wide ? 0 : top + (y - margin) * s
    return [x * s, start, w, h - bottom - (H - y - b - margin) * s - start]
  }
  function studio() {
    const name = 'collection' + Number(!by('inspect').hidden) + Number(!by('pose').hidden)
    const buttons = frames[name].find((row) => row.k === 'previousItem').r
    const correction = Math.max(0, footer()(buttons)[1] + buttons[3] * s - (h - bottom))
    group(name, (r, k) => {
      if (k === 'studioPad') return pad()
      if (r[1] < 90) return bar()(r)
      const p = footer()(r)
      p[1] -= correction
      return p
    })
  }
  function panelName() {
    const name = menu.dataset.panel
    if (name === 'score' && !by('musicIssue').hidden) return 'scoreIssue'
    if (name === 'map' && !by('previous').hidden) return 'mapBack'
    if (name === 'pause' && !by('resign').hidden) return 'pauseFriend'
    if (name === 'duel' && by('duelFriends').hidden) return 'duelGame'
    if (name === 'review' && by('versions').hidden) return 'reviewFree'
    if (name === 'friend') {
      if (!by('outgoing').hidden)
        return !by('incoming').hidden
          ? 'signal'
          : by('roomDigits').hidden
            ? 'answer'
            : by('roomQR').hidden
              ? 'outgoing'
              : 'qr'
      if (by('friendTabs').hidden && by('peerReset').hidden) return 'unavailable'
      if (by('friendTabs').hidden) return by('peerAction').hidden ? 'waiting' : 'invited'
      if (by('friendInput').inputMode === 'text') return by('incoming').hidden ? 'manual' : 'manualJoin'
      if (!by('incoming').hidden) return 'join'
    }
    return name
  }
  function modal() {
    let name = panelName()
    if (by('peerState').textContent && frames[name + 'Status']) name += 'Status'
    const frame = frames[name][0].r
    const map = name === 'map' || name === 'mapBack'
    const available = h - top - bottom - 18
    // Preserve the CSS width when a safe area shortens the map. Only
    // redistribute empty space between rows; never flatten round controls.
    const scale = map || name === 'help' ? s : Math.min(s, available / frame[3])
    const mh = Math.min(frame[3] * scale, available)
    const offset = clamp((h - mh) / 2, top + 9, h - bottom - 9 - mh)
    const dialogBox = [(w - frame[2] * scale) / 2, offset, frame[2] * scale, mh]
    const clip = bounds(dialogBox)
    if (previousPanel !== name) {
      if (!previousPanel) openedAt = now
      previousPanel = name
      scroll = 0
    }
    limit = map
      ? 0
      : Math.max(
          0,
          ...frames[name].map((row) =>
            row.k === 'menu' ? 0 : (row.r[1] + row.r[3] - frame[1] + 16) * scale - mh,
          ),
        )
    scroll = clamp(scroll, 0, limit)
    const base = place(scale, (w - W * scale) / 2, offset - frame[1] * scale)
    const project = (r, k, el) => {
      const p = base(r)
      if (!map) {
        p[1] -= scroll
        return p
      }
      const squeeze = mh / (frame[3] * scale)
      const stretch = el.classList.contains('mapSky') || ['mapPanel', 'route', 'studyCard'].includes(k)
      const anchor = p[1] + (stretch ? 0 : p[3] / 2)
      p[1] += (anchor - offset) * (squeeze - 1)
      if (stretch) p[3] *= squeeze
      if (k === 'chapterSeal' && !wide && W < 510) p[0] = (w - p[2]) / 2
      return p
    }
    hits.length = 0
    c.fillStyle = gradient(
      c.createRadialGradient(w * 0.48, h * 0.45, 0, w * 0.48, h * 0.45, h * 0.65),
      '#0c2523a6',
      '#072425d6',
    )
    c.fillRect(0, 0, w, h)
    boxes.set(menu, clip)
    c.save()
    c.translate(0, 10 * (1 - clamp((now - openedAt) / 230, 0, 1)) ** 2)
    dialog(c, ...dialogBox, map)
    rounded(c, clip.left + 5, clip.top + 5, clip.width - 10, clip.height - 10, 15)
    c.clip()
    group(name, project, clip)
    if (map) {
      if (!by('chapterMark').hidden) group('mark', project)
      for (const id of ['cancel', 'previous']) {
        if (by(id).hidden) continue
        for (const row of frames[name].filter((v) => v.k.split('/')[0] === id)) {
          const el = element(row.k)
          paint(row, el, project(row.r, row.k, el))
        }
      }
    }
    if (limit > 0) {
      const size = ((mh - 18) * mh) / (limit + mh)
      box(
        c,
        clip.right - 11,
        clip.top + 9 + (scroll / limit) * (mh - 18 - size),
        3,
        size,
        2,
        '#6c451c85',
      )
    }
    c.restore()
  }
  function scrollBy(dy) {
    if (picker) {
      picker.offset = clamp(picker.offset + dy, 0, picker.limit)
      invalidate()
      return
    }
    if (!menu.open || languages.open || !limit) return
    scroll = clamp(scroll + dy, 0, limit)
    invalidate()
  }
  function drawLanguageMenu() {
    c.fillStyle = '#062b272e'
    c.fillRect(0, 0, w, h)
    hits.length = 0
    const settings = menu.open
    const area = boxes.get(by(settings ? 'settingsLanguage' : 'language'))
    const name = settings ? 'settingsLanguages' : 'languages'
    const [x, y, r, b] = frames[name][0].r
    const right = settings
      ? (area?.right ?? w - 12) - 10 * s
      : area
        ? area.left + area.width / 2 + (r * s) / 2
        : w - 12
    const left = clamp(right - r * s, 12, w - 12 - r * s)
    const below = (area?.bottom ?? top) + 10
    const dy = clamp(
      below + b * s > h - bottom && area?.top - b * s - 10 > top ? area.top - b * s - 10 : below,
      top,
      h - bottom - b * s,
    )
    group(name, place(s, left - x * s, dy - y * s))
  }
  function draw(ms) {
    now = ms
    const language = doc.documentElement.lang
    if (language !== layout.lang) {
      if (!nextLanguage) {
        nextLanguage = language
        layout
          .loadProfiles(language)
          .then((profiles) => {
            if (doc.documentElement.lang === language) {
              layout.lang = language
              layout.profiles = profiles
              resize()
            }
            nextLanguage = undefined
            invalidate()
          })
          .catch((e) => {
            if (failed) return
            failed = true
            tt.showModal({
              title: '弈境 · 灵棋',
              content: String(e.message || e),
              confirmText: '重试',
              success: ({ confirm }) => {
                if (confirm) restart()
              },
            })
          })
      }
      return false
    }
    const lobby = body.classList.contains('at-title')
    const result = !lobby && !by('result').hidden
    if (result && !wasResult) awardedAt = now
    wasResult = result
    if (!menu.open) previousPanel = ''
    const motion = menu.open
      ? now - openedAt < 260 || menu.dataset.panel === 'score'
      : lobby || (result && now - awardedAt < 820) || by('scenery').getAttribute('aria-busy') === 'true'
    if (!dirty && (!motion || ms - last < 33)) return false
    dirty = false
    last = ms
    pendingArt = false
    c.setTransform(canvas.width / w, 0, 0, canvas.height / h, 0, 0)
    c.clearRect(0, 0, w, h)
    hits.length = 0
    boxes.clear()
    if (!menu.open || !captured) {
      if (lobby) title()
      else if (!by('collection').hidden) studio()
      else game()
      if (menu.open) {
        const bg = backdrop.canvas,
          ctx = bg.getContext('2d')
        ctx.clearRect(0, 0, bg.width, bg.height)
        ctx.drawImage(canvas, 0, 0, bg.width, bg.height)
        backdrop.revision++
        c.clearRect(0, 0, w, h)
      }
      captured = menu.open
    }
    if (menu.open) modal()
    if (!by('notice').hidden && by('peerAsk').hidden) {
      const short = by('notice').textContent.length < 9
      group(short ? 'shortNotice' : 'notice', (r) => {
        const p = center()(r)
        p[1] = Math.max(h * 0.18, top + 5)
        if (short) {
          p[2] = Math.max(p[2], Math.min(contentW * 0.9, by('notice').textContent.length * 17 + 44) * s)
          p[0] = (w - p[2]) / 2
        }
        return p
      })
    }
    if (languages.open) drawLanguageMenu()
    if (picker) drawPicker()
    // Keep the last complete composition during an asynchronous texture
    // change. The image onload callback schedules the next draw.
    if (pendingArt) return false
    presentedPanel = menu.open ? menu.dataset.panel : null
    trim(5)
    return true
  }
  function hit(x, y) {
    for (let i = hits.length - 1; i >= 0; i--) {
      const { area, el, clip } = hits[i]
      if ((!clip || contains(clip, x, y)) && contains(area, x, y)) return el
    }
    if (picker) return picker.cancel
    if (languages.open) return languages
    if (menu.open) return menu
    if (body.classList.contains('at-title')) return by('lobby')
    return null
  }
  function talkSize() {
    if (!frames.talk.length) return bounds([0, 0, 0, 0])
    const [, , , , size, , , tracking, family, , line] = frames.talk[2].t
    const text = by('talk').querySelector('span').textContent
    c.font = size * s + 'px ' + family
    const length = c.measureText(text).width + Math.max(0, text.length - 1) * tracking * s
    const width = Math.min(W >= 650 ? Math.min(w * 0.4, 285) : w * 0.47, Math.ceil(length) + 63 * s)
    const lines = Math.max(1, Math.ceil(length / Math.max(1, width - 62 * s)))
    return bounds([0, 0, width, (20 + lines * line) * s])
  }
  function rect(el) {
    if (el.id === 'studioPad') return bounds(pad())
    if (el.id === 'talk') return talkSize()
    if (el.id === 'lens') return bounds(place(s, 0, 0)(frames.lens[0].r))
    return boxes.get(el) || bounds([0, 0, w, h])
  }
  // Native HTML selects retain their optgroup headings, scrolling and
  // selected option. A platform action sheet cannot hold all 20 options.
  function openPicker(select) {
    const cancel = doc.createElement('button')
    cancel.onclick = () => {
      picker = null
      invalidate()
    }
    const items = []
    let selected = 0
    for (const [index, option] of Array.from(select.options).entries()) {
      if (!option.previousElementSibling) {
        items.push({ text: option.parentElement.getAttribute('label') })
      }
      const el = doc.createElement('button')
      el.textContent = option.textContent
      el.onclick = () => {
        select.selectedIndex = index
        select.onchange()
        cancel.click()
      }
      if (index === select.selectedIndex) selected = items.length
      items.push({ el, text: option.textContent, index })
    }
    picker = { cancel, items, select, selected }
    invalidate()
  }
  function drawPicker() {
    hits.length = 0
    const { items, select, selected } = picker
    const line = clamp(44 * s, 36, 50)
    const height = Math.min(line * 12, h - top - bottom - 24)
    const width = Math.min(contentW - 36, 364)
    const x = (w - width) / 2,
      start = Math.max(top + 8, (h - height) / 2)
    picker.limit = Math.max(0, items.length * line - height)
    picker.offset = clamp(picker.offset ?? selected * line - (height - line) / 2, 0, picker.limit)
    c.save()
    c.fillStyle = '#00000058'
    c.fillRect(0, 0, w, h)
    box(c, x, start, width, height, 12, '#fcfcfc')
    rounded(c, x, start, width, height, 12)
    c.clip()
    const clip = bounds([x, start, width, height])
    items.forEach(({ el, text, index }, i) => {
      const y = start + i * line - picker.offset
      if (y > start + height || y + line < start) return
      const on = index === select.selectedIndex
      if (!el || pressed === el) {
        c.fillStyle = '#eeeeef'
        c.fillRect(x, y, width, line)
      }
      c.fillStyle = el ? '#181818' : '#686868'
      c.textBaseline = 'middle'
      c.textAlign = 'left'
      c.font = (el ? '' : 'bold ') + (el ? 17 : 13) + 'px sans-serif'
      c.fillText(text, x + (el ? 30 : 14), y + line / 2, width - 78)
      if (on) c.fillText('✓', x + width - 36, y + line / 2)
      if (el) hits.push({ el, clip, area: bounds([x, y, width, line]) })
    })
    if (picker.limit > 0) {
      const fraction = height / (items.length * line)
      box(c, x + width - 6, start + picker.offset * fraction, 3, height * fraction, 2, '#999')
    }
    c.restore()
  }
  return {
    canvas,
    draw,
    hit,
    rect,
    invalidate,
    resize,
    openPicker,
    scrollBy,
    trim,
    get inputReady() {
      return (
        !pendingArt &&
        !failed &&
        layout.lang === doc.documentElement.lang &&
        presentedPanel === (menu.open ? menu.dataset.panel : null)
      )
    },
    get language() {
      return layout.lang
    },
    get backdrop() {
      return menu.open ? backdrop : null
    },
    dispose() {
      failed = true
      observer.disconnect()
    },
    press(el) {
      if (pressed !== el) {
        pressed = el
        invalidate()
      }
    },
  }
}

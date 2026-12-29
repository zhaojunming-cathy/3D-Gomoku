import { seal } from './paint'

const plain = (el) =>
  Array.from(el.childNodes)
    .filter((n) => n.nodeType === 3)
    .map((n) => n.nodeValue)
    .join('')
    .trim()
    .replace(/\s+/g, ' ')
function lines(c, text, w, spacing, count) {
  if (count < 2) return [text]
  const out = []
  let current = ''
  for (const word of text.match(/[a-z0-9]+|./gi) || []) {
    const next = current + word
    if (
      current &&
      c.measureText(next).width + spacing * (next.length - 1) > w + 0.5 &&
      out.length < count - 1 &&
      !/^[，。！？、!?.]$/.test(word)
    ) {
      out.push(current.trim())
      current = word
    } else current = next
  }
  if (current) out.push(current.trim())
  return out
}
export function label(c, el, row, rect, doc, uiScale) {
  const { k, r, t } = row
  const [x, y, w, h] = rect
  const flex = k === 'guide/0' || k === 'talk/1'
  const sx = w / r[2],
    sy = h / r[3],
    scale = flex ? uiScale : Math.min(sx, sy)
  const [tx, ty, tw, th, fs, weight, color, tracking, family, align, lineHeight, shadow] = t
  let str = plain(el),
    ink = color
  if (el.localName === 'textarea') {
    str = el.value || el.getAttribute('placeholder') || ''
    if (!el.value) ink = '#966b42'
  }
  if (el.localName === 'select') str = (el.options[el.selectedIndex]?.textContent || '') + '  ﹀'
  if (el.localName === 'textarea' && str.length > 80) str = str.slice(0, 79) + '…'
  if (k === 'guide/0' && el.parentElement.classList.contains('speaking'))
    str = doc.getElementById('caption').textContent
  if (!str) return
  let f = fs * scale
  if (el.matches('.seal,.studioTitle span,.stamp') && str.length <= 3)
    return seal(c, str, x, y, w, h, f, el.className !== '')
  let cx = x + (tx + tw / 2 - r[0]) * sx,
    cy = y + (ty + th / 2 - r[1]) * sy
  let max = Math.max(tw + 6, r[2] - 3) * sx,
    limit = Math.max(1, Math.round(th / lineHeight)),
    left = false
  if (el.matches('.plaque span')) {
    cx = x + w / 2
    cy = y + h / 2
    max = Math.max(w, el.parentNode.id === 'playStudy' ? 58 : 128) * 1.05
  }
  if (
    el.matches(
      '.dock span,.portals span,.stars b,#turn b,#turn small,#route b,#menuTitle,#volumeValue,#result strong,#result small,#verdict,#mode,#moves,#itemName,#itemNote,#stoneName,#peerState,#languageName,#replayName,#chapterName,#chapterIndex,#pausedAt,#saveInfo,#dailyGoal,#calendar,#boundFor',
    )
  ) {
    cx = x + w / 2
    cy = y + h / 2
  }
  if (
    el.matches(
      '#mode,#moves,#opponentStyle,#rank,#opponentName,#record,#lessonTip,#lessonName,#lessonNumber,#tracks span,#tracks small,dt,dd,#languageChoices span,#browserLanguage,#talk span,#talk b',
    )
  ) {
    cx = x
    left = true
    if (el.matches('#mode,#moves')) max = 110 * sx
    if (el.matches('#opponentStyle,#rank,#record')) max = 158 * sx
    if (el.matches('#tracks span,#tracks small')) max = 128 * sx
    if (el.matches('#lessonTip,#lessonName,#lessonNumber')) max = 117 * sx
    if (el.matches('#talk span')) {
      limit = Math.max(1, Math.round(h / (lineHeight * scale)))
      max = w
      cy = y + h / 2
    }
  }
  if (align === 'left' && el.matches('p,dd,dt')) {
    cx = x
    left = true
  }
  if (k === 'guide/0' || el.id === 'notice') {
    max = w - (el.id === 'notice' ? 30 : 0) * scale
    cx = x + w / 2
    cy = y + h / 2
    if (el.id === 'notice') limit = Math.max(1, Math.round((h / scale - 16) / lineHeight))
    else limit = Math.max(1, Math.round(h / (lineHeight * scale)))
    f = fs * scale
  }
  if (el.matches('#step')) {
    cx = x + w * 0.25
    max = 161 * sx
  }
  if (el.matches('#percent')) cx = x + w * 0.8
  if (el.matches('#result strong'))
    ink = doc.getElementById('result').classList.contains('success') ? '#174a42' : '#854831'
  if (el.matches('#peerState.error')) ink = '#a13e1e'
  if (el.matches('#route b') && el.parentElement.classList.contains('won')) ink = '#fff1b9'
  if (el.matches('#turn small,#turn b')) max = 114 * sx
  if (
    el.matches(
      '#peerState,#friendTip,#replayName,#commentary,#confirmLine,#verdict,#saveInfo,#dailyNote,#dailyGoal,#pausedAt,#itemNote,#result small',
    )
  ) {
    max = (el.id === 'itemNote' ? 363 : 295) * sx
    if (el.matches('#commentary,#dailyNote,#friendTip,#confirmLine')) limit = 2
  }
  if (el.matches('textarea,select')) {
    cx = x + w / 2
    cy = y + h / 2
    max = w - 10
    if (el.localName === 'textarea') limit = 2
  }
  if (el.matches('#menuTitle')) max = 212 * sx
  if (el.matches('.tagline')) {
    cx = x + w / 2
    cy = y + h / 2
    max = 88 * sx
  }
  if (el.matches('button:has(svg),button:has(.relic),label,#settingsLanguage span:first-child')) {
    max = (tw + 7) * sx
  }
  if (el.matches('#settingsLanguage .languageValue span')) max = (tw + 3) * sx
  c.save()
  c.fillStyle = ink
  c.textAlign = 'center'
  c.textBaseline = 'middle'
  const lang = doc.documentElement.lang
  const name = family
  const bold = Number(weight) >= 600 ? 'bold ' : ''
  c.font = bold + f.toFixed(2) + 'px ' + name
  if (shadow !== 'none') {
    const match = shadow.match(/(rgba?\([^)]+\)) ([-.\d]+)px ([-.\d]+)px ([-.\d]+)px/)
    if (match) {
      c.shadowColor = match[1]
      c.shadowOffsetY = +match[3] * 2
      c.shadowBlur = +match[4] * 2
    }
  }
  const space = lang === 'en' ? 0 : tracking * scale
  const parts = lines(c, str, max, space, limit)
  for (const [i, line] of parts.entries()) {
    const chars = Array.from(line)
    const gap = chars.length > 1 ? space : 0
    const widths = chars.map((ch) => c.measureText(ch).width)
    const length = widths.reduce((a, b) => a + b, 0) + gap * (chars.length - 1)
    const fit = Math.min(1, max / Math.max(1, length))
    c.save()
    if (el.id === 'stoneName' && el.matches('.pale,.dark')) {
      const pale = el.classList.contains('pale'),
        r = 8 * scale
      const x = cx - (length * fit) / 2 - r / 2
      const g = c.createRadialGradient(
        x - 0.4 * r,
        cy - 0.52 * r,
        0,
        x - 0.4 * r,
        cy - 0.52 * r,
        r * 1.65,
      )
      g.addColorStop(0, pale ? '#fff' : '#7c7585')
      g.addColorStop(0.6, pale ? '#fff9ef' : '#251e36')
      g.addColorStop(1, pale ? '#bcaa94' : '#0a0414')
      c.save()
      c.fillStyle = g
      c.shadowBlur = 4
      c.shadowOffsetY = 2
      c.shadowColor = '#46231388'
      c.beginPath()
      c.arc(x, cy, r, 0, 2 * Math.PI)
      c.fill()
      c.restore()
      cx += r * 1.5
    }
    c.translate(
      left ? cx + (length * fit) / 2 : cx,
      cy + (i - (parts.length - 1) / 2) * lineHeight * scale + 0.4 * scale,
    )
    c.scale(fit, 1)
    if (gap < 0.1) c.fillText(line, 0, 0)
    else {
      let px = -length / 2
      chars.forEach((ch, j) => {
        c.fillText(ch, px + widths[j] * 0.5, 0)
        px += widths[j] + gap
      })
    }
    if (
      k === 'menuTitle' &&
      (lang === 'zh-CN' ||
        (doc.documentElement.clientWidth > 650 && doc.documentElement.clientHeight > 540))
    ) {
      c.shadowBlur = 0
      c.fillStyle = '#c5954a'
      c.font = 'bold ' + f * 0.53 + 'px serif'
      c.fillText('✦', -length / 2 - 15, 0)
      c.fillText('✦', length / 2 + 15, 0)
    }
    c.restore()
  }
  c.restore()
}

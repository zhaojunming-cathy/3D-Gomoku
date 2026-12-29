// Browser gradients and ornament vectors that depend on runtime dimensions.
export function rounded(c, x, y, w, h, r) {
  r = Math.min(w / 2, h / 2, r)
  c.beginPath()
  c.moveTo(x + r, y)
  c.arcTo(x + w, y, x + w, y + h, r)
  c.arcTo(x + w, y + h, x, y + h, r)
  c.arcTo(x, y + h, x, y, r)
  c.arcTo(x, y, x + w, y, r)
  c.closePath()
}
export function box(c, x, y, w, h, r, bg, line, width = 1) {
  rounded(c, x, y, w, h, r)
  if (bg) {
    c.fillStyle = bg
    c.fill()
  }
  if (line) {
    c.lineWidth = width
    c.strokeStyle = line
    c.stroke()
  }
}
export function gradient(g, ...colors) {
  for (let i = 0; i < colors.length; i++) {
    const color = colors[i]
    if (Array.isArray(color)) g.addColorStop(color[0], color[1])
    else g.addColorStop(i / (colors.length - 1), color)
  }
  return g
}
export function cover(c, img, x, y, w, h, px = 0.5, py = 0.5, r = 0) {
  if (!img) return
  const s = Math.max(w / img.width, h / img.height)
  c.save()
  rounded(c, x, y, w, h, r)
  c.clip()
  c.drawImage(
    img,
    x + (w - img.width * s) * px,
    y + (h - img.height * s) * py,
    img.width * s,
    img.height * s,
  )
  c.restore()
}
export function dialog(c, x, y, w, h, map) {
  c.save()
  c.shadowColor = '#0c1e1dd9'
  c.shadowBlur = 70
  c.shadowOffsetY = 18
  box(c, x - 6, y - 6, w + 12, h + 12, 26, '#f4ce7f')
  c.restore()
  const paper = gradient(
    c.createRadialGradient(x + w / 2, y, 2, x + w / 2, y, h * 1.13),
    [0.1, '#fffbec'],
    [0.6, '#fff1d1'],
    '#f3d698',
  )
  for (const [d, ink] of [
    [-5, '#184841'],
    [-1, '#633317'],
    [0, '#eecc80'],
    [3, '#d6ac62'],
    [6, '#ffedbc'],
    [9, '#d4b079'],
    [10, map ? '#132d2b' : paper],
  ])
    box(c, x + d, y + d, w - d * 2, h - d * 2, 20 - d, ink)
}
export function mapSky(c, img, x, y, w, h) {
  cover(c, img, x, y, w, h, 0.5, 0.5, 16)
  box(
    c,
    x,
    y,
    w,
    h,
    16,
    gradient(
      c.createLinearGradient(0, y, 0, y + h),
      '#061e21ba',
      [0.27, '#061e2100'],
      [0.6, '#07232100'],
      [0.96, '#0723219c'],
    ),
  )
  box(
    c,
    x,
    y,
    w,
    h,
    16,
    gradient(
      c.createRadialGradient(x + w / 2, y + h / 2, 0, x + w / 2, y + h / 2, h * 0.65),
      [0.42, '#1c373108'],
      '#12343976',
    ),
  )
  box(c, x + 1.5, y + 1.5, w - 3, h - 3, 15, null, '#8e6c37', 3)
  box(c, x + 4, y + 4, w - 8, h - 8, 13, null, '#e7c680', 2)
}
export function route(c, el, x, y, w, h) {
  const pts = Array.from(el.querySelectorAll('button'), (b) => [
    x + (w * parseFloat(b.style.left)) / 100,
    y + (h * parseFloat(b.style.top)) / 100,
  ])
  c.save()
  c.beginPath()
  pts.forEach(([x, y], i) => {
    if (!i) return c.moveTo(x, y)
    const [px, py] = pts[i - 1],
      mid = (x + px) / 2
    c.bezierCurveTo(mid, py, mid, y, x, y)
  })
  c.lineCap = 'round'
  c.lineWidth = 5
  c.strokeStyle = '#81501bd9'
  c.stroke()
  c.lineWidth = 2.5
  c.strokeStyle = '#ffe494'
  c.setLineDash?.([4, 4])
  c.stroke()
  c.restore()
}
export function star(c, lit, x, y, w, h) {
  c.save()
  c.translate(x, y)
  c.scale(w / 40, h / 40)
  c.beginPath()
  c.moveTo(20, 2)
  for (const [a, b] of [
    [25, 13],
    [38, 15],
    [28.5, 24.5],
    [31, 37],
    [20, 31],
    [9, 37],
    [11.5, 24.5],
    [2, 15],
    [15, 13],
  ])
    c.lineTo(a, b)
  c.closePath()
  c.lineJoin = 'round'
  c.lineWidth = 2
  c.fillStyle = lit ? '#ffbd30' : '#8c6742'
  c.strokeStyle = lit ? '#fff2aa' : '#70441c'
  c.fill()
  c.stroke()
  c.fillStyle = '#fff8cf9e'
  c.beginPath()
  c.moveTo(20, 4)
  c.lineTo(20, 21)
  c.lineTo(5, 16)
  c.lineTo(16, 14)
  c.closePath()
  c.moveTo(20, 21)
  c.lineTo(30, 35)
  c.lineTo(20, 29)
  c.closePath()
  c.moveTo(20, 21)
  c.lineTo(36, 16)
  c.lineTo(28, 24)
  c.closePath()
  c.fill()
  c.restore()
}
export function slider(c, el, x, y, w, h) {
  const p = Number(el.value) / (+el.max || 100),
    a = y + h / 2
  if (el.id === 'through') {
    box(c, x, a - 3.5, w, 7, 3.5, '#e3e3e3', '#aaa')
    box(c, x, a - 3.5, w * p, 7, 3.5, '#216254')
    box(c, x + (w - 16) * p, a - 8, 16, 16, 8, '#216254')
    return
  }
  box(c, x, a - 3, w, 6, 2, '#d6b57a')
  box(c, x, a - 3, w * p, 6, 2, '#18755e')
  const q = x + 10 + (w - 20) * p
  box(
    c,
    q - 10,
    a - 10,
    20,
    20,
    10,
    gradient(c.createLinearGradient(0, a - 10, 0, a + 10), '#fffef2', '#feebc7', '#e3be86'),
    '#995225',
  )
}
export function seal(c, text, x, y, w, h, f, rotate = true) {
  c.save()
  c.translate(x + w / 2, y + h / 2)
  if (rotate) c.rotate(0.0873)
  box(c, -w / 2, -h / 2, w, h, 5, '#ae3321', '#b5432e', 2)
  box(c, 2 - w / 2, 2 - h / 2, w - 4, h - 4, 4, null, '#ffe8b7')
  c.textAlign = 'center'
  c.textBaseline = 'middle'
  c.font = 'bold ' + f + 'px Kaiti SC,serif'
  c.fillStyle = '#fff6d7'
  const letters = [...text]
  letters.forEach((s, i) => c.fillText(s, 0, (i - (letters.length - 1) / 2) * f * 1.14))
  c.restore()
}
export function petals(c, t, w, h) {
  for (let i = 0; i < 15; i++) {
    const phase = ((t / 1000 + i * 1.81) / (10 + (i % 6) * 2)) % 1
    const s = (i + 1) % 4 === 0 ? 0.45 : (i + 1) % 3 === 0 ? 1.35 : 1
    c.save()
    c.translate(w * (((i * 71 + 3) % 100) / 100 - 0.09 + 0.22 * phase), h * (phase * 1.1 - 0.04))
    c.rotate(((24 + phase * 501) * Math.PI) / 180)
    c.scale(s, s)
    c.globalAlpha = Math.min(0.78, phase * 6.6, (1 - phase) * 1.85)
    c.fillStyle = gradient(c.createLinearGradient(-3, -2, 4, 3), '#ffedc5', '#ffa4a1', '#ef7c7b')
    c.beginPath()
    c.moveTo(-4, 2)
    c.quadraticCurveTo(-4, -3, 4, -2)
    c.quadraticCurveTo(4, 3, -4, 2)
    c.fill()
    c.restore()
  }
}

// Keep the animated selection mark independent of the album art and its
// translucent CSS overlay. Keyframes match score.css.
export function playMark(c, el, x, y, w, h, time, album) {
  const playing = el.classList.contains('playing')
  const busy = el.getAttribute('aria-busy') === 'true'
  if (!playing && el.getAttribute('aria-pressed') !== 'true') return
  const size = album ? Math.min(26, h * 0.26) : Math.min(24, h * 0.27)
  c.save()
  c.translate(x + w - size / 2 - 8, y + size / 2 + 7)
  c.scale(size / 26, size / 26)
  box(c, -13, -13, 26, 26, 13, album ? '#0a473fee' : '#146451', '#ffda8c')
  c.fillStyle = c.strokeStyle = album ? '#ffda8c' : '#fff'
  if (busy) {
    c.rotate((time / 2000) * Math.PI * 1.75)
    for (let i = 0; i < 8; i++) {
      c.rotate(Math.PI / 4)
      c.fillRect(-1, -6, 2, 2)
    }
  } else if (playing) {
    const p = (time % 1250) / 1250
    const poses = [
      [0.55, 1, 0.7],
      [0.9, 0.45, 0.3],
      [0.4, 0.65, 1],
      [0.55, 1, 0.7],
    ]
    const steps = [0, 0.33, 0.6, 1]
    const index = p < 0.33 ? 0 : p < 0.6 ? 1 : 2
    const t = (1 - Math.cos((Math.PI * (p - steps[index])) / (steps[index + 1] - steps[index]))) / 2
    poses[index].forEach((a, i) => {
      const v = 14 * (a + (poses[index + 1][i] - a) * t)
      c.fillRect((i - 1) * 5 - 1, -v / 2, 2, v)
    })
  } else {
    c.lineWidth = 2
    c.beginPath()
    c.moveTo(-5, -1)
    c.lineTo(-1, 3)
    c.lineTo(5, -4)
    c.stroke()
  }
  c.restore()
}

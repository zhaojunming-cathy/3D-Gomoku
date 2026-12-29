// Executed inside the browser. Keep only the paint properties, local bounds
// and text metrics. Game state, translated strings and hits stay live.
export function measure() {
  const styles = [],
    ids = new Map(),
    frames = {}
  const n = (x) => Math.round(x * 10) / 10
  const rect = (r) => [n(r.left), n(r.top), n(r.width), n(r.height)]
  const key = (e) =>
    e.id || key(e.parentElement) + '/' + Array.prototype.indexOf.call(e.parentElement.children, e)
  function decorate(el, s, r) {
    const svg = el.localName === 'svg'
    const plaque = el.classList.contains('plaque')
    if (
      el.matches(
        '#menu,.mapSky,#reviewBoard,#todayDiagram,#menuTitle,#titleArt,.relic,#shade,#lobby,.petals,.petals *,#collection,#route>svg,.hall h1,.tagline,.tagline i,#languageMenu,input[type=range],#tracks button i,.stars i,.stars svg,.seal,.studioTitle span',
      ) ||
      (el.closest('.plaque') && !plaque)
    )
      return -1
    const photo = el.matches('.avatar,.mapSky,.duelVista,#tracks button,#landscapes button')
    const props = (style, names) =>
      names
        .split(' ')
        .map((k) => k + ':' + style.getPropertyValue(k) + ';')
        .join('')
    const paint = 'border-radius border-top border-right border-bottom border-left box-shadow'
    const paintLayer = (style) =>
      props(
        style,
        paint +
          ' background-color background-image background-size background-position background-repeat',
      )
    let extras = ''
    for (const type of ['before', 'after']) {
      const p = getComputedStyle(el, '::' + type)
      if (
        el.matches('#languageChoices button') ||
        p.content === 'none' ||
        p.display === 'none' ||
        (el.matches('#stoneName,#menuTitle,#languageChoices button,#landscapes button') &&
          type === 'before')
      )
        continue
      const pos = p.position === 'absolute' ? props(p, 'left top right bottom') : ''
      extras +=
        '@::' +
        type +
        '{' +
        paintLayer(p) +
        pos +
        props(
          p,
          'display position width height transform scale content margin color font-size font-weight font-family opacity',
        ) +
        '}'
    }
    if (
      !extras &&
      !svg &&
      !plaque &&
      s.boxShadow === 'none' &&
      s.backgroundImage === 'none' &&
      s.backgroundColor === 'rgba(0, 0, 0, 0)' &&
      ['Top', 'Bottom', 'Left', 'Right'].every((k) => parseFloat(s['border' + k + 'Width']) === 0)
    )
      return -1
    let w = Math.ceil(r.width),
      h = Math.ceil(r.height)
    if (el.id === 'result') h = 235
    if (el.matches('#route button')) {
      w = h = 52
    }
    if (plaque) {
      w = 320
      h = 64
    }
    if (svg) {
      w = h = 30
    }
    if (el.matches('.avatar')) w = h = el.closest('#opponents') ? 51 : 90
    const pad = svg ? 3 : plaque ? 16 : el.matches('#menu') ? 10 : el.matches('#route button') ? 18 : 12
    let body = svg ? el.outerHTML : plaque ? el.querySelector('svg').outerHTML : ''
    const ink = plaque ? getComputedStyle(el.querySelector('svg')) : s
    const inner = body
      ? '@ svg{display:block;width:100%;height:100%;color:' +
        ink.color +
        ';stroke-width:' +
        ink.strokeWidth +
        ';--surface:' +
        s.getPropertyValue('--surface') +
        ';}'
      : ''
    const rule =
      '@{position:absolute;display:flex;justify-content:' +
      s.justifyContent +
      ';align-items:' +
      s.alignItems +
      ';' +
      (photo ? props(s, paint) : paintLayer(s)) +
      (svg || plaque ? props(s, 'filter') : '') +
      (el.matches('#route button,#books button,.toggles input')
        ? 'justify-content:center;align-items:center;'
        : '') +
      (el.matches('.toggles input') ? 'justify-content:flex-start;' : '') +
      '}' +
      extras +
      inner
    const value = { w, h, pad, body, rule }
    const id = JSON.stringify(value)
    if (!ids.has(id)) {
      ids.set(id, styles.length)
      styles.push(value)
    }
    return ids.get(id)
  }
  function read(el) {
    const r = el.getBoundingClientRect()
    if (!r.width || !r.height) return
    const s = getComputedStyle(el)
    if (s.visibility === 'hidden') return
    const item = { k: key(el), r: rect(r) }
    const a = decorate(el, s, r)
    if (a >= 0) item.a = a
    const t = Array.from(el.childNodes).find((e) => e.nodeType === 3 && e.nodeValue.trim())
    if (t || el.matches('select,textarea,output')) {
      let box = r
      if (t && !el.matches('select,textarea')) {
        const range = document.createRange()
        range.selectNodeContents(t)
        box = range.getBoundingClientRect()
      }
      item.t = [
        ...rect(box),
        n(parseFloat(s.fontSize)),
        s.fontWeight,
        s.color,
        n(parseFloat(s.letterSpacing) || 0),
        s.fontFamily,
        s.textAlign,
        n(parseFloat(s.lineHeight) || parseFloat(s.fontSize) * 1.2),
        s.textShadow,
      ]
    }
    if (el.matches('button,input,label,select,textarea,#studioPad')) item.hit = 1
    if (
      item.a !== undefined ||
      item.t ||
      item.hit ||
      el.id ||
      el.matches(
        'canvas,.relic,.hall h1,.languageValue,.mapSky,.duelVista,.tagline,.studioTitle,.stars i,.track,header',
      )
    )
      return item
  }
  function capture(name, selector) {
    const root = document.querySelector(selector)
    const nodes = [root, ...root.querySelectorAll('*')].filter(
      (e) => !e.closest('svg *,.petals,.plaque svg,.stars svg,option,optgroup'),
    )
    const rows = nodes.map(read).filter(Boolean)
    const changes = []
    for (const el of nodes) {
      const attr = ['aria-pressed', 'aria-checked', 'aria-current'].find((k) => el.hasAttribute(k))
      if (attr) {
        const v = el.getAttribute(attr)
        changes.push(() => el.setAttribute(attr, v))
        el.setAttribute(attr, String(v !== 'true'))
      }
      if (el.matches('input[type=checkbox]')) {
        el.checked = !el.checked
        changes.push(() => (el.checked = !el.checked))
      }
    }
    if (changes.length) {
      const map = new Map(rows.map((row) => [row.k, row]))
      for (const e of nodes) {
        const parent = e.closest('[aria-pressed],[aria-checked],[aria-current],input[type=checkbox]')
        if (!parent) continue
        const other = read(e),
          row = map.get(key(e))
        if (!row || !other || JSON.stringify(row) === JSON.stringify(other)) continue
        row.alt = other
        row.on = parent.matches('input')
          ? !parent.checked
          : ![...parent.attributes].some(
              (a) => /^aria-(pressed|checked|current)$/.test(a.name) && a.value === 'true',
            )
      }
      for (const change of changes) change()
    }
    frames[name] = rows
  }
  window.measureUI(capture)
  return { frames, styles, motifs: document.querySelector('.motifs').outerHTML }
}

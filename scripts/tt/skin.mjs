import { chromium } from 'playwright-core'
import { build } from 'esbuild'
import sharp from 'sharp'
import { measure } from './measure.js'
import fs from 'node:fs'
import { createHash } from 'node:crypto'

const browserConfig = { channel: 'chrome', headless: true, args: ['--disable-gpu'] }
const density = 3
const width = 680,
  height = 680
// Group decorations by the screens that actually use them. A phone can keep
// just the current screen and shared controls decoded at full 3x density.
function groupName(panel) {
  if (/^(lobby|resume|boarding|failure|languages|mutetitleSound)/.test(panel)) return 'title'
  if (
    /^(header|turn|guide|talk|tools|peerAsk|lens|freeze|skip|photoHint|mutesound|playfreeze|notice|shortNotice)/.test(
      panel,
    )
  )
    return 'board'
  if (/^(collection|cameraMenu)/.test(panel)) return 'camera'
  if (/^(map|mark|won|daily)/.test(panel)) return 'map'
  if (/^(result|review|pausefollow)/.test(panel)) return 'end'
  if (/^(duel|scene)/.test(panel)) return 'duel'
  if (/^(settings|help|pause|reset|shrinkfs)/.test(panel)) return 'settings'
  if (/^score/.test(panel)) return 'music'
  return 'friend'
}
function pack(styles, profiles) {
  const pages = [],
    sprites = []
  const roles = styles.map(() => new Set())
  for (const { frames } of profiles) {
    for (const [name, rows] of Object.entries(frames))
      for (const row of rows) {
        const group = groupName(name)
        for (const source of [row, row.alt]) {
          if (source?.a != null) roles[source.a].add(group)
          if (source?.disabled != null) roles[source.disabled].add(group)
        }
      }
  }
  const buckets = roles.map((used) => (used.size === 1 ? [...used][0] : 'common'))
  let x = 0,
    y = 0,
    row = 0
  for (const [id, s] of Array.from(styles.entries()).sort(
    ([i, a], [j, b]) => buckets[i].localeCompare(buckets[j], 'en') || b.h + 2 * b.pad - a.h - 2 * a.pad,
  )) {
    const w = s.w + s.pad * 2,
      h = s.h + s.pad * 2
    if (w > width || h > height) throw Error('Oversize UI decoration ' + JSON.stringify(s).slice(0, 100))
    if (x + w > width) {
      x = 0
      y += row + 1
      row = 0
    }
    if (!pages.length || pages.at(-1).group !== buckets[id] || y + h > height) {
      pages.push({ group: buckets[id], html: '', css: '', bottom: 0, right: 0 })
      x = y = row = 0
    }
    const p = pages.at(-1)
    const cls = 'item' + id
    p.css += s.rule.replaceAll('@', '.' + cls)
    p.html +=
      '<div style="position:absolute;overflow:hidden;left:' +
      x +
      'px;top:' +
      y +
      'px;width:' +
      w +
      'px;height:' +
      h +
      'px"><div class="' +
      cls +
      '" style="left:' +
      s.pad +
      'px;top:' +
      s.pad +
      'px;width:' +
      s.w +
      'px;height:' +
      s.h +
      'px">' +
      s.body +
      '</div></div>'
    sprites[id] = [pages.length - 1, x, y, s.w, s.h, s.pad]
    p.bottom = Math.max(p.bottom, y + h)
    p.right = Math.max(p.right, x + w)
    x += w + 1
    row = Math.max(h, row)
  }
  return { pages, sprites }
}
export async function compileSkin(template, css) {
  const js = (
    await build({
      entryPoints: ['scripts/tt/fixture.js'],
      write: false,
      bundle: true,
      format: 'iife',
      minify: true,
      define: {
        FILES: JSON.stringify(
          Object.fromEntries(
            fs
              .readdirSync('assets/art')
              .filter((n) => n.endsWith('.webp'))
              .map((n) => [n.slice(0, -5), n]),
          ),
        ),
        ENABLE_ONLINE: 'true',
        SHARE_BASE: '"https://example.org/"',
        TEST_MODE: 'false',
        FULL_LAUNCH: 'false',
      },
    })
  ).outputFiles[0].text
  const hash = createHash('sha256')
    .update(template + css + js + measure.toString() + fs.readFileSync(import.meta.filename, 'utf8'))
    .digest('hex')
    .slice(0, 16)
  const dir = 'test-output/tt/skin-' + hash
  if (fs.existsSync(dir + '/layout.json')) {
    const layout = JSON.parse(fs.readFileSync(dir + '/layout.json'))
    return {
      layout,
      atlases: Array.from({ length: layout.count }, (_, i) => fs.readFileSync(dir + '/' + i + '.webp')),
    }
  }
  fs.mkdirSync(dir, { recursive: true })
  const browser = await chromium.launch(browserConfig)
  try {
    const styles = [],
      profiles = []
    let motifs = ''
    const stylesByRole = new Map()
    // Reflow the same live controls using the web stylesheet's breakpoints.
    // Reuse their decorative strokes across profiles without shipping new atlases.
    for (const lang of ['zh-CN', 'en', 'ja', 'ko'])
      for (const [width, height] of [
        [393, 852],
        [375, 667],
        [768, 1024],
        [852, 393],
      ]) {
        const viewport = { width, height }
        const page = await browser.newPage({
          locale: 'zh-CN',
          hasTouch: true,
          isMobile: true,
          viewport,
          deviceScaleFactor: density,
        })
        page.on('pageerror', (e) => console.error(e.message))
        await page.setContent(
          template.replace(
            '/*CSS*/',
            () =>
              css +
              '\n*,*::before,*::after{animation:none!important;transition:none!important;outline:none!important}',
          ),
        )
        await page.addScriptTag({ content: js })
        if (lang !== 'zh-CN') {
          await page.evaluate((lang) => {
            document.getElementById('language').click()
            document.querySelector('[data-lang="' + lang + '"]').click()
            if (document.documentElement.lang !== lang) throw Error('Language unavailable ' + lang)
          }, lang)
        }
        const measured = await page.evaluate(measure)
        await page.close()
        motifs = measured.motifs
        const ids = new Map()
        function bind(row, panel, variant) {
          if (row.a == null) return
          const key = panel + ':' + row.k + ':' + variant
          const id = row.a
          if (stylesByRole.has(key)) row.a = stylesByRole.get(key)
          else {
            if (!ids.has(id)) {
              ids.set(id, styles.length)
              styles.push(measured.styles[id])
            }
            row.a = ids.get(id)
            stylesByRole.set(key, row.a)
          }
        }
        for (const [panel, rows] of Object.entries(measured.frames)) {
          for (const row of rows) {
            bind(row, panel, !!row.on)
            if (row.alt) bind(row.alt, panel, !row.on)
          }
        }
        profiles.push({ ...viewport, lang, frames: measured.frames })
      }
    // Render the web :disabled filter offline. Native 2D contexts don't
    // consistently provide CanvasRenderingContext2D.filter.
    const muted = new Map()
    for (const { frames } of profiles) {
      for (const rows of Object.values(frames)) {
        for (const row of rows) {
          if (!/^(undo|hint|earlier|later|rematch|resultsList|peerAction|resign)(\/|$)/.test(row.k))
            continue
          for (const source of [row, row.alt]) {
            if (source?.a == null) continue
            if (!muted.has(source.a)) {
              const original = styles[source.a]
              muted.set(source.a, styles.length)
              styles.push({ ...original, rule: original.rule + '@{filter:grayscale(.66)}' })
            }
            source.disabled = muted.get(source.a)
          }
        }
      }
    }
    const { pages, sprites } = pack(styles, profiles)
    const atlas = await browser.newPage({ deviceScaleFactor: density, viewport: { width, height } })
    const atlases = []
    for (const [i, p] of pages.entries()) {
      await atlas.setViewportSize({ width: p.right, height: p.bottom })
      await atlas.setContent(
        '<!doctype html><style>*,::before,::after{box-sizing:border-box}body{margin:0}' +
          p.css +
          '</style>' +
          motifs +
          p.html,
      )
      const png = await atlas.screenshot({ omitBackground: true })
      const img = await sharp(png).webp({ lossless: true, effort: 4 }).toBuffer()
      fs.writeFileSync(dir + '/' + i + '.webp', img)
      atlases.push(img)
    }
    const layout = {
      density,
      profiles,
      sprites,
      count: atlases.length,
      pages: pages.map((p) => p.group),
    }
    fs.writeFileSync(dir + '/layout.json', JSON.stringify(layout))
    console.log(
      styles.length,
      'CSS decorations,',
      Object.keys(profiles[0].frames).length,
      'layouts x',
      profiles.length,
      'language / viewport combinations',
      dir,
    )
    return { layout, atlases }
  } finally {
    await browser.close()
  }
}

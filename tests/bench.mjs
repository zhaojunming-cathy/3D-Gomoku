// Measure frame delivery in an actual browser. No build-time hooks are required except for --dense.
import { chromium } from 'playwright-core'
import { pathToFileURL } from 'node:url'
import { resolve } from 'node:path'
const args = process.argv.slice(2)
const dense = args.includes('--dense')
const file = resolve(
  args.find((x) => !x.startsWith('--')) || (dense ? 'dist/test.html' : 'dist/弈境.html'),
)
const [width, height, dpr] = (process.env.BENCH_SIZE || '1280x800x2').split('x').map(Number)
const browser = await chromium.launch({
  channel: 'chrome',
  headless: true,
  args: ['--enable-unsafe-swiftshader', '--disable-background-timer-throttling'],
})
try {
  const page = await browser.newPage({ viewport: { width, height }, deviceScaleFactor: dpr })
  page.on('pageerror', (e) => {
    console.error(e)
    process.exitCode = 1
  })
  if (args.includes('--draws'))
    await page.addInitScript(() => {
      window.draws = [0, 0]
      const proto = WebGL2RenderingContext.prototype
      for (const fn of ['drawElements', 'drawArrays', 'drawElementsInstanced', 'drawArraysInstanced']) {
        const draw = proto[fn]
        proto[fn] = function (...a) {
          window.draws[0]++
          if (a[0] === 4)
            window.draws[1] +=
              ((fn.startsWith('drawArrays') ? a[2] : a[1]) * (fn.endsWith('Instanced') ? a.at(-1) : 1)) /
              3
          return draw.apply(this, a)
        }
      }
    })
  const start = Date.now()
  await page.goto(pathToFileURL(file).href + '#intro', { waitUntil: 'domcontentloaded' })
  await page.locator('#loading').waitFor({ state: 'hidden', timeout: 60000 })
  const graphics = await page.evaluate(() => {
    const gl = document.querySelector('#stage canvas').getContext('webgl2')
    const ext = gl.getExtension('WEBGL_debug_renderer_info')
    return ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER)
  })
  console.log(JSON.stringify({ file, width, height, dpr, readyMs: Date.now() - start, graphics }))
  if (process.env.BENCH_QUALITY) {
    await page.locator('#settings').click()
    await page.locator('#options').click()
    await page.locator('#eco').setChecked(process.env.BENCH_QUALITY === '0')
    await page.locator('#cancel').click()
  }
  for (const mode of (process.env.BENCH_MODES || (dense ? '40,100,200' : '1,5,3,2')).split(',')) {
    if (dense)
      await page.evaluate(
        (n) =>
          game.begin(
            'pair',
            Array.from({ length: +n }, (_, k) => (k * 73 + 112) % 225),
          ),
        mode,
      )
    else await page.keyboard.press(mode)
    await page.waitForTimeout(Number(process.env.BENCH_WARM || 3000))
    const data = await page.evaluate(
      (duration) =>
        new Promise((done) => {
          const arr = [],
            sizes = new Set()
          const el = document.querySelector('#stage canvas')
          let start, prev
          function step(t) {
            if (prev != null) arr.push(t - prev)
            else {
              start = t
              if (window.draws) window.draws = [0, 0]
            }
            sizes.add(el.width + 'x' + el.height)
            prev = t
            if (t - start < duration) requestAnimationFrame(step)
            else {
              arr.sort((a, b) => a - b)
              const q = (p) => Math.round(arr[Math.floor((arr.length - 1) * p)] * 10) / 10
              done({
                fps: +((arr.length * 1000) / (t - start)).toFixed(1),
                p50ms: q(0.5),
                p95ms: q(0.95),
                slowPct: Math.round((arr.filter((x) => x > 35).length * 100) / arr.length),
                frames: arr.length,
                buffers: [...sizes],
                draws: window.draws?.map((n) => Math.round(n / arr.length)),
              })
            }
          }
          requestAnimationFrame(step)
        }),
      Number(process.env.BENCH_TIME || 4200),
    )
    console.log(JSON.stringify({ mode, ...data }))
  }
} finally {
  await browser.close()
}

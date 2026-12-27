// Cold browser contexts, same Chrome binary and GPU for all editions.
// npm run bench:startup -- --rounds 5 --baseline /path/to/old-standalone.html
import { chromium } from 'playwright-core'
import { pathToFileURL } from 'node:url'
import { resolve } from 'node:path'
import { statSync } from 'node:fs'
import { once } from 'node:events'
import { spawn } from 'node:child_process'
import assert from 'node:assert/strict'
const arg = (key, fallback) =>
  process.argv.includes(key) ? process.argv[process.argv.indexOf(key) + 1] : fallback
const runs = Number(arg('--rounds', '3'))
const baseline = arg('--baseline')
const offline = resolve('dist/弈境.html')
const port = '47529'
const server = spawn(process.execPath, ['server/main.mjs'], {
  env: { ...process.env, YIJING_PORT: port, DEEPSEEK_API_KEY: '' },
})
let browser
const samples = {}
try {
  await Promise.race([
    once(server.stdout, 'data'),
    once(server, 'exit').then(() => {
      throw Error('Server unavailable')
    }),
  ])
  browser = await chromium.launch({
    channel: 'chrome',
    headless: true,
    args: ['--enable-unsafe-swiftshader'],
  })
  const variants = [
    ['web', 'http://127.0.0.1:' + port + '/'],
    ['single', pathToFileURL(offline).href],
  ]
  if (baseline) variants.push(['previous', pathToFileURL(resolve(baseline)).href])
  for (let round = 0; round < runs; round++) {
    for (const [name, url] of variants) {
      const p = await browser.newPage({ viewport: { width: 1280, height: 800 }, deviceScaleFactor: 2 })
      const errors = []
      p.on('pageerror', (e) => errors.push(e.message))
      await p.addInitScript(() => {
        localStorage.setItem('yijing_options', JSON.stringify({ mute: true }))
        window.longTasks = []
        new PerformanceObserver((list) =>
          window.longTasks.push(...list.getEntries().map((e) => Math.round(e.duration))),
        ).observe({ type: 'longtask', buffered: true })
        // Old builds released input when the loader started its fade-out.
        new MutationObserver((ms, observer) => {
          const l = document.getElementById('loading')
          if (!l || (!l.hidden && l.style.pointerEvents !== 'none')) return
          observer.disconnect()
          performance.mark('accepts-input')
          requestAnimationFrame(() => requestAnimationFrame(() => performance.mark('painted')))
        }).observe(document, { subtree: true, attributes: true, attributeFilter: ['style', 'hidden'] })
      })
      await p.goto(url + (name === 'previous' ? '' : '#play'), {
        waitUntil: 'domcontentloaded',
        timeout: 85000,
      })
      await p.waitForFunction(() => performance.getEntriesByName('painted').length, null, {
        timeout: 65000,
      })
      const data = await p.evaluate(() => {
        const entries = performance.getEntriesByType('resource')
        const res = entries.filter(
          (e) =>
            e.name.startsWith('http') &&
            e.startTime < performance.getEntriesByName('accepts-input')[0].startTime,
        )
        const nav = performance.getEntriesByType('navigation')[0]
        const marks = Object.fromEntries(
          [...performance.getEntriesByType('mark'), ...performance.getEntriesByType('paint')].map(
            (e) => [e.name, Math.round(e.startTime)],
          ),
        )
        return {
          marks,
          longTask: Math.max(0, ...window.longTasks),
          bytes: res.reduce((total, e) => total + e.encodedBodySize, nav.encodedBodySize),
          files: res.map((e) => e.name.split('/').pop().split('-')[0]),
        }
      })
      await p.close()
      assert.deepEqual(errors, [])
      if (name !== 'web') data.bytes = statSync(name === 'single' ? offline : baseline).size
      console.log(name, round + 1, JSON.stringify(data))
      ;(samples[name] ??= []).push({ ...data.marks, longTask: data.longTask, bytes: data.bytes })
    }
    variants.push(variants.shift())
  }
  for (const [name, list] of Object.entries(samples)) {
    console.log(
      'median',
      name,
      JSON.stringify(
        Object.fromEntries(
          Object.keys(list[0]).map((k) => {
            const xs = list
              .map((v) => v[k])
              .filter(Number.isFinite)
              .sort((a, b) => a - b)
            return [k, (xs[Math.floor((xs.length - 1) / 2)] + xs[Math.floor(xs.length / 2)]) / 2]
          }),
        ),
      ),
    )
  }
} finally {
  await browser?.close()
  server.kill()
}

import { chromium } from 'playwright-core'
import { pathToFileURL } from 'node:url'
const browser = await chromium.launch({
  channel: 'chrome',
  headless: true,
  args: ['--enable-unsafe-swiftshader'],
})
try {
  const page = await browser.newPage({ viewport: { width: 1100, height: 740 } })
  await page.goto(pathToFileURL(process.cwd() + '/dist/test.html').href + '#intro')
  await page.waitForFunction(() => window.game != null)
  console.log(
    await page.evaluate(() => {
      freeze(true)
      const gl = renderer.getContext()
      const info = gl.getExtension('WEBGL_debug_renderer_info')
      const stats = scene.children.map((o, i) => {
        let tr = 0,
          calls = 0,
          sh = 0
        o.traverseVisible((m) => {
          if (m.isMesh) {
            const n =
              ((m.geometry.index?.count ?? m.geometry.attributes.position.count) * (m.count ?? 1)) / 3
            tr += n
            calls++
            if (m.castShadow) sh += n
          }
        })
        return [i, o.name || o.type, +o.position.x.toFixed(1), Math.floor(tr), calls, Math.floor(sh)]
      })
      return [
        gl.getParameter(info.UNMASKED_RENDERER_WEBGL),
        renderer.info.render,
        stats.sort((a, b) => b[3] - a[3]).slice(0, 25),
      ]
    }),
  )
} finally {
  await browser.close()
}

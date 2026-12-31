import assert from 'node:assert/strict'
import { mkdtemp, readFile, readdir, rm } from 'node:fs/promises'
import { createServer } from 'node:http'
import { once } from 'node:events'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { chromium } from 'playwright-core'
import sharp from 'sharp'

const mount = '/3D-Gomoku/'
const types = {
  html: 'text/html',
  js: 'text/javascript',
  png: 'image/png',
  mp3: 'audio/mpeg',
  webmanifest: 'application/manifest+json',
  webp: 'image/webp',
}
const server = createServer(async (req, res) => {
  const { pathname } = new URL(req.url, 'http://localhost')
  const path = pathname.slice(mount.length) || 'index.html'
  if (pathname.startsWith(mount) && /^(?:index\.html|sw\.js|(?:res|pwa)\/[\w.-]+)$/.test(path)) {
    const data = await readFile('dist/web/' + path).catch(() => null)
    if (data) {
      res.writeHead(200, { 'Content-Type': types[path.split('.').at(-1)] || 'application/octet-stream' })
      return res.end(data)
    }
  }
  res.writeHead(404).end()
})
server.listen(0, '127.0.0.1')
await once(server, 'listening')
const origin = 'http://localhost:' + server.address().port
const url = origin + mount
const profile = await mkdtemp(join(tmpdir(), 'yijing-pwa-'))
let context
try {
  context = await chromium.launchPersistentContext(profile, {
    channel: 'chrome',
    args: ['--enable-unsafe-swiftshader'],
    locale: 'zh-CN',
    viewport: { width: 390, height: 844 },
    isMobile: true,
    hasTouch: true,
  })
  const page = context.pages()[0]
  const errors = []
  page.on('pageerror', (error) => errors.push(error.message))
  await page.addInitScript(() => {
    localStorage.setItem('yijing_options', JSON.stringify({ movie: false, mute: true, eco: true }))
  })
  await page.goto(url + 'index.html?campaign=1')
  const cdp = await context.newCDPSession(page)
  const manifest = await cdp.send('Page.getAppManifest')
  assert.equal(manifest.url, url + 'pwa/manifest.webmanifest')
  assert.deepEqual(manifest.errors, [])
  const app = JSON.parse(manifest.data)
  assert.equal(new URL(app.start_url, manifest.url).href, url)
  assert.equal(new URL(app.scope, manifest.url).href, url)
  assert.equal(app.display, 'standalone')
  for (const icon of app.icons) {
    const response = await fetch(new URL(icon.src, manifest.url))
    assert.equal(response.headers.get('content-type'), 'image/png')
    const { width, height } = await sharp(Buffer.from(await response.arrayBuffer())).metadata()
    assert.equal(width + 'x' + height, icon.sizes)
  }
  assert(app.icons.some((icon) => icon.purpose === 'maskable'))
  const apple = await page.locator('link[rel="apple-touch-icon"]').getAttribute('href')
  const { width, height } = await sharp(
    Buffer.from(await (await fetch(new URL(apple, url))).arrayBuffer()),
  ).metadata()
  assert.equal(width + 'x' + height, '180x180')

  await page.waitForFunction(
    async () => (await navigator.serviceWorker.getRegistration())?.active?.state === 'activated',
  )
  assert.equal(await page.evaluate(async () => (await navigator.serviceWorker.ready).scope), url)
  await page.goto(url)
  assert.equal(await page.evaluate(() => navigator.serviceWorker.controller?.scriptURL), url + 'sw.js')
  await page.locator('#loading').waitFor({ state: 'hidden', timeout: 60000 })
  const { installabilityErrors } = await cdp.send('Page.getInstallabilityErrors')
  assert.deepEqual(installabilityErrors, [])

  const tracks = (await readdir('dist/web/res')).filter((name) => name.endsWith('.mp3'))
  const cacheKeys = () =>
    page.evaluate(async () => {
      const [key] = await caches.keys()
      return (await (await caches.open(key)).keys()).map((request) => request.url)
    })
  assert(!(await cacheKeys()).some((key) => key.endsWith('.mp3')))
  const warmed = 'res/' + tracks[0]
  await page.evaluate((path) => fetch(path).then((response) => response.arrayBuffer()), warmed)
  assert((await cacheKeys()).includes(url + warmed))

  await context.setOffline(true)
  const offline = await page.goto(url + '?campaign=2')
  assert(offline.fromServiceWorker())
  await page.locator('#loading').waitFor({ state: 'hidden', timeout: 60000 })
  await page.locator('#pair').click()
  await page.locator('#moves').waitFor({ state: 'visible' })
  await page.locator('#stage canvas').tap({ position: { x: 195, y: 422 } })
  await page.waitForFunction(() => document.getElementById('moves').textContent.includes('1 手'))
  assert(await page.evaluate((path) => fetch(path).then((response) => response.ok), warmed))
  assert.deepEqual(errors, [])
  console.log('PWA installability, subpath scope, icon sizes, offline moves and on-demand audio cache')
} finally {
  await context?.close()
  server.close()
  await rm(profile, { recursive: true, force: true })
}

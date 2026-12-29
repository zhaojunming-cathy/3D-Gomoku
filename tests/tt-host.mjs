import { chromium, webkit } from 'playwright-core'
import { createServer } from 'node:http'
import fs from 'node:fs'
import { resolve } from 'node:path'

// Exercise the actual packaged JavaScript with an independently implemented
// host. File reads and workers go through the same on-disk package paths as tt.
export async function host(run, options = {}) {
  const root = resolve(process.env.TT_TEST_BUILD === '1' ? 'test-output/tt/debug' : 'dist/tt-game')
  const server = createServer((req, res) => {
    const pathname = new URL(req.url, 'http://localhost').pathname
    if (pathname === '/') {
      res.setHeader('Content-Type', 'text/html;charset=utf-8')
      return res.end(
        '<!doctype html><meta name="viewport" content="width=device-width,initial-scale=1"><style>*{margin:0}canvas{width:100vw;height:100vh;display:block}</style><link rel="icon" href="data:,">',
      )
    }
    if (!/^\/[\w/-]+\.(js|bin|mp3)$/.test(pathname) || !fs.existsSync(root + pathname)) {
      res.writeHead(404)
      return res.end()
    }
    res.setHeader(
      'Content-Type',
      pathname.endsWith('.js') ? 'application/javascript' : 'application/octet-stream',
    )
    fs.createReadStream(root + pathname).pipe(res)
  })
  await new Promise((r) => server.listen(0, '127.0.0.1', r))
  const browser = process.env.TT_WEBKIT
    ? await webkit.launch()
    : await chromium.launch({
        channel: 'chrome',
        args: ['--enable-unsafe-swiftshader', '--autoplay-policy=no-user-gesture-required'],
      })
  try {
    const page = await browser.newPage({
      viewport: { width: 393, height: 852 },
      isMobile: true,
      deviceScaleFactor: 2,
      hasTouch: true,
      locale: 'zh-CN',
    })
    const errors = []
    const logs = []
    page.on('pageerror', (e) => {
      errors.push(e.message)
      console.error(e.stack)
    })
    page.on('console', (m) => {
      logs.push(m.text())
      if (m.type() === 'error') {
        errors.push(m.text())
        console.error(m.text())
      } else if (process.env.VERBOSE) console.log(m.text().slice(0, 400))
    })
    page.setDefaultTimeout(150000)
    async function start(settings = options) {
      await page.goto('http://127.0.0.1:' + server.address().port)
      await page.evaluate((settings) => {
        if (!settings.rtc) {
          window.RTCPeerConnection = undefined
          window.DecompressionStream = undefined
          window.CompressionStream = undefined
        }
        window.GameGlobal = window
        window.module = {}
        window.require = () => module.exports
        let audio
        const events = (window.events = {})
        const files = {
          readFileSync(path) {
            const xhr = new XMLHttpRequest()
            xhr.open('GET', path, false)
            xhr.overrideMimeType('text/plain;charset=x-user-defined')
            xhr.send()
            if (xhr.status !== 200) throw Error(path)
            const text = xhr.responseText
            const data = new Uint8Array(text.length)
            for (let i = 0; i < text.length; i++) data[i] = text.charCodeAt(i)
            if (settings.corrupt === path && settings.corruptions > 0) {
              settings.corruptions--
              data[6] ^= 1
            }
            return data.buffer
          },
          readFile({ filePath, success, fail }) {
            fetch(filePath)
              .then((r) => r.arrayBuffer())
              .then((data) => success({ data }))
              .catch(fail)
          },
        }
        let screen
        window.tt = {
          getSystemInfoSync: () => ({
            windowWidth: innerWidth,
            windowHeight: innerHeight,
            pixelRatio: devicePixelRatio,
            language: 'zh_CN',
            safeArea:
              innerWidth > innerHeight
                ? { left: 44, top: 0, bottom: innerHeight - 21, right: innerWidth - 44 }
                : { left: 0, top: 59, bottom: innerHeight - 34, right: innerWidth },
          }),
          getMenuButtonBoundingClientRect: () =>
            innerWidth > innerHeight
              ? { top: 6, bottom: 38, left: innerWidth - 110, right: innerWidth - 32 }
              : { top: 69, bottom: 101, left: innerWidth - 86, right: innerWidth - 8 },
          createCanvas() {
            const c = document.createElement('canvas')
            if (!screen) {
              screen = c
              document.body.append(c)
              c.requestFullscreen = undefined
            }
            return c
          },
          createImage() {
            const img = new Image()
            const set = Object.getOwnPropertyDescriptor(HTMLImageElement.prototype, 'src').set
            Object.defineProperty(img, 'src', {
              set(v) {
                set.call(
                  this,
                  typeof v === 'string' ? v : URL.createObjectURL(new Blob([v], { type: 'image/webp' })),
                )
              },
            })
            return img
          },
          getFileSystemManager: () => files,
          getPerformance: () => ({ now: () => performance.now() * 1000 }),
          getAudioContext: () => (audio ??= new AudioContext()),
          getLaunchOptionsSync: () => ({ query: settings.query }),
          loadSubpackage: ({ name, success, fail }) =>
            setTimeout(() => {
              if (name === 'court' && settings.failLoads > 0) {
                settings.failLoads--
                fail({ errMsg: 'deliberate package failure' })
              } else success()
            }, 5),
          request({ url, method, header, data, success, fail }) {
            if (!settings.online) throw Error('Unexpected network call')
            const ac = new AbortController()
            fetch(url, { method, headers: header, body: data, signal: ac.signal })
              .then(async (r) => success({ statusCode: r.status, data: await r.text() }))
              .catch((e) => fail({ errMsg: e.message }))
            return ac
          },
          showKeyboard: (o) => (window.keyboard = o),
          hideKeyboard: () => {
            window.keyboard = null
            events.KeyboardComplete({})
          },
          setClipboardData: ({ data, success }) => {
            window.copied = data
            success?.()
          },
          shareAppMessage: ({ query, success }) => {
            window.shared = query
            success()
          },
          getStorageSync: (k) => localStorage.getItem(k),
          setStorageSync: (k, v) => localStorage.setItem(k, v),
          removeStorageSync: (k) => localStorage.removeItem(k),
          createWorker(path) {
            if (settings.noWorker) throw Error('Cannot allocate Worker')
            const raw = new Worker(
              URL.createObjectURL(
                new Blob(
                  [
                    'const worker={onMessage:fn=>self.onmessage=e=>fn(e.data),postMessage:data=>self.postMessage(data)};importScripts(' +
                      JSON.stringify(new URL(path, location.href).href) +
                      ')',
                  ],
                  { type: 'text/javascript' },
                ),
              ),
            )
            return {
              onMessage: (fn) => (raw.onmessage = (e) => fn(e.data)),
              onError: (fn) => (raw.onerror = fn),
              postMessage: (v) => raw.postMessage(v),
              terminate: () => raw.terminate(),
            }
          },
          getRandomValues: settings.noRandom
            ? undefined
            : ({ length, success, complete }) => {
                const randomValues = crypto.getRandomValues(new Uint8Array(length)).buffer
                setTimeout(() => {
                  success({ randomValues })
                  complete()
                }, 0)
              },
          showModal: ({ content }) => console.error(content),
        }
        for (const key of [
          'TouchStart',
          'TouchMove',
          'TouchEnd',
          'TouchCancel',
          'Hide',
          'Show',
          'WindowResize',
          'KeyboardInput',
          'KeyboardConfirm',
          'KeyboardComplete',
        ])
          tt['on' + key] = (fn) => (events[key] = fn)
        for (const type of ['Start', 'Move', 'End', 'Cancel'])
          window.addEventListener('touch' + type.toLowerCase(), (e) => events['Touch' + type](e))
        window.addEventListener('resize', () => events.WindowResize?.())
      }, settings)
      // Isolate the bundles from browser globals that are missing in a
      // native game VM. The independently implemented tt adapter keeps its
      // browser bindings for the underlying GPU, file, worker and audio calls.
      await page.evaluate(async (settings) => {
        const shadow = [
          'window',
          'document',
          'HTMLCanvasElement',
          'HTMLImageElement',
          'HTMLVideoElement',
          'Element',
          'Node',
          'OffscreenCanvas',
          'HTMLDocument',
          'requestIdleCallback',
          'self',
          'navigator',
          'localStorage',
          'sessionStorage',
          'XMLHttpRequest',
          'location',
          'DOMParser',
          'addEventListener',
          'removeEventListener',
          'Event',
          'Image',
          'ImageBitmap',
          'Path2D',
          'TextDecoder',
          'TextEncoder',
          'URL',
          'Worker',
          'AbortController',
          'AudioContext',
          'WebGL2RenderingContext',
          'atob',
          'btoa',
          'Blob',
          'Response',
          'CompressionStream',
          'DecompressionStream',
          'RTCPeerConnection',
          'fetch',
          'crypto',
        ]
        if (settings.rtc) shadow.splice(shadow.indexOf('atob'), 7)
        const globals = {
          ...(settings.rtc
            ? { Blob, Response, CompressionStream, DecompressionStream, RTCPeerConnection, atob, btoa }
            : {}),
          crypto: settings.noCrypto ? undefined : crypto,
          tt,
          setTimeout,
          clearTimeout,
          requestAnimationFrame,
          GameGlobal: window,
        }
        for (const file of ['engine.js', 'game.js']) {
          const code = await (await fetch(file)).text()
          new Function('globalThis', ...shadow, code)(globals)
        }
      }, settings)
      if (settings.wait === false) return
      await page.waitForFunction(() => window.yj?.hall?.game && yj.doc.getElementById('loading').hidden)
      await page.evaluate(
        () => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(() => r()))),
      )
    }
    await start()
    await run({ page, errors, logs, start, browser })
  } finally {
    await browser.close()
    server.close()
  }
}

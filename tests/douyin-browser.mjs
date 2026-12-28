// Run the shipped package with real WebGL2 and native-style touch events.
// The only network route is intercepted and fulfilled from dist/douyin.
import assert from 'node:assert/strict'
import fs from 'node:fs'
import { chromium } from 'playwright-core'

const base = 'dist/douyin/'
const root = 'test-output/douyin/'
fs.mkdirSync(root, { recursive: true })
const assets = fs.readdirSync(base, { recursive: true }).filter((k) => fs.statSync(base + k).isFile())
const errors = []
const browser = await chromium.launch({
  channel: 'chrome',
  headless: true,
  args: ['--enable-unsafe-swiftshader'],
})
try {
  const page = await browser.newPage({
    viewport: { width: 393, height: 852 },
    hasTouch: true,
    locale: 'en-US',
  })
  page.on('pageerror', (err) => errors.push(err.message))
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text())
  })
  await page.route('**/*', (route) => {
    const { pathname } = new URL(route.request().url())
    if (pathname === '/')
      return route.fulfill({
        contentType: 'text/html',
        body: '<!doctype html><meta charset=utf-8><body style="margin:0">',
        status: 200,
      })
    const file = pathname.slice(1)
    return assets.includes(file) ? route.fulfill({ path: base + file }) : route.abort()
  })
  await page.goto('http://yijing.test/')
  await page.evaluate(async (assets) => {
    const events = {},
      store = new Map(),
      packs = new Set(),
      memory = new Map(),
      audio = []
    const manifest = await (await fetch('game.json')).json()
    const calls = []
    let time = 1000,
      screen
    const tt = {
      createCanvas() {
        const canvas = document.createElement('canvas')
        if (!screen) {
          screen = canvas
          canvas.style.cssText = 'width:393px;height:852px;display:block'
          document.body.append(canvas)
        }
        return canvas
      },
      createImage() {
        return new Image()
      },
      getSystemInfoSync() {
        return { windowWidth: 393, windowHeight: 852, pixelRatio: 2, safeArea: { top: 59, bottom: 818 } }
      },
      getMenuButtonBoundingClientRect() {
        return { bottom: 101 }
      },
      setStorageSync: (k, v) => store.set(k, v),
      getStorageSync: (k) => store.get(k),
      removeStorageSync: (k) => store.delete(k),
      async loadSubpackage({ name, success, fail }) {
        const pack = manifest.subPackages.find((p) => p.name === name)
        if (!pack || !assets.includes(pack.root + 'game.js')) return fail({ errMsg: name })
        if (name === 'models')
          await Promise.all(
            assets
              .filter((k) => k.startsWith(pack.root) && k.endsWith('.bin'))
              .map(async (k) => memory.set(k, await (await fetch(k)).arrayBuffer())),
          )
        packs.add(name)
        success()
      },
      getFileSystemManager: () => ({
        readFileSync(name) {
          if (!memory.has(name)) throw Error('Unloaded file ' + name)
          return memory.get(name)
        },
      }),
      createInnerAudioContext() {
        return {
          onError() {},
          onEnded() {},
          destroy() {},
          pause() {},
          play() {
            if (!assets.includes(this.src) || (this.src.startsWith('music/') && !packs.has('music')))
              throw Error('Missing ' + this.src)
            audio.push(this.src)
          },
        }
      },
      showToast({ title }) {
        console.info(title)
      },
    }
    for (const name of ['TouchStart', 'TouchMove', 'TouchEnd', 'TouchCancel', 'Hide', 'Show'])
      tt['on' + name] = (cb) => {
        events[name] = cb
      }
    const context = {}
    const clock = class extends Date {
      static now() {
        return time
      }
    }
    const bundle = await (await fetch('game.js')).text()
    const absent = [
      'document',
      'window',
      'self',
      'navigator',
      'Path2D',
      'matchMedia',
      'Worker',
      'AbortController',
      'TextDecoder',
      'Image',
      'ImageBitmap',
      'OffscreenCanvas',
      'HTMLImageElement',
      'HTMLCanvasElement',
      'fetch',
      'location',
    ]
    const load = new Function('tt', 'globalThis', 'requestAnimationFrame', 'Date', ...absent, bundle)
    load(tt, context, (fn) => calls.push(fn), clock)
    const state = () => context.__yijing()
    const step = (n = 1) => {
      for (let i = 0; i < n; i++) {
        time += 100
        for (const run of calls.splice(0)) run(time)
      }
      return state()
    }
    const points = (arr) => arr.map(([clientX, clientY]) => ({ clientX, clientY }))
    const touch = (name, arr, changed = arr) =>
      events['Touch' + name]({ touches: points(arr), changedTouches: points(changed) })
    const tap = (x, y) => {
      touch('Start', [[x, y]])
      touch('End', [], [[x, y]])
      return step()
    }
    Object.assign(window, {
      state,
      step,
      tap,
      touch,
      events,
      audio,
      packs,
      screenGL: () => screen.getContext('webgl2'),
    })
  }, assets)
  const snap = async (name) => {
    await page.screenshot({ path: root + name + '.png' })
    const err = await page.evaluate(() => screenGL().getError())
    assert.equal(err, 0, name + ' WebGL error')
    assert.deepEqual(errors, [])
  }
  const info = () => page.evaluate(() => state())
  const step = (n) => page.evaluate((n) => step(n), n)
  const tap = (x, y) => page.evaluate(([x, y]) => tap(x, y), [x, y])
  const until = async (cond) => {
    await page.waitForFunction(cond, null, { timeout: 90000 })
    const s = await info()
    assert.notEqual(s.mode, 'failed', errors.join('\n'))
    return s
  }
  assert.equal((await info()).lang, 'zh')
  assert.equal(await page.evaluate(() => packs.size), 0)
  await tap(55, 128)
  await page.waitForFunction(() => audio.includes('music/lobby.mp3'))
  await tap(286, 716)
  let s = await until(() => ['game', 'failed'].includes(step().mode))
  assert.ok(s.hero && s.fox && s.webgl)
  await snap('pair')
  await tap(354, 128)
  assert.equal((await tap(196, 432)).quality, 2)
  assert.equal((await info()).ratio, 2)
  assert.equal((await tap(196, 432)).quality, 1)
  await tap(196, 620)
  const around = await page.evaluate(() => {
    touch('Start', [[180, 420]])
    touch('Move', [[263, 450]])
    touch('End', [], [[263, 450]])
    return step()
  })
  assert.notEqual(around.yaw, s.yaw)
  assert.notEqual(around.pitch, s.pitch)
  s = await page.evaluate(() => {
    touch('Start', [[143, 425]])
    touch('Start', [
      [143, 425],
      [243, 425],
    ])
    touch('Move', [
      [123, 425],
      [273, 425],
    ])
    touch('Move', [
      [98, 445],
      [298, 445],
    ])
    touch('End', [[98, 445]], [[298, 445]])
    touch('End', [], [[98, 445]])
    return step()
  })
  assert.ok(Math.abs(s.distance - around.distance / 2) < 1e-6)
  assert.equal(s.ply, 0)
  await snap('pinch')
  await tap(196, 783)
  await step(9)
  await tap(196, 425)
  s = await step(7)
  assert.equal(s.ply, 1)
  assert.equal(s.save, 1)
  await page.evaluate(() => events.Hide())
  const before = await info()
  await step(4)
  assert.deepEqual(await info(), before)
  await page.evaluate(() => events.Show())
  await step(1)
  await tap(40, 128)
  await tap(196, 595)
  s = await step(2)
  assert.equal(s.ply, 1)
  await tap(350, 783)
  assert.equal((await info()).ply, 0)
  await tap(40, 128)
  await tap(196, 595)
  s = await step(2)
  assert.ok(s.aim)
  await page.evaluate(([x, y]) => touch('Start', [[x, y]]), s.aim)
  await until(() => step().lens >= 0)
  await snap('lens')
  await page.evaluate(([x, y]) => touch('End', [], [[x, y]]), s.aim)
  s = await step(23)
  assert.equal(s.ply, 2)
  assert.ok(s.aim)
  await tap(...s.aim)
  s = await step(30)
  assert.equal(s.winner, 1)
  assert.ok(s.dragon && s.movie)
  await tap(196, 783)
  s = await step(2)
  assert.ok(s.frozen)
  await snap('dragon')
  assert.equal((await step(5)).time, s.time)
  await tap(316, 783)
  s = await step(4)
  assert.ok(!s.movie && !s.frozen && s.stars === 3)
  await tap(54, 783)
  await tap(196, 776)
  s = await step(32)
  assert.ok(s.phoenix && s.movie && s.winner === 2)
  await snap('phoenix')
  await tap(316, 783)
  await tap(64, 783)
  await tap(315, 716)
  await step(2)
  for (let i = 1; i <= 4; i++) {
    await tap(120, 783)
    await tap(196, 467 + (i - 2) * 56 * 0.94)
    await page.waitForFunction((i) => step().scene === i, i, { timeout: 30000 })
    await snap('landscape' + i)
  }
  await tap(40, 783)
  await tap(86, 436)
  s = await step(10)
  assert.equal(s.view, 'hero')
  await snap('tinglan')
  await tap(40, 128)
  await tap(318, 776)
  s = await step(2)
  const exhibits = new Set()
  for (let i = 0; i < 20; i++) {
    exhibits.add(s.exhibit)
    if (i === 3) {
      await tap(312, 731)
      s = await step(2)
      assert.ok(s.posed)
      await snap('travel')
    }
    s = await tap(284, 781)
  }
  assert.equal(exhibits.size, 20)
  const played = await page.evaluate(() => [...new Set(audio)])
  for (const key of ['lobby', 'spring', 'bamboo', 'maple', 'snow', 'stars'])
    assert.ok(played.includes('music/' + key + '.mp3'), key)
  for (const key of ['win', 'undo', 'land10']) assert.ok(played.includes('cues/' + key + '.mp3'), key)
  assert.deepEqual(errors, [])
  console.log(
    'Native bundle passed registered touches, pinch, perspective picking, lens, restore, win, both cinematics, four alternate landscapes and all 20 exhibits.',
  )
} finally {
  await browser.close()
}

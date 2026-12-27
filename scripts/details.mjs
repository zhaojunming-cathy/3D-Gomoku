// Capture the game's live models at close range, including its lighting and idle
// poses. Only the typography and margins come from the contact sheet.
import { chromium } from 'playwright-core'
import { pathToFileURL } from 'node:url'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import { resolve } from 'node:path'

const browser = await chromium.launch({
  channel: 'chrome',
  headless: true,
  args: ['--enable-unsafe-swiftshader'],
})
async function capture(file) {
  const p = await browser.newPage({ viewport: { width: 1320, height: 880 } })
  const errors = []
  p.on('pageerror', (e) => errors.push(e.message))
  p.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text())
  })
  await p.addInitScript(() => {
    localStorage.setItem('yijing_options', JSON.stringify({ quality: 2, mute: true, music: false }))
    let x = 56743
    Math.random = () => (x = (Math.imul(x, 1664525) + 1013904223) >>> 0) / 4294967296
  })
  await p.goto(pathToFileURL(resolve(file)).href + '#intro')
  await p.locator('#loading').waitFor({ state: 'hidden', timeout: 60000 })
  const pics = await p.evaluate(() => {
    freeze(true)
    game.cinema = true
    game.t = 0
    game.begin('intro')
    rig.preset('home', undefined, 0)
    advance(0.82)
    const pic = () => renderer.domElement.toDataURL('image/jpeg', 0.982)
    function frame(yaw, pitch, distance, center) {
      rig.go(yaw, pitch, distance, center, 0)
      advance(0)
      return pic()
    }
    const player = frame(2.67, 5.5, 6.89, game.focus.set(-3.43, 3.26, 10.64))
    const fox = frame(-0.27, 4, 9.66, game.focus.set(3.86, 2.72, -10.15))
    game.hover = 130
    advance(0.24)
    const aim = frame(-0.23, 55, 5.08, game.focus.set(1.71, 0.27, 0.34))
    rig.preset('home', undefined, 0)
    game.tap(game.hint)
    advance(3.5)
    game.tap(game.hint)
    advance(1.56)
    if (game.winner !== 1) throw Error('Missing dragon')
    advance(2.298 - game.endT)
    const strike = pic()
    advance(4.013 - game.endT)
    game.toggleFreeze()
    const dragon = frame(
      -0.936,
      7,
      7.03,
      game.fx.dragon.head.getWorldPosition(game.focus).add(game.focus.set(0, 0.333, 0)),
    )
    game.begin('rival')
    advance(1)
    game.tap(110)
    advance(3.53)
    if (game.winner !== 2) throw Error('Missing phoenix')
    advance(3.815 - game.endT)
    game.toggleFreeze()
    const phoenix = frame(
      0.558,
      3.6,
      3.76,
      game.fx.phoenix.head.getWorldPosition(game.focus).add(game.focus.set(0, 0.133, 0)),
    )
    return [player, dragon, fox, phoenix, aim, strike]
  })
  assert.deepEqual(errors, [])
  await p.close()
  return pics
}
try {
  const pics = await capture('dist/test.html')
  const titles = ['听岚执子', '玄澜回首', '阿绯观棋', '曦羽展翅', '青玉落点与金色指引', '五子唤龙']
  const frames = pics.map((src, i) => {
    assert(src.length > 50000, titles[i])
    return (
      '<figure><img src="' +
      src +
      '"><figcaption><small>0' +
      (i + 1) +
      '</small>' +
      titles[i] +
      '</figcaption></figure>'
    )
  })
  const sheet = await browser.newPage({ viewport: { width: 1380, height: 1200 }, deviceScaleFactor: 2 })
  await sheet.setContent(
    `<!doctype html><html lang="zh-CN"><meta charset="utf-8"><style>
    *{box-sizing:border-box;margin:0}
    body{padding:24px;color:#21483f;background:#f7ead0;font:23px/1.2 STSong,'Songti SC',serif}
    main{border:3px double #ae8752;padding:24px 26px 16px}
    header{display:flex;align-items:center;gap:18px;padding:2px 4px 22px}
    header p{margin-left:auto;letter-spacing:4px;font-size:20px;color:#835630}
    header b{background:#a33c25;color:#ffedce;outline:1px solid #9e3724;outline-offset:3px;
      letter-spacing:4px;writing-mode:vertical-rl;padding:6px 6px 2px;border-radius:4px;font-size:22px}
    h1{font-size:49px;letter-spacing:7px}
    section{display:grid;grid-template-columns:1fr 1fr;gap:11px 16px}
    img{display:block;width:100%;border-radius:6px}
    figcaption{display:flex;align-items:center;gap:12px;margin:12px 0 10px;font-weight:bold;letter-spacing:4px}
    small{font:italic 21px Georgia;color:#aa6435;letter-spacing:1px}
    figcaption:after{content:'';flex:1;height:1px;background:#bf98666b}
    footer{text-align:center;letter-spacing:4px;margin:18px 0 7px;font-size:19px;color:#84613e}
  </style><main>
  <header><b>弈境</b><h1>云庭特写</h1><p>灵棋 · 实机画面</p></header>
  <section>${frames.join('')}</section>
  <footer>按 G 看造型册，选择「特写」环视角色　·　胜局中按空格定格，滚轮拉近</footer>
  </main></html>`,
    { waitUntil: 'load' },
  )
  await sheet.evaluate(() => document.fonts.ready)
  const file = 'dist/弈境-细节特写.jpg'
  await sheet.screenshot({ path: file, quality: 95, fullPage: true })
  fs.mkdirSync('test-output', { recursive: true })
  await sheet.screenshot({ path: 'test-output/details.jpg', quality: 90, fullPage: true, scale: 'css' })
  console.log(file, fs.statSync(file).size)
  // Optionally load a saved earlier test build. Both sides use the very same
  // camera transforms, CSS viewport, quality selector and animation instants.
  if (process.argv[2]) {
    const previous = await capture(process.argv[2])
    await sheet.evaluate(
      ({ old, current }) => {
        document.querySelector('header h1').textContent = '造型与落点'
        document.querySelector('header p').textContent = '同一镜位 · 实机对比'
        const area = document.querySelector('section')
        area.replaceChildren()
        for (const col of ['修改前', '本次精修']) {
          const h = document.createElement('h2')
          h.style.cssText =
            'font-size:24px;text-align:center;padding:11px;letter-spacing:6px;border-radius:5px;background:' +
            (area.children.length ? '#21483f;color:#ffdda1' : '#ebd8b9;color:#73512c')
          h.textContent = col
          area.append(h)
        }
        const rows = [
          [0, '听岚', '面部与发簪'],
          [1, '玄澜', '角、须与覆鳞'],
          [4, '落点', '青玉与金色花印'],
        ]
        for (const [i, name, note] of rows) {
          for (const [src, caption] of [
            [old[i], name],
            [current[i], note],
          ]) {
            const figure = document.createElement('figure')
            const img = document.createElement('img')
            img.src = src
            const label = document.createElement('figcaption')
            label.textContent = caption
            figure.append(img, label)
            area.append(figure)
          }
        }
        document.querySelector('footer').textContent =
          '角色可在造型册中近看　·　青玉花印预览落点，金色花印指引试演'
        return Promise.all([...document.images].map((img) => img.decode()))
      },
      { old: previous, current: pics },
    )
    await sheet.screenshot({ path: 'dist/弈境-精修对比.jpg', quality: 95, fullPage: true })
    await sheet.screenshot({
      path: 'test-output/compare.jpg',
      quality: 90,
      fullPage: true,
      scale: 'css',
    })
  }
} finally {
  await browser.close()
}

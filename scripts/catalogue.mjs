import { chromium } from 'playwright-core'
import fs from 'node:fs'
import { pathToFileURL } from 'node:url'
import assert from 'node:assert/strict'

// The printed guide uses the same live camera, materials and geometry as the in-game book.
const browser = await chromium.launch({
  channel: 'chrome',
  headless: true,
  args: ['--enable-unsafe-swiftshader'],
})
const errors = []
try {
  const p = await browser.newPage({ viewport: { width: 720, height: 540 } })
  p.on('pageerror', (e) => errors.push(e.message))
  p.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text())
  })
  await p.goto(pathToFileURL(process.cwd() + '/dist/test.html').href + '#gallery')
  await p.waitForFunction(() => !!window.game && !document.querySelector('#collection').hidden, null, {
    timeout: 45000,
  })
  await p.addStyleTag({
    content:
      '#studioPad{inset:0 !important} #collection{box-shadow:none} #collection :not(#studioPad){display:none !important}',
  })
  await p.evaluate(() => {
    freeze(true)
    game.audio.muted = true
    game.reduced = true
  })
  const rows = []
  const groups = [
    { first: 0, count: 4, width: 650, height: 509 },
    { first: 4, count: 2, width: 1310, height: 604 },
    { first: 6, count: 4, width: 650, height: 441 },
    { first: 10, count: 5, width: 517, height: 439 },
    { first: 15, count: 5, width: 517, height: 439 },
  ]
  for (const { first, count, width, height } of groups) {
    await p.setViewportSize({ width, height })
    await p.waitForFunction(
      ([w, h]) => renderer.domElement.width === w && renderer.domElement.height === h,
      [width, height],
    )
    const photos = []
    for (let i = first; i < first + count; i++) {
      const { name, image } = await p.evaluate((i) => {
        document.querySelectorAll('#catalogue .items button')[i].click()
        advance(0)
        return {
          name: document.querySelector('#itemName').textContent,
          image: renderer.domElement.toDataURL('image/jpeg', 0.984),
        }
      }, i)
      assert(image.length > 8500, name)
      photos.push(
        `<figure><img src="${image}"><figcaption><b>${String(i + 1).padStart(2, '0')}</b>${name}</figcaption></figure>`,
      )
    }
    rows.push(`<section>${photos.join('')}</section>`)
  }
  assert.deepEqual(errors, [])
  await p.close()
  const sheet = await browser.newPage({ viewport: { width: 1364, height: 1250 }, deviceScaleFactor: 2 })
  await sheet.setContent(
    `<!doctype html><html lang="zh-CN"><meta charset="utf-8"><style>
    *{box-sizing:border-box;margin:0}
    body{background:#f6e8cf;color:#204038;padding:21px;font:22px/1.4 STSong,'Songti SC',serif}
    main{border:3px double #ad834e;padding:25px 29px}
    header,footer{display:flex;align-items:center;gap:22px}
    header{border-bottom:1px solid #bb9466;margin-bottom:20px;padding-bottom:17px}
    .stamp{background:#9f4028;border-radius:5px;outline:1px solid #a44932;outline-offset:3px;color:#ffedcb;letter-spacing:3px;font:bold 21px/1.2 STSong;writing-mode:vertical-rl;padding:6px 5px 3px 5px;margin-left:4px}
    h1{font-size:53px;letter-spacing:10px;font-weight:bold}
    header p{margin-left:auto;text-align:right;color:#796046;line-height:1.75;letter-spacing:4px;font-size:19px}
    section{display:flex;gap:12px;margin:0 0 15px}
    figure{flex:1;text-align:center;min-width:0}
    img{width:100%;display:block;box-shadow:0 0 0 1px #a06b2e46;border-radius:7px}
    figcaption{font:bold 22px/1.7 STSong,'Songti SC',serif;letter-spacing:2px;color:#294d45}
    figcaption b{font:15px Georgia,serif;color:#a35832;vertical-align:2px;margin-right:12px;letter-spacing:1px}
    footer{border-top:1px solid #bb9466;margin-top:2px;padding-top:16px;font-size:18px;letter-spacing:2px;justify-content:space-between;color:#79573b}
    footer strong{color:#1e433a}
  </style><main>
    <header><span class="stamp">弈境</span><h1>云庭造型册</h1><p>灵棋 · 五子棋<br>游戏实机模型</p></header>
    ${rows.join('')}
    <footer><strong>在棋局中按 G，翻阅造型册</strong><span>拖动旋转 · 滚轮缩放 · 左右键翻页</span></footer>
  </main></html>`,
    { waitUntil: 'load' },
  )
  await sheet.evaluate(() => document.fonts.ready)
  const file = 'dist/弈境-云庭造型册.jpg'
  await sheet.screenshot({ path: file, fullPage: true, quality: 94 })
  console.log(file, fs.statSync(file).size)
} finally {
  await browser.close()
}

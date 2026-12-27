// Bake the same neutral room used for the original indirect light, once.
// Save only its luminance. The light sources and diffuse surfaces are gray.
import { build } from 'esbuild'
import { chromium } from 'playwright-core'
import { writeFileSync } from 'node:fs'
import { gzipSync } from 'node:zlib'
import assert from 'node:assert/strict'
const { outputFiles } = await build({
  stdin: {
    contents: `
  import * as T from 'three'
  import {RoomEnvironment} from 'three/examples/jsm/environments/RoomEnvironment.js'
  window.bake=(size)=>{
    const renderer=new T.WebGLRenderer({antialias:true,alpha:false})
    renderer.toneMapping=T.NeutralToneMapping
    renderer.toneMappingExposure=1.019
    const source=new RoomEnvironment()
    const pmrem=new T.PMREMGenerator(renderer)
    const target=pmrem.fromScene(source,0.04,0.1,100,{size})
    const {width:w,height:h}=target
    const px=new Uint16Array(w*h*4)
    renderer.readRenderTargetPixels(target,0,0,w,h,px)
    const gray=new Uint16Array(w*h)
    for(let i=0;i<gray.length;i++){
      const [r,g,b]=px.subarray(i*4,i*4+3)
      if(r!==g||g!==b) throw Error('Expected neutral light')
      gray[i]=r
    }
    source.dispose();target.dispose();pmrem.dispose();renderer.dispose()
    return [w,h,Array.from(gray)]
  }
`,
    resolveDir: process.cwd(),
  },
  bundle: true,
  platform: 'browser',
  write: false,
})
const browser = await chromium.launch({
  channel: 'chrome',
  headless: true,
  args: ['--enable-unsafe-swiftshader'],
})
try {
  const page = await browser.newPage()
  await page.addScriptTag({ content: outputFiles[0].text })
  const size = Number(process.argv[2] || 128)
  const [width, height, gray] = await page.evaluate((s) => window.bake(s), size)
  assert.equal(width, 3 * size)
  assert.equal(height, 4 * size)
  assert(gray.some((n) => n > 0))
  const n = gray.length,
    buf = Buffer.alloc(n * 2)
  for (let i = 0; i < n; i++) {
    const diff = gray[i] - (gray[i - 1] ?? 0)
    buf[i] = diff
    buf[n + i] = diff >>> 8
  }
  console.log({ width, height, bytes: gzipSync(buf, { level: 9 }).length })
  writeFileSync('assets/room.yj', gzipSync(buf, { level: 9 }))
} finally {
  await browser.close()
}

import { build } from 'esbuild'
import fs from 'node:fs'
import { resolve } from 'node:path'
import { crc32, gzipSync } from 'node:zlib'
import { roomOrigin } from '../../src/room-config.ts'
import { compileSkin } from './skin.mjs'

const root = process.env.TT_TEST_BUILD === '1' ? 'test-output/tt/debug' : 'dist/tt-game'
const groups = {
  paper: [],
  court: ['cast', 'equipment', 'garden', 'island', 'botany', 'visitors', 'ink', 'snow', 'room'],
  tale: ['travel', 'dragon', 'phoenix'],
  vista: ['scape0', 'scape1', 'scape2', 'scape3', 'scape4'],
  musicA: ['music0', 'music1', 'music2'],
  musicB: ['music3', 'music4', 'music5'],
}
const names = new Map(Object.entries(groups).flatMap(([pkg, keys]) => keys.map((key) => [key, pkg])))
const options = {
  bundle: true,
  minify: true,
  write: false,
  platform: 'browser',
  format: 'iife',
  target: 'es2020',
  legalComments: 'inline',
  supported: { 'template-literal': false },
}
export async function miniGame({ resources, template, css, notices, fallback }) {
  const files = {},
    checks = {},
    sizes = { main: 0 }
  const write = (file, data) => {
    if (/\.(bin|mp3)$/.test(file)) checks[file] = [data.byteLength, crc32(data)]
    const path = root + '/' + file
    const part = file.split('/')[0]
    const pkg = part in groups ? part : 'main'
    sizes[pkg] = (sizes[pkg] || 0) + Buffer.byteLength(data)
    if (fs.existsSync(path) && fs.readFileSync(path).equals(Buffer.from(data))) return
    fs.mkdirSync(resolve(path, '..'), { recursive: true })
    fs.writeFileSync(path, data)
  }
  for (const [key, { data, ext }] of resources) {
    const name = names.get(key)
    const path = (name || 'art') + '/' + key + '.' + (ext === 'mp3' ? 'mp3' : 'bin')
    files[key] = path
    write(path, data)
  }
  const subPackages = Object.keys(groups).map((name) => ({ name, root: name + '/' }))
  for (const { root } of subPackages) write(root + 'game.js', '// Resources only.\n')
  const config = { deviceOrientation: 'portrait', showStatusBar: false, workers: 'workers', subPackages }
  const endpoint = process.env.TT_ROOM_ORIGIN
  if (endpoint && (!endpoint.startsWith('https://') || new URL(endpoint).origin !== endpoint))
    throw Error('TT_ROOM_ORIGIN must be an HTTPS origin with no path or credentials')
  const debug = process.env.TT_DEBUG === '1'
  const project = {
    appid: process.env.DOUYIN_APP_ID || 'tt1acc6c718482d2cd02',
    projectname: '弈境·灵棋（网页版移植）',
    compileType: 'game',
    setting: { es6: false, minified: false, urlCheck: !(debug && process.env.TT_IDE_ROOM_TEST === '1') },
  }
  write('project.config.json', JSON.stringify(project, null, 2))
  write('game.json', JSON.stringify(config, null, 2))
  const { layout, atlases } = await compileSkin(template, css)
  // The first screen (including its progress and failure states) has no
  // subpackage dependency, even on a first launch with an empty cache.
  layout.sources = layout.pages.map(
    (page, i) => (['title', 'common', 'board'].includes(page) ? 'art/' : 'paper/') + 'ui' + i + '.bin',
  )
  for (const pack of ['art', 'paper']) {
    for (const file of fs.readdirSync(root + '/' + pack)) {
      const path = pack + '/' + file
      if (/^ui[0-9]+[.]bin$/.test(file) && !layout.sources.includes(path))
        fs.unlinkSync(root + '/' + path)
    }
  }
  for (const [index, image] of atlases.entries()) write(layout.sources[index], image)
  const { profiles, ...shared } = layout
  // Load only one language's layout at a time. Text remains live in Hall.
  for (const lang of ['zh-CN', 'en', 'ja', 'ko']) {
    const group = profiles.filter((p) => p.lang === lang)
    if (group.length !== 4) throw Error('Incomplete UI measurements for ' + lang)
    write('art/layout-' + lang + '.bin', gzipSync(JSON.stringify(group), { level: 9 }))
  }
  write('art/layout.bin', gzipSync(JSON.stringify(shared), { level: 9 }))
  const worker = await build({
    ...options,
    entryPoints: ['src/worker.ts'],
    banner: {
      js: '(function(worker){const self={postMessage:function(data){worker.postMessage(data)}};',
    },
    footer: {
      js: 'worker.onMessage(function(data){data.board=new Uint8Array(data.board);self.onmessage({data:data})});})(worker);',
    },
  })
  write('workers/search.js', worker.outputFiles[0].contents)
  // Scope browser bindings to this bundle. Do not overwrite host globals in
  // the IDE, or depend on accidental DOM/WebRTC availability in its WebView.
  const scope =
    'window,document,Node,Element,Event,Option,navigator,location,history,sessionStorage,crypto,performance,Path2D,AudioContext,Worker,Blob,URL,TextDecoder,TextEncoder,AbortController,AbortSignal,fetch,matchMedia,addEventListener,removeEventListener,requestAnimationFrame,cancelAnimationFrame,getComputedStyle,self,DOMException,RTCPeerConnection,CompressionStream,DecompressionStream'
  const define = {
    TIMBER_CODE: '""',
    WORKER_CODE: '"workers/search.js"',
    FULL_LAUNCH: 'false',
    ENABLE_ONLINE: 'true',
    SHARE_BASE: JSON.stringify(fallback),
    TEST_MODE: 'false',
    FILES: JSON.stringify(files),
    innerWidth: 'window.innerWidth',
    innerHeight: 'window.innerHeight',
    devicePixelRatio: 'window.devicePixelRatio',
    OffscreenCanvas: 'undefined',
    createImageBitmap: 'undefined',
  }
  const app = await build({
    ...options,
    entryPoints: ['src/tt/entry.js'],
    define,
    banner: { js: 'module.exports=function(env){const {' + scope + '}=env;' },
    footer: { js: '};\n/*' + notices.replaceAll('*/', '* /') + '*/' },
  })
  write('engine.js', app.outputFiles[0].contents)
  const shell = await build({
    ...options,
    metafile: true,
    inject: ['src/tt/codec.js'],
    entryPoints: ['src/tt/runtime.js'],
    define: {
      MARKUP: JSON.stringify(
        template.replace(/<svg class="motifs"[\s\S]*?<\/svg>/, '').replace(/\s+/g, ' '),
      ),
      FILES: JSON.stringify(files),
      SHARE_BASE: JSON.stringify(fallback),
      TT_ROOM_ORIGIN: JSON.stringify(endpoint || ''),
      ROOM_RPC: JSON.stringify(roomOrigin + '/rest/v1/rpc/gomoku_room'),
      TT_FILE_CHECKS: JSON.stringify(checks),
      TT_DEBUG: String(debug),
    },
    external: ['./engine.js'],
    plugins: [
      {
        name: 'canvas',
        setup(b) {
          b.onResolve({ filter: /\/commonjs\/canvas\.cjs$/ }, () => ({
            path: resolve('node_modules/linkedom/commonjs/canvas-shim.cjs'),
          }))
        },
      },
    ],
  })
  const deps = new Set(
    Object.keys(shell.metafile.inputs)
      .map((p) => p.match(/^node_modules\/([^/]+)/)?.[1])
      .filter(Boolean),
  )
  const licenses = Array.from(deps)
    .sort()
    .map((pkg) => {
      const root = 'node_modules/' + pkg + '/'
      const license = fs.readdirSync(root).find((f) => /^licen[cs]e(?:\.(md|txt))?$/i.test(f))
      if (!license) throw Error('Missing attribution for ' + pkg)
      return pkg + '\n' + fs.readFileSync(root + license, 'utf8')
    })
    .join('\n')
  write('game.js', shell.outputFiles[0].text + '\n/*' + licenses.replaceAll('*/', '* /') + '*/')
  const total = Object.values(sizes).reduce((a, b) => a + b, 0)
  if (total > 20 * 1024 ** 2 || Object.values(sizes).some((n) => n > 4 * 1024 ** 2))
    throw Error('Exceeded mini-game package budget ' + JSON.stringify(sizes))
  console.log(root, sizes, 'total', total)
}

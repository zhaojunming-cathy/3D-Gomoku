import { build, transform } from 'esbuild'
import fs from 'node:fs'
import { packagePortal, title } from './portal-package.mjs'
import { basename } from 'node:path'
import { createHash } from 'node:crypto'
import { gzipSync } from 'node:zlib'
import { publicGame } from '../src/room-config.ts'
import { packModel } from '../src/modelBytes.ts'
import { pieces } from '../src/score-data.ts'
import { sliceModel } from './modelSlices.mjs'
import { pwaIcons } from './pwa-icons.mjs'
const fallback = new URL(process.env.GAME_PUBLIC_URL || publicGame)
if (
  !/^https?:$/.test(fallback.protocol) ||
  fallback.username ||
  fallback.password ||
  fallback.search ||
  fallback.hash
)
  throw Error('GAME_PUBLIC_URL must be a plain HTTP(S) deployment URL')
const target = process.argv[2] ?? '--all'
if (
  !['--all', '--tt', '--test', '--web', '--offline', '--crazygames', '--crazygames-full'].includes(
    target,
  )
)
  throw Error('Unknown build: ' + target)
const full = target === '--crazygames-full'
const portal = full || target === '--crazygames'
const prefix = portal ? '' : 'res/'
const test = target === '--test'
// qrcode-generator ships its copyright and MIT declaration in the source header.
const qrNotice = fs
  .readFileSync('node_modules/qrcode-generator/dist/qrcode.mjs', 'utf8')
  .match(/^\/\/ (Copyright .*Kazuhiko Arase.*)$/m)?.[1]
if (!qrNotice) throw Error('Missing QR generator attribution')
const notices = ['three', 'lucide', 'fflate']
  .map((pkg) => fs.readFileSync('node_modules/' + pkg + '/LICENSE', 'utf8'))
  .join('\n')
  .replace(/^Copyright .*three\.js authors$/m, '$&\n' + qrNotice + ' (QR Code Generator for JavaScript)')
let template = fs.readFileSync('src/index.html', 'utf8')
if (portal) {
  template = template
    .replace('跟随浏览器', '平台默认')
    .replace('<html lang="zh-CN">', '<html lang="en">')
    .replace(/<title>.*?<\/title>/, '<title>' + title + '</title>')
    .replace(
      /<h1 .*?<\/h1>\s*<div class="tagline">.*?<\/div>/,
      '<h1 class="gameBrand" translate="no" aria-label="' +
        title +
        '"><em>Foxfire Five:</em> <small>3D Gomoku</small></h1>',
    )
    .replace('aria-label="弈境主庭"', 'aria-label="' + title + '"')
  if (!full)
    template = template
      .replace(/<dt data-friends>好友联机<\/dt>\s*<dd data-friends>[\s\S]*?<\/dd>/, '')
      .replace(
        /和五位灵狐挑战.*?。可选.*?。/,
        'Connect five in a row across 60 puzzles. Play the daily challenge, face five AI rivals or share a board with a friend.',
      )
}

const css = (
  await transform(
    ['skin', 'panels', 'board', 'style', 'languages', 'score', ...(portal ? ['crazygames'] : [])]
      .map((name) => fs.readFileSync('src/' + name + '.css', 'utf8'))
      .join('\n'),
    { loader: 'css', minify: true },
  )
).code
const worker = await build({
  entryPoints: ['src/worker.ts'],
  write: false,
  bundle: true,
  platform: 'browser',
  minify: true,
})
const timber = await build({
  entryPoints: ['src/wood-worker.ts'],
  write: false,
  bundle: true,
  platform: 'browser',
  minify: true,
})
const resources = new Map()
const asset = (key, ext, data) => resources.set(key, { ext, data })
const glb = (name) => fs.readFileSync('assets/' + name + '.glb')
const model = (key, data) => asset(key, 'yj', gzipSync(packModel(data), { level: test ? 3 : 9 }))
for (const name of ['ink', 'snow', 'botany', 'equipment', 'island', 'garden', 'visitors'])
  model(name, glb(name))
model('cast', sliceModel(glb('cast'), ['Afei', 'Tinglan']))
model('travel', sliceModel(glb('cast'), ['TinglanTravel']))
model('dragon', sliceModel(glb('guardians'), ['Xuanlan']))
model('phoenix', sliceModel(glb('guardians'), ['Xiyu']))
for (const path of fs
  .readdirSync('assets/art')
  .filter((name) => name.endsWith('.webp'))
  .sort())
  asset(path.slice(0, -5), 'webp', fs.readFileSync('assets/art/' + path))
for (const [index, piece] of pieces.entries())
  asset('music' + index, 'mp3', fs.readFileSync('assets/music/' + piece.id + '.mp3'))
asset('room', 'yj', fs.readFileSync('assets/room.yj'))
const mime = { yj: 'application/octet-stream', webp: 'image/webp', mp3: 'audio/mpeg' }
const hash = (bytes) => createHash('sha256').update(bytes).digest('hex').slice(0, 12)
fs.mkdirSync('dist', { recursive: true })
async function edition(web) {
  const files = {},
    blobs = [],
    outputs = new Map()
  const external = (key, ext, data) => {
    const url = prefix + key + '-' + hash(data) + '.' + (portal && ext === 'yj' ? 'bin' : ext)
    outputs.set(url, data)
    return url
  }
  const url = (key) => {
    const { ext, data } = resources.get(key)
    return web ? external(key, ext, data) : 'data:' + mime[ext] + ';base64,' + data.toString('base64')
  }
  for (const key of resources.keys()) {
    if (['title', 'mobile', 'logo'].includes(key)) continue
    if (web) files[key] = url(key)
    else {
      files[key] = '#resource-' + key
      blobs.push(
        '<script type="application/octet-stream" id="resource-' + key + '">' + url(key) + '</script>',
      )
    }
  }
  const result = await build({
    entryPoints: { yijing: portal ? 'src/crazy-entry.ts' : 'src/entry.ts' },
    write: false,
    platform: 'browser',
    format: web ? 'esm' : 'iife',
    target: 'es2022',
    // Escape multiline GLSL strings in the generated bundle. This keeps
    // shader whitespace intact without leaking it into the HTML diff.
    supported: { 'template-literal': false },
    minify: true,
    bundle: true,
    outdir: 'res',
    entryNames: '[name]-[hash]',
    chunkNames: '[name]-[hash]',
    splitting: web,
    define: {
      TIMBER_CODE: JSON.stringify(timber.outputFiles[0].text),
      WORKER_CODE: JSON.stringify(worker.outputFiles[0].text),
      FULL_LAUNCH: JSON.stringify(full),
      ENABLE_ONLINE: JSON.stringify(!portal || full),
      SHARE_BASE: JSON.stringify(portal ? '' : fallback.href),
      TEST_MODE: JSON.stringify(test),
      FILES: JSON.stringify(files),
    },
    legalComments: 'inline',
  })
  const js = result.outputFiles.map((f) => f.text).join('\n')
  let modules = '',
    script = ''
  if (web) {
    for (const f of result.outputFiles) {
      const name = basename(f.path)
      const path = prefix + name
      outputs.set(path, f.contents)
      const entry = name.startsWith('yijing-')
      const priority = name.startsWith('main-') ? 'auto' : 'high'
      modules += '<link rel="modulepreload" fetchpriority="' + priority + '" href="' + path + '">'
      if (entry) script = '<script type="module" src="' + path + '"></script>'
    }
    if (!portal)
      modules += '<link rel="preload" as="image" fetchpriority="high" href="' + url('logo') + '">'
    modules +=
      '<link rel="preload" as="image" fetchpriority="high" media="(aspect-ratio > 1/1)" href="' +
      url('title') +
      '">'
    modules +=
      '<link rel="preload" as="image" fetchpriority="high" media="(max-aspect-ratio:1/1)" href="' +
      url('mobile') +
      '">'
  } else script = '<script>' + js.replaceAll('</script', '<\\/script') + '</script>'
  const preloads = web
    ? modules +
      ['room', 'cast', 'botany', 'equipment', 'island', 'ink', 'snow', 'visitors', 'garden']
        .map(
          (key) =>
            '<link rel="preload" href="' + files[key] + '" as="fetch" crossorigin fetchpriority="low">',
        )
        .join('')
    : ''
  const pwa = web && !portal
  const pwaHead = pwa
    ? `<link rel="icon" type="image/png" sizes="32x32" href="./pwa/favicon-32.png">
    <link rel="manifest" href="./pwa/manifest.webmanifest">
    <link rel="apple-touch-icon" sizes="180x180" href="./pwa/apple-touch-icon.png">
    <meta name="apple-mobile-web-app-title" content="灵棋五子棋">
    <script>if ('serviceWorker' in navigator) window.addEventListener('load', () => {
      navigator.serviceWorker.register('./sw.js').catch(() => {})
    }, { once: true })</script>`
    : ''
  const page = pwa ? template.replace(/<link\s+rel="icon"\s+href="data:[^"]+"\s*\/>\s*/, '') : template
  const out = page
    .replace(/^[ \t]*<!--PWA-->\n/m, pwa ? '    ' + pwaHead + '\n' : '')
    .replace('/*CSS*/', () => css)
    .replaceAll('TITLE_WEBP', () => url('title'))
    .replaceAll('MOBILE_WEBP', () => url('mobile'))
    .replaceAll('LOGO_WEBP', () => (portal ? 'data:,' : url('logo')))
    .replace(/^[ \t]*<!--PRELOAD-->/m, () => preloads)
    .replace('<!--APP-->', () => blobs.join('') + script)
    .replace('</body>', () => '<!--' + notices + '--></body>')
  if (/sk-[a-z0-9_-]{28,}|sb_secret_|service_role|deepseek|\/api\/(?:move|status)/i.test(out + js))
    throw Error('Private credentials or a local-only endpoint in static output')
  if (portal) return packagePortal(out, outputs, full)
  if (web) {
    fs.mkdirSync('dist/web/res', { recursive: true })
    for (const [name, data] of outputs) fs.writeFileSync('dist/web/' + name, data)
    // Only prune obsolete, fingerprinted build outputs.
    for (const name of fs.readdirSync('dist/web/res'))
      if (
        /^[a-z0-9]+-(?:[a-f0-9]{12}|[A-Z0-9]{8})\.(js|webp|mp3|yj)$/.test(name) &&
        !outputs.has('res/' + name)
      )
        fs.unlinkSync('dist/web/res/' + name)
    fs.writeFileSync('dist/web/.nojekyll', '')
  }
  const dest = web ? 'dist/web/index.html' : test ? 'dist/test.html' : 'dist/弈境.html'
  fs.writeFileSync(dest, out)
  if (pwa) {
    const pwaFiles = await pwaIcons()
    pwaFiles.push(['pwa/manifest.webmanifest', fs.readFileSync('src/pwa/manifest.webmanifest')])
    fs.mkdirSync('dist/web/pwa', { recursive: true })
    for (const [name, data] of pwaFiles) fs.writeFileSync('dist/web/' + name, data)
    const paths = [...outputs.keys(), ...pwaFiles.map(([name]) => name)]
    const workerSource = fs.readFileSync('src/pwa/sw.js', 'utf8')
    const version = hash(
      workerSource + out + paths.join('\n') + pwaFiles.map(([, data]) => hash(data)).join(''),
    )
    const worker = workerSource
      .replace('BUILD_VERSION', JSON.stringify(version))
      .replace('OFFLINE_FILES', JSON.stringify(paths.filter((path) => !path.endsWith('.mp3'))))
      .replace('MUSIC_FILES', JSON.stringify(paths.filter((path) => path.endsWith('.mp3'))))
    fs.writeFileSync('dist/web/sw.js', worker)
  }
  console.log(
    dest,
    Math.round(Buffer.byteLength(out) / 1024),
    'KiB',
    web ? outputs.size + ' fingerprinted resources' : '',
  )
}
if (target === '--tt') {
  const { miniGame } = await import('./tt/build.mjs')
  await miniGame({ resources, template, css, notices, fallback: fallback.href })
} else if (!portal && target !== '--web') await edition(false)
if (portal || target === '--web' || target === '--all') await edition(true)

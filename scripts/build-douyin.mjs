import { execFileSync } from 'node:child_process'
import { douyinPlatform } from './douyin-platform.mjs'
import ffmpeg from '@ffmpeg-installer/ffmpeg'
import {
  readFileSync,
  rmSync,
  mkdirSync,
  writeFileSync,
  copyFileSync,
  readdirSync,
  statSync,
} from 'node:fs'
import { build } from 'esbuild'
import { pieces } from '../src/score-data.ts'
import { modelAssets } from './model-assets.mjs'
import { cues } from './douyin-cues.mjs'

const root = 'dist/douyin/'
const packs = ['models', 'music']
for (const dir of [...packs, 'cues']) mkdirSync(root + dir, { recursive: true })
const config = (name, data) => writeFileSync(root + name, JSON.stringify(data, null, 2) + '\n')
config('project.config.json', {
  appid: 'tt1acc6c718482d2cd02',
  projectname: '弈境五子棋',
  compileType: 'game',
  setting: { es6: false, minified: false },
})
config('game.json', {
  deviceOrientation: 'portrait',
  showStatusBar: false,
  subPackages: packs.map((name) => ({ name, root: name + '/' })),
})
for (const dir of packs) writeFileSync(root + dir + '/game.js', '// Assets only.\n')
modelAssets((key, data) => writeFileSync(root + 'models/' + key + '.bin', data))
copyFileSync('assets/room.yj', root + 'models/room.bin')
for (const { id } of pieces) copyFileSync('assets/music/' + id + '.mp3', root + 'music/' + id + '.mp3')
cues(root + 'cues')
// Remove retired generated assets without touching IDE settings.
for (const name of ['scape0.jpg', 'garden.mp3']) rmSync(root + name, { force: true })
for (const image of ['mobile', 'scape1', 'scape2', 'scape3', 'scape4']) {
  // Keep the original art at its native dimensions. The IDE can skip WebP files.
  rmSync(root + image + '.webp', { force: true })
  execFileSync(ffmpeg.path, [
    '-loglevel',
    'error',
    '-y',
    '-i',
    'assets/art/' + image + '.webp',
    '-q:v',
    '3',
    root + image + '.jpg',
  ])
}
const licenses = ['three', 'fflate']
  .map((name) => readFileSync('node_modules/' + name + '/LICENSE', 'utf8'))
  .join('\n')
await build({
  entryPoints: ['src/douyin/main.ts'],
  bundle: true,
  format: 'iife',
  target: 'es2019',
  minify: true,
  legalComments: 'inline',
  banner: { js: '/*! ' + licenses + ' */' },
  define: { WORKER_CODE: "''", TEST_MODE: 'false' },
  plugins: [douyinPlatform],
  outfile: root + 'game.js',
})
function size(path) {
  const stat = statSync(path)
  return stat.isDirectory()
    ? readdirSync(path).reduce((n, key) => n + size(path + '/' + key), 0)
    : stat.size
}
const total = size(root),
  main = total - packs.reduce((n, name) => n + size(root + name), 0)
console.log(root, { main, models: size(root + 'models'), music: size(root + 'music'), total })
if (main > 4000000 || total > 20000000) throw Error('抖音包体超过预算')

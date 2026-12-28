import { execFileSync } from 'node:child_process'
import ffmpeg from '@ffmpeg-installer/ffmpeg'
import { readFileSync, rmSync } from 'node:fs'
import { build } from 'esbuild'
import { mkdirSync, writeFileSync, copyFileSync, readdirSync, statSync } from 'node:fs'
const root = 'dist/douyin/'
mkdirSync(root, { recursive: true })
const config = (name, data) => writeFileSync(root + name, JSON.stringify(data, null, 2) + '\n')
config('project.config.json', {
  appid: 'tt1acc6c718482d2cd02',
  projectname: '弈境五子棋',
  compileType: 'game',
  setting: { es6: false, minified: false },
})
config('game.json', { deviceOrientation: 'portrait', showStatusBar: false })
for (const image of ['mobile', 'scape0', 'scape1', 'scape2', 'scape3', 'scape4']) {
  // The IDE can silently skip WebP assets. Encode the original illustrations for tt.Image.
  rmSync(root + image + '.webp', { force: true })
  execFileSync(ffmpeg.path, [
    '-loglevel',
    'error',
    '-y',
    '-i',
    'assets/art/' + image + '.webp',
    '-vf',
    image === 'mobile' ? 'scale=800:-2' : 'scale=1440:-2',
    '-q:v',
    '3',
    root + image + '.jpg',
  ])
}
copyFileSync('assets/garden.mp3', root + 'garden.mp3')
await build({
  entryPoints: ['src/douyin/main.ts'],
  bundle: true,
  format: 'iife',
  target: 'es2019',
  minify: true,
  legalComments: 'inline',
  banner: { js: '/*! ' + readFileSync('node_modules/three/LICENSE', 'utf8') + ' */' },
  outfile: root + 'game.js',
})
const size = readdirSync(root).reduce((n, file) => n + statSync(root + file).size, 0)
console.log(root, size, 'bytes')
if (size > 4000000) throw Error('主包超过 4 MB 预算')

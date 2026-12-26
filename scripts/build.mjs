import { build } from 'esbuild'
import fs from 'node:fs'
import { gzipSync } from 'node:zlib'
import { packModel } from '../src/modelBytes.ts'
const test = process.argv.includes('--test')
const notices = ['three', 'lucide', 'fflate']
  .map((pkg) => fs.readFileSync('node_modules/' + pkg + '/LICENSE', 'utf8'))
  .join('\n')
const html = fs
  .readFileSync('src/index.html', 'utf8')
  .replace('/*CSS*/', () => fs.readFileSync('src/style.css', 'utf8'))
const worker = await build({
  entryPoints: ['src/worker.ts'],
  write: false,
  bundle: true,
  platform: 'browser',
  minify: true,
})
const result = await build({
  entryPoints: ['src/main.ts'],
  write: false,
  platform: 'browser',
  format: 'iife',
  target: 'es2022',
  minify: true,
  bundle: true,
  define: { WORKER_CODE: JSON.stringify(worker.outputFiles[0].text), TEST_MODE: JSON.stringify(test) },
  plugins: [
    {
      name: 'embedded-models',
      setup(bundler) {
        bundler.onLoad({ filter: /\.glb$/ }, ({ path }) => ({
          contents: gzipSync(packModel(fs.readFileSync(path)), { level: test ? 3 : 9 }),
          loader: 'binary',
        }))
      },
    },
  ],
  loader: { '.mp3': 'dataurl' },
  legalComments: 'inline',
})
const out = html
  .replace('</body>', () => '<!--' + notices + '--></body>')
  .replace('/*APP*/', () => result.outputFiles[0].text.replaceAll('</script', '<\\/script'))
if (/sk-[0-9a-f]{32}/i.test(out)) throw Error('Unexpected private credential in output')
fs.mkdirSync('dist', { recursive: true })
fs.writeFileSync(test ? 'dist/test.html' : 'dist/弈境.html', out)
console.log('Generated', Math.round(Buffer.byteLength(out) / 1024), 'KiB')

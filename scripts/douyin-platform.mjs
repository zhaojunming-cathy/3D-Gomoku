import { resolve, sep } from 'node:path'
import { readFileSync } from 'node:fs'

export const douyinPlatform = {
  name: 'douyin-platform',
  setup(b) {
    const adapter = (name) => resolve('src/douyin/' + name + '.ts')
    b.onResolve({ filter: /^\.\/(files|surface|local-rival)$/ }, ({ path, importer }) => {
      if (!importer.startsWith(resolve('src') + sep)) return
      if (path === './local-rival') return { path, namespace: 'native' }
      return { path: adapter(path === './files' ? 'files' : 'runtime') }
    })
    b.onLoad({ filter: /.*/, namespace: 'native' }, () => ({
      contents: 'export const localRival = undefined',
    }))
    b.onResolve({ filter: /^douyin-loader$/ }, () => ({ path: adapter('loader') }))
    b.onLoad({ filter: /three\.core\.js$/ }, ({ path }) => ({
      contents:
        "import { FileAbort as AbortController } from 'douyin-loader';\n" + readFileSync(path, 'utf8'),
    }))
    b.onLoad({ filter: /GLTFLoader\.js$/ }, ({ path }) => ({
      contents: "import { Decoder as TextDecoder } from 'douyin-loader';\n" + readFileSync(path, 'utf8'),
    }))
  },
}

import { platform } from './platform'
import { prepareLanguage, installLanguages } from './language'
import { Hall } from './hall'

// A player can pick a chapter or a rival before the renderer has downloaded.
// In the portable edition esbuild inlines this import, including the engine.
export function boot() {
  platform.loading?.(true)
  prepareLanguage()
  const hall = new Hall()
  installLanguages()
  hall.progress(3, '展开山水长卷')
  performance.mark('menu-ready')
  const timber = prepaint()
  void import('./main')
    .then((engine) => engine.play(hall, timber))
    .catch((error) => {
      platform.loading?.(false)
      console.error(error)
      hall.failure(
        String(error?.message).includes('WebGL')
          ? '请开启硬件加速或使用支持 WebGL 2 的浏览器'
          : '连接中断，请重试',
      )
    })
}

// Engrave the board while the engine is loading. This module must stay
// independent of Three.js so menus work on a slow connection.
async function prepaint() {
  if (typeof OffscreenCanvas === 'undefined' || typeof Worker === 'undefined') return
  let worker: Worker | undefined
  let url = ''
  try {
    url = URL.createObjectURL(new Blob([TIMBER_CODE], { type: 'text/javascript' }))
    const w = (worker = new Worker(url))
    return await new Promise<ImageBitmap | undefined>((resolve) => {
      const timer = setTimeout(resolve, 5000)
      w.onmessage = (e) => {
        clearTimeout(timer)
        resolve(e.data)
      }
      w.onerror = (e) => {
        e.preventDefault()
        clearTimeout(timer)
        resolve(undefined)
      }
    })
  } catch {
    // Restricted browsers use the main-thread painter.
    return undefined
  } finally {
    worker?.terminate()
    if (url) URL.revokeObjectURL(url)
  }
}

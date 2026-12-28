// The very first canvas allocated by tt is the screen. Allocate it before
// importing the shared art module, which immediately draws an offscreen glow.
export const screen = tt.createCanvas()
export const createSurface = () => tt.createCanvas()
export const sys = tt.getSystemInfoSync()
export const W = sys.windowWidth,
  H = sys.windowHeight
const capsule = tt.getMenuButtonBoundingClientRect?.()
export const top = Math.max(60, (sys.safeArea?.top ?? 20) + 42, (capsule?.bottom ?? 0) + 27),
  bottom = Math.min(sys.safeArea?.bottom ?? H, H) - 12
export const store = {
  getItem(k: string) {
    const v = tt.getStorageSync(k)
    return typeof v === 'string' ? v : null
  },
  setItem(k: string, v: string) {
    tt.setStorageSync(k, v)
  },
  removeItem(k: string) {
    tt.removeStorageSync(k)
  },
}
export const toast = (title: string) => tt.showToast?.({ title, icon: 'none' })
export const nextFrame = () => new Promise<void>((resolve) => requestAnimationFrame(() => resolve()))
const tasks = new Map<string, Promise<void>>()
export function loadPackage(name: 'models' | 'music', progress?: (n: number) => void) {
  if (!tasks.has(name)) {
    const task = new Promise<void>((resolve, reject) => {
      const download = tt.loadSubpackage({
        name,
        success: () => resolve(),
        fail: (res) => reject(new Error(res.errMsg || name + ' 下载失败')),
      })
      download?.onProgressUpdate?.((event) => progress?.(event.progress))
    })
    tasks.set(
      name,
      task.catch((error) => {
        tasks.delete(name)
        throw error
      }),
    )
  }
  return tasks.get(name)!
}
export function nativeImage(path: string) {
  return new Promise<HTMLImageElement>((resolve, reject) => {
    const image = tt.createImage()
    image.onload = () => resolve(image)
    image.onerror = () => reject(new Error('图片读取失败 ' + path))
    image.src = path
  })
}

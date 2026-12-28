type Finger = { clientX: number; clientY: number }
type TouchFrame = { touches: Finger[]; changedTouches: Finger[] }
type InnerAudio = {
  src: string
  loop: boolean
  volume: number
  play(): void
  pause(): void
  stop(): void
  destroy(): void
  onEnded(callback: () => void): void
  onError(callback: (error: unknown) => void): void
}
declare const tt: {
  checkScene?(options: { scene: 'sidebar'; success: (value: { isExist: boolean }) => void }): void
  navigateToScene?(options: { scene: 'sidebar'; fail: () => void }): void
  showToast?(options: { title: string; icon: 'none' }): void
  showModal?(options: { title: string; content: string; showCancel: boolean }): void
  createCanvas(): HTMLCanvasElement
  createImage(): HTMLImageElement
  createInnerAudioContext(): InnerAudio
  getMenuButtonBoundingClientRect?(): { bottom: number }
  getSystemInfoSync(): {
    windowWidth: number
    windowHeight: number
    pixelRatio: number
    safeArea?: { top: number; bottom: number }
  }
  getFileSystemManager(): { readFileSync(path: string): ArrayBuffer }
  loadSubpackage(options: { name: string; success(): void; fail(res: { errMsg?: string }): void }):
    | {
        onProgressUpdate?(callback: (status: { progress: number }) => void): void
      }
    | undefined
  getStorageSync(key: string): unknown
  setStorageSync(key: string, value: string): void
  removeStorageSync(key: string): void
  onTouchStart(f: (e: TouchFrame) => void): void
  onTouchMove(f: (e: TouchFrame) => void): void
  onTouchEnd(f: (e: TouchFrame) => void): void
  onTouchCancel(f: () => void): void
  onHide(f: () => void): void
  onShow(f: () => void): void
}

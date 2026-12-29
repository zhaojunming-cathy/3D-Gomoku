import { read } from './package'
import { candidates } from '../ai'
export class Cancel {
  constructor() {
    this.signal = { aborted: false }
  }
  abort() {
    this.signal.aborted = true
    this.signal.cancel?.()
  }
}
export async function request(path, options = {}) {
  const { signal } = options
  if (signal?.aborted) throw Error('Aborted')
  if (!path.startsWith('https://')) {
    const data = await read(path)
    if (signal?.aborted) throw Error('Aborted')
    return { ok: true, arrayBuffer: () => data }
  }
  return new Promise((resolve, reject) => {
    if (TT_ROOM_ORIGIN && path === ROOM_RPC) path = TT_ROOM_ORIGIN + '/rest/v1/rpc/gomoku_room'
    const task = tt.request({
      url: path,
      method: options.method,
      header: options.headers,
      data: options.body,
      dataType: 'json',
      success: ({ data, statusCode }) =>
        resolve({
          ok: statusCode >= 200 && statusCode < 300,
          json: () => (typeof data === 'string' ? JSON.parse(data) : data),
        }),
      fail: (e) => {
        console.warn('Room transport', e.errMsg)
        reject(e)
      },
    })
    if (signal) signal.cancel = () => task?.abort()
  })
}
export const storage = {
  getItem(key) {
    return tt.getStorageSync(key) || null
  },
  setItem(key, data) {
    tt.setStorageSync(key, data)
  },
  removeItem(key) {
    tt.removeStorageSync(key)
  },
}
export function session() {
  const map = new Map()
  return {
    getItem: (k) => map.get(k) ?? null,
    setItem: (k, v) => map.set(k, v),
    removeItem: (k) => map.delete(k),
  }
}
export function navigation(info) {
  const nav = {
    userAgent: 'Douyin MiniGame',
    language: info.language,
    onLine: true,
    clipboard: {
      writeText: (data) => new Promise((success, fail) => tt.setClipboardData({ data, success, fail })),
    },
  }
  if (tt.shareAppMessage)
    nav.share = ({ url }) =>
      new Promise((success, fail) => {
        const key = url.match(/#room=(\d{8})$/)?.[1]
        if (!key) return fail(Error('Only room codes are shareable'))
        tt.shareAppMessage({ title: '弈境 · 灵棋', query: 'room=' + key, success, fail })
      })
  return nav
}
// The VM only supports a prebundled worker file. If a worker cannot be
// allocated, run the same search at the requested difficulty on this thread.
export class SearchWorker {
  constructor(path) {
    try {
      this.task = tt.createWorker(path)
      this.task.onMessage((data) => (data?.length ? this.done(data, 'worker') : this.local()))
      this.task.onError?.(() => this.local())
    } catch {
      this.release()
    }
  }
  done(data, via) {
    if (!this.pending) return
    if (TT_DEBUG) console.log('YJ_AI', via, this.pending.level, data.length)
    this.pending = null
    this.onmessage?.({ data })
  }
  postMessage({ board, level, side }) {
    this.pending = { board: new Uint8Array(board), level, side }
    try {
      this.task.postMessage({ board: Array.from(board), level, side })
      this.timer = setTimeout(() => this.local(), 1500)
    } catch {
      this.timer = setTimeout(() => this.local(), 0)
    }
  }
  local() {
    if (!this.pending) return
    const { board, level, side } = this.pending
    this.release()
    this.done(candidates(board, level, side), 'local')
  }
  release() {
    const task = this.task
    this.task = undefined
    clearTimeout(this.timer)
    task?.terminate()
  }
  terminate() {
    this.pending = null
    this.release()
  }
}
export class Address {
  constructor(url) {
    const match = /^(https?:)\/\/([^/]+)([^#?]*)(?:[^#]*)(#.*)?$/.exec(url)
    if (!match) throw Error('Invalid address')
    this.protocol = match[1]
    this.hostname = match[2]
    this.pathname = match[3]
    this.hash = match[4] || ''
    this.origin = this.protocol + '//' + this.hostname
    this.href = url
  }
  static createObjectURL(blob) {
    return blob.path
  }
  static revokeObjectURL() {}
}
export class WorkerFile {
  constructor(parts, opts) {
    if (opts?.type === 'text/javascript' && parts[0] === 'workers/search.js') this.path = parts[0]
    else return new globalThis.Blob(parts, opts)
  }
}
export function audioContext() {
  const ctx = tt.getAudioContext()
  return {
    get state() {
      return ctx.state
    },
    get currentTime() {
      return ctx.currentTime
    },
    get destination() {
      return ctx.destination
    },
    createGain: () => ctx.createGain(),
    createOscillator: () => ctx.createOscillator(),
    createBufferSource: () => ctx.createBufferSource(),
    async resume() {
      await ctx.resume?.()
    },
    async suspend() {
      await ctx.suspend?.()
    },
    decodeAudioData(data) {
      return new Promise((resolve, reject) => {
        const decoded = ctx.decodeAudioData(data, resolve, reject)
        decoded?.then?.(resolve, reject)
      })
    },
  }
}
export function secureRandom() {
  if (globalThis.crypto?.getRandomValues) return globalThis.crypto
  // Some runtimes only offer the asynchronous variant. Never generate
  // invitation or seat keys from Date.now() or Math.random().
  let pool = new Uint8Array(0),
    loading = false
  function fill() {
    if (loading || typeof tt.getRandomValues !== 'function') return
    loading = true
    try {
      tt.getRandomValues({
        length: 2048,
        success: ({ randomValues }) => {
          pool = new Uint8Array(randomValues)
        },
        complete: () => {
          loading = false
        },
      })
    } catch {
      loading = false
    }
  }
  fill()
  return {
    getRandomValues(out) {
      const size = out.byteLength
      if (pool.byteLength < 128) fill()
      if (size > pool.byteLength) throw Error('无法获取安全随机数')
      new Uint8Array(out.buffer, out.byteOffset, size).set(pool.subarray(0, size))
      pool.fill(0, 0, size)
      pool = pool.subarray(size)
      return out
    },
  }
}

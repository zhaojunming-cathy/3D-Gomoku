import { gunzipSync } from 'three/examples/jsm/libs/fflate.module.js'
// Same keys in both builds. The single-file edition keeps encoded blobs out
// of the JavaScript parser. Only decode one when it is actually requested.
export function file(key: string) {
  const url = FILES[key]
  if (!url) throw Error('缺少资源 ' + key)
  return url.startsWith('#') ? document.getElementById(url.slice(1))!.textContent! : url
}

export async function bytes(key: string, signal?: AbortSignal) {
  const url = file(key)
  if (url.startsWith('data:')) {
    const data = atob(url.slice(url.indexOf(',') + 1))
    const out = new Uint8Array(data.length)
    for (let i = 0; i < data.length; i++) out[i] = data.charCodeAt(i)
    return out
  }
  const response = await fetch(url, { signal: signal ?? AbortSignal.timeout?.(45000) })
  if (!response.ok) throw Error('未能载入 ' + key)
  return new Uint8Array(await response.arrayBuffer())
}

export async function inflate(key: string) {
  const data = await bytes(key)
  if (data[0] !== 31) return data.slice().buffer as ArrayBuffer
  if (typeof DecompressionStream === 'undefined') return gunzipSync(data).buffer as ArrayBuffer
  return new Response(
    new Blob([data.buffer as ArrayBuffer]).stream().pipeThrough(new DecompressionStream('gzip')),
  ).arrayBuffer()
}

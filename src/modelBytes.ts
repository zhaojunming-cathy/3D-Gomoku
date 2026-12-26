// A lossless prefilter for the embedded GLBs. Adjacent XYZ tuples tend to have
// similar high bytes. Store differences by byte plane so gzip sees long runs.
// Original assets on disk stay standard glTF. No floats are rounded.
export function packModel(bytes: Uint8Array) {
  const n = bytes.length / 4
  if (!Number.isInteger(n)) throw Error('Unaligned GLB')
  const src = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength)
  const planes = new Uint8Array(bytes.length + 4)
  planes.set([89, 74, 71, 1])
  for (let i = 0; i < n; i++) {
    const prev = i < 3 ? 0 : src.getUint32(4 * i - 12, true)
    const diff = src.getUint32(i * 4, true) - prev
    planes[i + 4] = diff
    planes[i + n + 4] = diff >>> 8
    planes[i + 2 * n + 4] = diff >>> 16
    planes[i + 3 * n + 4] = diff >>> 24
  }
  return planes
}

export function unpackModel(raw: ArrayBuffer): ArrayBuffer {
  const p = new Uint8Array(raw)
  if (p[0] === 103 && p[1] === 108 && p[2] === 84 && p[3] === 70) return raw
  if (p[0] !== 89 || p[1] !== 74 || p[2] !== 71 || p[3] !== 1 || raw.byteLength % 4)
    throw Error('Unknown embedded model')
  const out = new ArrayBuffer(raw.byteLength - 4)
  const dest = new DataView(out)
  const n = out.byteLength / 4
  for (let i = 0; i < n; i++) {
    const diff = p[i + 4] | (p[i + n + 4] << 8) | (p[i + 2 * n + 4] << 16) | (p[i + 3 * n + 4] << 24)
    const prev = i < 3 ? 0 : dest.getUint32(i * 4 - 12, true)
    dest.setUint32(i * 4, diff + prev, true)
  }
  return out
}

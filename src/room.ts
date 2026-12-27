import * as T from 'three'
import { inflate } from './files'

// The prefiltered reflection is neutral, stored as delta-coded half floats.
// Recreate RGB in memory and skip the panorama projection and blur at startup.
export async function roomTexture() {
  const packed = new Uint8Array(await inflate('room'))
  const n = packed.length / 2,
    size = Math.sqrt(n / 12)
  if (!Number.isInteger(size)) throw Error('环境光贴图不完整')
  const pixels = new Uint16Array(n * 4)
  for (let i = 0, gray = 0; i < n; i++) {
    gray = (gray + packed[i] + (packed[n + i] << 8)) & 65535
    pixels[i * 4] = pixels[i * 4 + 1] = pixels[i * 4 + 2] = gray
    pixels[i * 4 + 3] = 0x3c00
  }
  const tex = new T.DataTexture(pixels, 3 * size, 4 * size, T.RGBAFormat, T.HalfFloatType)
  tex.mapping = T.CubeUVReflectionMapping
  tex.minFilter = tex.magFilter = T.LinearFilter
  tex.needsUpdate = true
  return tex
}

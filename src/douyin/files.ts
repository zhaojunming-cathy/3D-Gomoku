import { gunzipSync } from 'three/examples/jsm/libs/fflate.module.js'

// Identical bytes to the web edition, without fetch, object URLs or a DOM.
export async function inflate(key: string) {
  const data = new Uint8Array(tt.getFileSystemManager().readFileSync('models/' + key + '.bin'))
  if (data[0] !== 31 || data[1] !== 139) throw Error('模型数据不完整 ' + key)
  return gunzipSync(data).buffer as ArrayBuffer
}

// Multiple GLBs are unpacked concurrently. Validate the file *before* handing
// it to Three. A different but valid GLB will parse and fail much later when
// the game asks for a named node. Never substitute assets from another realm.
const checks = TT_FILE_CHECKS
const bundles = new Map()
const table = Uint32Array.from({ length: 256 }, (_, i) => {
  for (let bit = 0; bit < 8; bit++) i = (i >>> 1) ^ (i & 1 ? 0xedb88320 : 0)
  return i
})
function checked(path, buffer) {
  const [size, expected] = checks[path]
  const bytes = new Uint8Array(buffer)
  if (bytes.length !== size) throw Error('资源长度不符 ' + path + ' ' + bytes.length + '/' + size)
  let sum = -1
  for (let i = 0; i < size; i++) sum = table[(sum ^ bytes[i]) & 255] ^ (sum >>> 8)
  if (~sum >>> 0 !== expected) throw Error('资源校验不符 ' + path)
  return bytes.buffer
}
async function retry(name, task) {
  for (let i = 0; ; i++) {
    try {
      return await task(i)
    } catch (e) {
      if (i === 2) throw e
      if (TT_DEBUG) console.warn('YJ retry', name, e.message || e.errMsg)
      await new Promise((resolve) => setTimeout(resolve, 200 * 3 ** i))
    }
  }
}
export function load(path) {
  const name = path.split('/')[0]
  if (name === 'art') return Promise.resolve()
  if (!bundles.has(name)) {
    const loading = retry(
      name,
      () =>
        new Promise((resolve, reject) =>
          tt.loadSubpackage({
            name,
            success: () => resolve(),
            fail: reject,
          }),
        ),
    )
    bundles.set(
      name,
      loading.catch((e) => {
        bundles.delete(name)
        throw e
      }),
    )
  }
  return bundles.get(name)
}
export async function read(path) {
  await load(path)
  // Local reads are synchronous after the package has arrived. This also
  // serializes use of the simulator's shared binary transfer buffer.
  return retry(path, () => checked(path, tt.getFileSystemManager().readFileSync(path)))
}
export async function image(path) {
  const data = await read(path)
  return retry(
    path,
    () =>
      new Promise((resolve, reject) => {
        const img = tt.createImage()
        img.onload = () => resolve(img)
        img.onerror = () => reject(Error('图片未能载入 ' + path))
        img.src = data
      }),
  )
}

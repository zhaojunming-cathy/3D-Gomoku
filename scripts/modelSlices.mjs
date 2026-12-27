// The cast and guardian files contain independent root meshes. Repack a subset
// of their trees into a standalone GLB without re-encoding any vertex values.
// Only the simple, unskinned, untextured Blender exports in this repository
// are accepted. Runtime bones are attached by guardians.ts after decoding.
export function sliceModel(bytes, roots) {
  const end = 20 + bytes.readUInt32LE(12)
  const src = JSON.parse(bytes.toString('utf8', 20, end))
  if (src.skins || src.images || src.animations || src.buffers.length !== 1 || src.buffers[0].uri)
    throw Error('Unexpected GLB layout')
  const dst = {
    asset: src.asset,
    scene: 0,
    scenes: [{ nodes: [] }],
    nodes: [],
    meshes: [],
    materials: src.materials,
    accessors: [],
    bufferViews: [],
    buffers: [],
  }
  const remap = new Map()
  const buffers = []
  let length = 0
  function take(key, index) {
    const name = key + '-' + index
    if (remap.has(name)) return remap.get(name)
    const item = structuredClone(src[key][index])
    const slot = dst[key].push(item) - 1
    remap.set(name, slot)
    if (key === 'nodes') {
      if (item.children) item.children = item.children.map((i) => take('nodes', i))
      if (item.mesh !== undefined) item.mesh = take('meshes', item.mesh)
    } else if (key === 'meshes') {
      for (const p of item.primitives) {
        if (p.targets || p.extensions) throw Error('Unsupported mesh')
        if (p.indices !== undefined) p.indices = take('accessors', p.indices)
        for (const [key, i] of Object.entries(p.attributes)) p.attributes[key] = take('accessors', i)
      }
    } else if (key === 'accessors') {
      if (item.sparse) throw Error('Unsupported sparse accessor')
      item.bufferView = take('bufferViews', item.bufferView)
    } else if (key === 'bufferViews') {
      const offset = end + 8 + (item.byteOffset || 0)
      const size = item.byteLength
      const padding = (4 - (size % 4)) % 4
      buffers.push(bytes.subarray(offset, offset + size), Buffer.alloc(padding))
      item.byteOffset = length
      length += size + padding
    }
    return slot
  }
  for (const root of roots) {
    const index = src.scenes[src.scene].nodes.find((i) => src.nodes[i].name === root)
    if (index === undefined) throw Error('Missing GLB root ' + root)
    dst.scenes[0].nodes.push(take('nodes', index))
  }
  dst.buffers.push({ byteLength: length })
  const json = Buffer.from(JSON.stringify(dst))
  const pad = Buffer.alloc((4 - (json.length % 4)) % 4, 32)
  const header = Buffer.alloc(20)
  bytes.copy(header, 0, 0, 20)
  header.writeUInt32LE(28 + json.length + pad.length + length, 8)
  header.writeUInt32LE(json.length + pad.length, 12)
  const bin = Buffer.alloc(8)
  bin.writeUInt32LE(length)
  bin.write('BIN', 4)
  return Buffer.concat([header, json, pad, bin, ...buffers])
}

import { test } from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import { packModel, unpackModel } from '../src/modelBytes.ts'

const files = {
  ink: ['墨团', 'Motuan', 'Fine_Motuan'],
  snow: ['团雪', 'Tuanxue', 'Fine_Tuanxue'],
  cast: ['对弈者', 'Afei', 'Tinglan', 'TinglanTravel'],
  guardians: ['守护灵', 'Xuanlan', 'Xiyu'],
  visitors: ['山间来客', 'Chipmunk', 'Standing', 'Flight', 'Butterfly'],
  botany: ['云庭草木', 'Apricot', 'Pine', 'Sedge', 'Lily', 'MossStone', 'Fern', 'Sprig'],
  equipment: ['棋具', 'Board', 'IndigoJar', 'IndigoLid', 'PearlJar', 'PearlLid'],
  garden: ['云庭', 'Pavilion', 'Lantern', 'RedLantern', 'Chime', 'HorizonPavilion'],
  island: ['云屿', 'CloudIslet', 'Shard0', 'Shard1', 'Shard2'],
}

function read(id) {
  const data = fs.readFileSync('assets/' + id + '.glb')
  assert.equal(data.toString('utf8', 0, 4), 'glTF')
  assert.equal(data.readUInt32LE(4), 2)
  assert.equal(data.readUInt32LE(8), data.byteLength)
  return JSON.parse(data.toString('utf8', 20, 20 + data.readUInt32LE(12)))
}

test('独立包的几何压缩逐字节还原九套 GLB', () => {
  for (const name of Object.keys(files)) {
    const original = fs.readFileSync('assets/' + name + '.glb')
    const decoded = unpackModel(packModel(original).buffer)
    assert(original.equals(new Uint8Array(decoded)), name)
    assert.equal(unpackModel(decoded), decoded)
  }
})

test('九套模型可离线载入，展示物和 Blender 源文件齐全', () => {
  for (const [key, [name, ...roots]] of Object.entries(files)) {
    assert(fs.statSync('blender/' + name + '.blend').size > 1024)
    const doc = read(key)
    assert(doc.buffers.every((buf) => !buf.uri))
    assert(!doc.images?.some((item) => item.uri))
    const anchors = doc.scenes[doc.scene].nodes.map((i) => doc.nodes[i].name)
    for (const title of roots) assert(anchors.includes(title), key + ' missing ' + title)
    for (const mesh of doc.meshes) {
      for (const prim of mesh.primitives) {
        const accessor = doc.accessors[prim.attributes.POSITION]
        assert([...accessor.min, ...accessor.max].every(Number.isFinite))
        assert(doc.accessors[prim.indices].count % 3 === 0)
      }
    }
  }
})

test('棋灵的两种精度共用枢轴、表情、腕环和五点星纹', () => {
  for (const key of ['ink', 'snow']) {
    const { nodes, meshes, accessors } = read(key)
    const lookup = new Map(nodes.map((n) => [n.name, n]))
    for (const node of nodes.filter((n) => !n.name.startsWith('Fine_'))) {
      const partner = lookup.get('Fine_' + node.name)
      assert(partner)
      for (const field of ['translation', 'rotation', 'scale']) {
        assert.deepEqual(partner[field], node[field], node.name + ' ' + field)
      }
    }
    assert.equal(nodes.filter((n) => /^Star\d+$/.test(n.name)).length, 5)
    for (const name of [
      'Joy',
      'Mouth',
      'LaughL',
      'LaughR',
      'Cuff L',
      'Cuff R',
      'Tail',
      key === 'ink' ? 'Dew' : 'Moon',
    ])
      assert(lookup.has(name))
    const count = (name) => accessors[meshes[lookup.get(name).mesh].primitives[0].indices].count
    assert(count('Fine_Stone') > count('Stone') * 2)
  }
})

test('守护灵的四肢、颌骨、五束尾羽与翅膀层级可独立驱动', () => {
  const { nodes } = read('guardians')
  const part = (name) => nodes.find((n) => n.name === name)
  const owns = (name, child) => assert(part(name).children.includes(nodes.indexOf(part(child))), child)
  for (const s of ['L', 'R']) {
    for (const limb of ['Hind', 'Fore']) owns('Xuanlan', limb + s)
    owns('XHead', 'Whisker' + s)
    owns('Xiyu', 'Shoulder' + s)
    owns('Shoulder' + s, 'Elbow' + s)
    owns('Elbow' + s, 'Wrist' + s)
  }
  owns('XHead', 'DragonJaw')
  for (let i = 0; i < 5; i++) owns('Xiyu', 'Train' + i)
})

test('拆分旅装和守护灵后，各节点、材质及顶点属性和源模型完全相同', async () => {
  const { sliceModel } = await import('../scripts/modelSlices.mjs')
  // Compare the trees after resolving buffer indices, since repacking changes them.
  function resolveParts(bytes) {
    const jsonEnd = 20 + bytes.readUInt32LE(12)
    const data = JSON.parse(bytes.toString('utf8', 20, jsonEnd))
    assert.equal(bytes.readUInt32LE(8), bytes.byteLength)
    assert.equal(bytes.readUInt32LE(jsonEnd) + 8 + jsonEnd, bytes.byteLength)
    const load = (i) => {
      const { bufferView, ...a } = data.accessors[i]
      const { byteOffset = 0, byteLength, ...view } = data.bufferViews[bufferView]
      const start = jsonEnd + 8 + byteOffset
      return { a, view, values: bytes.subarray(start, start + byteLength) }
    }
    function part(idx) {
      const { mesh, children, ...node } = data.nodes[idx]
      const shapes = data.meshes[mesh]?.primitives.map((p) => ({
        indices: load(p.indices),
        material: data.materials[p.material],
        attributes: Object.fromEntries(Object.entries(p.attributes).map(([k, i]) => [k, load(i)])),
      }))
      return { node, shapes, children: children?.map(part) }
    }
    return data.scenes[data.scene].nodes.map(part)
  }
  for (const [name, groups] of [
    ['cast', [['Tinglan', 'Afei'], ['TinglanTravel']]],
    ['guardians', [['Xiyu'], ['Xuanlan']]],
  ]) {
    const raw = fs.readFileSync('assets/' + name + '.glb')
    const all = resolveParts(raw)
    for (const group of groups) {
      const packed = sliceModel(raw, group)
      assert(packed.length < raw.length)
      const restored = Buffer.from(unpackModel(packModel(packed).buffer))
      assert.deepEqual(
        resolveParts(restored),
        group.map((title) => all.find((x) => x.node.name === title)),
      )
    }
    assert.throws(() => sliceModel(raw, ['missing']))
  }
})

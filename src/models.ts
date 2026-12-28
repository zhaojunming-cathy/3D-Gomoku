import * as T from 'three'
import { applyPigment } from './pigment'
import { unpackModel } from './modelBytes'
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { inflate } from './files'

const common = ['ink', 'snow', 'cast', 'equipment', 'garden', 'island', 'botany', 'visitors'] as const
type ModelId = (typeof common)[number] | 'dragon' | 'phoenix' | 'travel'
const models = new Map<ModelId, T.Group>()
const pending = new Map<ModelId, Promise<void>>()

// All exhibits share geometry and materials, including identical items in the garden.
// Only a fade or a per-character expression needs its own material.
export async function loadModels(
  progress: (n: number) => void,
  full = false,
  yieldFrame?: () => Promise<void>,
) {
  const ids: ModelId[] = full ? [...common, 'dragon', 'phoenix', 'travel'] : [...common]
  let done = 0
  async function load(id: ModelId) {
    await loadModel(id)
    progress(++done / ids.length)
  }
  // Packaged bytes are local on mobile. Avoid holding eleven decompressed
  // buffers at once and let native hosts present progress between models.
  if (yieldFrame) {
    for (const id of ids) {
      await load(id)
      await yieldFrame()
    }
  } else await Promise.all(ids.map(load))
}

export function ready(id: ModelId) {
  return models.has(id)
}

export function loadModel(id: ModelId) {
  if (!pending.has(id)) {
    pending.set(
      id,
      decode(id).catch((error) => {
        pending.delete(id)
        throw error
      }),
    )
  }
  return pending.get(id)!
}

async function decode(id: ModelId) {
  const loader = new GLTFLoader()
  const raw = await inflate(id)
  const { scene } = await loader.parseAsync(unpackModel(raw), '')
  const adjusted = new Set<T.Material>()
  scene.traverse((o) => {
    if (!(o instanceof T.Mesh)) return
    o.castShadow = o.receiveShadow = true
    applyPigment(o)
    if (adjusted.has(o.material)) return
    adjusted.add(o.material)
    o.material.side = T.FrontSide
    if (o.material.name === 'Flame') {
      o.material.emissive.setHex(id === 'dragon' || id === 'phoenix' ? 0x3effe7 : 0xffa33f)
      o.material.emissiveIntensity = 0.37
    }
    if (id !== 'ink')
      o.material.color.multiplyScalar(
        id === 'snow' ? 0.73 : id === 'dragon' || id === 'phoenix' ? 0.78 : 0.81,
      )
  })
  models.set(id, scene)
}

export function part(object: T.Object3D, name: string) {
  const node = object.getObjectByName(name)
  if (!node) throw new Error('缺少模型部件 ' + name)
  return node
}

export function model(id: ModelId, name?: string) {
  const scene = models.get(id)!
  const obj = (name ? part(scene, name) : scene).clone()
  obj.position.set(0, 0, 0)
  return obj
}

// Static pieces can share one draw per surface finish. Keep the Blender pigments.
const baked = new Map<string, T.Group>()
export function fixed(id: ModelId, name: string) {
  const key = id + '/' + name
  if (baked.has(key)) return baked.get(key)!.clone()
  const source = model(id, name)
  const batches = new Map<T.Material, T.BufferGeometry[]>()
  source.updateMatrixWorld(true)
  source.traverse((o) => {
    if (!(o instanceof T.Mesh)) return
    if (!batches.has(o.material)) batches.set(o.material, [])
    batches.get(o.material)!.push(o.geometry.clone().applyMatrix4(o.matrixWorld))
  })
  const output = new T.Group()
  output.name = name
  for (const [material, shapes] of batches) {
    const m = new T.Mesh(shapes.length === 1 ? shapes[0] : mergeGeometries(shapes), material)
    m.castShadow = m.receiveShadow = true
    output.add(m)
  }
  baked.set(key, output)
  return output.clone()
}

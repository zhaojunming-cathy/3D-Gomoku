import * as T from 'three'
import { applyPigment } from './pigment'
import { unpackModel } from './modelBytes'
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { gunzipSync } from 'three/examples/jsm/libs/fflate.module.js'
import botany from '../assets/botany.glb'
import visitors from '../assets/visitors.glb'
import guardians from '../assets/guardians.glb'
import island from '../assets/island.glb'
import garden from '../assets/garden.glb'
import equipment from '../assets/equipment.glb'
import cast from '../assets/cast.glb'
import ink from '../assets/ink.glb'
import snow from '../assets/snow.glb'

const sources = { ink, snow, cast, equipment, garden, island, botany, visitors, guardians }
const models = new Map<string, T.Group>()

// All exhibits share geometry and materials, including identical items in the garden.
// Only a fade or a per-character expression needs its own material.
export async function loadModels() {
  const loader = new GLTFLoader()
  await Promise.all(
    Object.entries(sources).map(async ([id, bytes]) => {
      const raw =
        bytes[0] !== 31
          ? (bytes.slice().buffer as ArrayBuffer)
          : typeof DecompressionStream === 'undefined'
            ? (gunzipSync(bytes).buffer as ArrayBuffer)
            : await new Response(
                new Blob([bytes.buffer as ArrayBuffer])
                  .stream()
                  .pipeThrough(new DecompressionStream('gzip')),
              ).arrayBuffer()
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
          o.material.emissive.setHex(id === 'guardians' ? 0x3effe7 : 0xffa33f)
          o.material.emissiveIntensity = 0.37
        }
        if (id !== 'ink')
          o.material.color.multiplyScalar(id === 'snow' ? 0.73 : id === 'guardians' ? 0.78 : 0.81)
      })
      models.set(id, scene)
    }),
  )
}

export function part(object: T.Object3D, name: string) {
  const node = object.getObjectByName(name)
  if (!node) throw new Error('缺少模型部件 ' + name)
  return node
}

export function model(id: keyof typeof sources, name?: string) {
  const scene = models.get(id)!
  const obj = (name ? part(scene, name) : scene).clone()
  obj.position.set(0, 0, 0)
  return obj
}

// Static pieces can share one draw per surface finish. Keep the Blender pigments.
const baked = new Map<string, T.Group>()
export function fixed(id: keyof typeof sources, name: string) {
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

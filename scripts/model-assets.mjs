import fs from 'node:fs'
import { gzipSync } from 'node:zlib'
import { packModel } from '../src/modelBytes.ts'
import { sliceModel } from './modelSlices.mjs'

// Both packages receive identical lossless model data, including the separate costumes.
export function modelAssets(emit, level = 9) {
  const glb = (name) => fs.readFileSync('assets/' + name + '.glb')
  const model = (key, data) => emit(key, gzipSync(packModel(data), { level }))
  for (const name of ['ink', 'snow', 'botany', 'equipment', 'island', 'garden', 'visitors'])
    model(name, glb(name))
  model('cast', sliceModel(glb('cast'), ['Afei', 'Tinglan']))
  model('travel', sliceModel(glb('cast'), ['TinglanTravel']))
  model('dragon', sliceModel(glb('guardians'), ['Xuanlan']))
  model('phoenix', sliceModel(glb('guardians'), ['Xiyu']))
}

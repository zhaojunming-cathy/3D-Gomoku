import { existsSync } from 'node:fs'
import { spawnSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'

const root = fileURLToPath(new URL('../', import.meta.url))
const mac = '/Applications/Blender.app/Contents/MacOS/Blender'
const blender = process.env.BLENDER_BIN || (existsSync(mac) ? mac : 'blender')
const scripts = ['spirits', 'cast', 'guardians', 'botany', 'equipment', 'garden', 'island', 'visitors']
const requested = process.argv.slice(2)
const tasks = requested.length ? [...new Set(requested)] : scripts
if (tasks.some((name) => !scripts.includes(name)))
  throw new Error('可重建的模型组有 ' + scripts.join('、'))
for (const name of tasks) {
  console.log('重建模型组 ' + name)
  const { error, status } = spawnSync(
    blender,
    [
      '--background',
      '--factory-startup',
      '--threads',
      '3',
      '--python-exit-code',
      '1',
      '--python',
      'blender/' + name + '.py',
    ],
    { cwd: root, stdio: 'inherit' },
  )
  if (error) throw error
  if (status !== 0) throw new Error('未能完成 ' + name)
}

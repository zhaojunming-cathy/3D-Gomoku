import { zipSync, unzipSync } from 'three/examples/jsm/libs/fflate.module.js'
import { mkdirSync, readFileSync, readdirSync, writeFileSync, unlinkSync } from 'node:fs'
import assert from 'node:assert/strict'

export const title = 'Foxfire Five: 3D Gomoku'

export function packagePortal(html, outputs, full) {
  const folder = 'dist/crazygames' + (full ? '-full' : '')
  const files = Object.fromEntries([...outputs, ['index.html', Buffer.from(html)]])
  const names = Object.keys(files)
  const bytes = Object.values(files).reduce((n, data) => n + data.length, 0)
  const bundle = names
    .filter((name) => /\.(js|html)$/.test(name))
    .map((name) => Buffer.from(files[name]).toString())
    .join('\n')
  assert(
    names.length <= 1500 && bytes <= 20_000_000,
    'Keep the whole game under the mobile initial download limit',
  )
  assert(html.includes('<title>' + title + '</title>'))
  assert(bundle.includes('https://sdk.crazygames.com/crazygames-sdk-v3.js'))
  assert(!/github\.io\/3D-Gomoku|\.nojekyll|src="\/|href="\/|\.map\b\.js/.test(bundle))
  if (!full)
    assert(
      !/sb_publishable_|supabase\.co|stun:stun\.|\.ad\.requestAd\(|updateRoom\(|czy_invite_params/.test(
        bundle,
      ),
      'Online transport or ad SDK in Basic edition',
    )
  const asset = /^[a-z0-9]+-(?:[a-f0-9]{12}|[A-Z0-9]{8})\.(js|webp|mp3|bin)$/
  for (const match of bundle.matchAll(/[a-z0-9]+-(?:[a-f0-9]{12}|[A-Z0-9]{8})\.(?:js|webp|mp3|bin)\b/g))
    assert(Object.hasOwn(files, match[0]), 'Missing ' + match[0])
  for (const name of names) {
    if (name === 'index.html') continue
    assert(
      asset.test(name) && bundle.includes(name) && files[name].length > 0,
      'Unexpected or orphaned resource ' + name,
    )
  }
  mkdirSync(folder, { recursive: true })
  for (const name of readdirSync(folder)) {
    if (Object.hasOwn(files, name)) continue
    assert(asset.test(name), 'Unrecognized file in portal package: ' + name)
    unlinkSync(folder + '/' + name)
  }
  for (const [name, data] of Object.entries(files)) writeFileSync(folder + '/' + name, data)
  const zip = zipSync(files, { level: 1, mtime: new Date(2026, 0, 1) })
  writeFileSync(folder + '.zip', zip)
  const extracted = unzipSync(readFileSync(folder + '.zip'))
  for (const name of names) assert(readFileSync(folder + '/' + name).equals(extracted[name]))
  console.log(folder, names.length, 'files,', bytes, 'bytes incl. music, ZIP verified')
}

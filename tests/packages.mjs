// The web edition must never point to a missing chunk. Its art, music and
// models must also be embedded byte-for-byte in the portable package.
import assert from 'node:assert/strict'
import { readFileSync, readdirSync } from 'node:fs'
import { createHash } from 'node:crypto'
const web = 'dist/web/'
const offline = readFileSync('dist/弈境.html', 'utf8')
const home = readFileSync(web + 'index.html', 'utf8')
const files = readdirSync(web + 'res/').filter((name) => !name.startsWith('.'))
const scripts = files.filter((name) => name.endsWith('.js'))
assert.equal(files.filter((name) => /^music[0-5]-.*\.mp3$/.test(name)).length, 6)
const text = [home, ...scripts.map((name) => readFileSync(web + 'res/' + name, 'utf8'))].join('\n')
for (const doc of [home, offline]) {
  for (const slot of [
    '<!--PRELOAD-->',
    '<!--APP-->',
    '/*CSS*/',
    'TITLE_WEBP',
    'MOBILE_WEBP',
    'LOGO_WEBP',
  ])
    assert(!doc.includes(slot), 'Unfilled slot ' + slot)
}
for (const edition of [text, offline]) {
  assert(
    !/deepseek|\/api\/(?:move|status)|sb_secret_|service_role/i.test(edition),
    'Local provider or private credential in static output',
  )
}
const links = new Set(
  [...text.matchAll(/res\/([a-z0-9]+-[A-Za-z0-9]+\.(?:js|mp3|webp|yj))/g)].map((m) => m[1]),
)
assert.deepEqual([...links].sort(), files.sort())
for (const name of files) {
  if (name.endsWith('.js')) continue
  const contents = readFileSync(web + 'res/' + name)
  const digest = createHash('sha256').update(contents).digest('hex').slice(0, 12)
  assert(name.includes('-' + digest + '.'), 'Stale asset fingerprint in ' + name)
  assert(offline.includes(contents.toString('base64')), 'Missing offline asset ' + name)
}
assert(scripts.length && files.length > scripts.length)
console.log(
  files.length,
  'linked resources,',
  files.length - scripts.length,
  'identical media and model files in both editions',
)

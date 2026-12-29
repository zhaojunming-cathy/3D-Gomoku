// esbuild lowers syntax, but older embedded JS engines may lack the newer
// built-ins used by the web game. Keep their native implementations if present.
function missing(target, key, fn) {
  if (typeof target[key] !== 'function')
    Object.defineProperty(target, key, { configurable: true, writable: true, value: fn })
}
missing(Object, 'hasOwn', (value, key) => Object.prototype.hasOwnProperty.call(value, key))
missing(Array.prototype, 'at', function (index) {
  const i = Math.trunc(index) || 0
  const j = i < 0 ? this.length + i : i
  if (j >= 0 && j < this.length) return this[j]
})
missing(String.prototype, 'replaceAll', function (search, replacement) {
  if (search instanceof RegExp) {
    if (!search.global) throw new TypeError('Expected a global RegExp')
    return this.replace(search, replacement)
  }
  const escaped = String(search).replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
  return this.replace(new RegExp(escaped, 'g'), replacement)
})

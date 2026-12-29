// The HTML entity decoder initializes a base64 table before the game boots.
// The native VM may have neither the browser's atob nor Node's Buffer.
// Inject into this bundle only; do not replace globals in the host.
const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/'
export function atob(value) {
  const raw = String(value)
    .replace(/[\t\n\f\r ]/g, '')
    .replace(/={1,2}$/, '')
  if (raw.length % 4 === 1) throw Error('Invalid Base64 length')
  let bits = 0,
    word = 0,
    binary = ''
  for (let i = 0; i < raw.length; i++) {
    const digit = alphabet.indexOf(raw[i])
    if (digit === -1) throw Error('Invalid Base64 character')
    word = (word << 6) | digit
    bits += 6
    if (bits >= 8) {
      bits -= 8
      binary += String.fromCharCode((word >>> bits) & 255)
    }
  }
  return binary
}

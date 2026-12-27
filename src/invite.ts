// 100 million possibilities. Preserve leading zeroes and discard the uneven
// tail of Uint32, so every eight-digit code is equally likely.
export function newRoomCode() {
  const word = new Uint32Array(1)
  do crypto.getRandomValues(word)
  while (word[0] >= 4_200_000_000)
  return String(word[0] % 100_000_000).padStart(8, '0')
}

export function roomId(input: string) {
  if (typeof input !== 'string') return
  const value = input.trim().normalize('NFKC')
  const short = /^(?:https?:\/\/[^#\s]+#room=|#room=)?(\d{4})[ -]?(\d{4})$/i.exec(value)
  if (short) return short[1] + short[2]
  // CrazyGames uses platform URLs with invite parameters in the query.
  if (/^https:\/\//i.test(value)) {
    try {
      const url = new URL(value)
      const code = url.searchParams.get('yjRoom')
      if (code && /^\d{8}$/.test(code)) return code
    } catch {}
  }
  return /^(?:https?:\/\/[^#\s]+#room=|#room=|YJ2-)?([a-f0-9]{32})$/i.exec(value)?.[1].toLowerCase()
}

// The existing RPC expects a 32-digit hex field. This namespace encodes
// "yijing-room:" followed by the digits. It adds no entropy. Seat keys are
// always separate, private 128-bit values, never derived from the invite.
export function wireId(id: string) {
  return /^\d{8}$/.test(id) ? '79696a696e672d726f6f6d3a' + id : id
}

// Never forward unrelated query parameters, fragments, credentials or a
// machine-local address. A portable copy has no public origin of its own.
export function publicBase(page: URL, fallback: string) {
  if (
    /^https?:$/.test(page.protocol) &&
    !/^(?:localhost|127(?:\.\d+){3}|\[::1\]|0\.0\.0\.0)$/i.test(page.hostname)
  )
    return page.origin + page.pathname
  return fallback
}

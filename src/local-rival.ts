// The loopback server injects a named rival only when its private key is set.
// A URL parameter, local save or public host cannot turn this capability on.
const card =
  location.protocol === 'http:' && location.hostname === '127.0.0.1'
    ? document.querySelector<HTMLButtonElement>('#optionalAI')
    : null
const endpoint = card?.dataset.endpoint
export const localRival =
  card && endpoint && /^\/api\/[a-z]+$/.test(endpoint)
    ? { card, endpoint, name: card.dataset.name! }
    : undefined

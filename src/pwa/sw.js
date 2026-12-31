const scope = self.registration.scope
const loopback = new URL(scope).hostname === '127.0.0.1'
const prefix = 'yijing-pwa:' + encodeURIComponent(scope) + ':'
const cacheName = prefix + BUILD_VERSION
const home = new URL('index.html', scope).href
const resources = new URL('res/', scope).href
const precache = new Set(['index.html', ...OFFLINE_FILES].map((path) => new URL(path, scope).href))
const music = new Set(MUSIC_FILES.map((path) => new URL(path, scope).href))

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(cacheName).then((cache) =>
      cache.addAll(
        [...precache].map(
          (url) =>
            new Request(url, {
              cache: url.startsWith(resources) ? 'default' : 'reload',
            }),
        ),
      ),
    ),
  )
})

// Leave the active build in place until its tabs close, including lazy-loaded scenes.
self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter((key) => key.startsWith(prefix) && key !== cacheName)
            .map((key) => caches.delete(key)),
        ),
      ),
  )
})

self.addEventListener('fetch', (event) => {
  const request = event.request
  if (request.method !== 'GET' || request.headers.has('range')) return
  if (request.mode === 'navigate') {
    const url = new URL(request.url)
    url.search = ''
    if (url.href === scope || url.href === home) {
      event.respondWith(
        // The local server adds its optional AI controls to each online response.
        loopback ? fetch(request).catch(() => loadCached(request, home)) : loadCached(request, home),
      )
    }
  } else if (precache.has(request.url)) {
    event.respondWith(loadCached(request))
  } else if (music.has(request.url)) {
    event.respondWith(loadMusic(request))
  }
})

async function loadCached(request, key = request) {
  const cached = await caches.match(key, { cacheName }).catch(() => undefined)
  return cached || fetch(request)
}

async function loadMusic(request) {
  const cache = await caches.open(cacheName).catch(() => undefined)
  const cached = await cache?.match(request).catch(() => undefined)
  if (cached) return cached
  const response = await fetch(request)
  if (response.status === 200) await cache?.put(request, response.clone()).catch(() => {})
  return response
}

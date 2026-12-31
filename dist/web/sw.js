const scope = self.registration.scope
const loopback = new URL(scope).hostname === '127.0.0.1'
const prefix = 'yijing-pwa:' + encodeURIComponent(scope) + ':'
const cacheName = prefix + "c85193dcf053"
const home = new URL('index.html', scope).href
const resources = new URL('res/', scope).href
const precache = new Set(['index.html', ...["res/ink-a65ac79c7de2.yj","res/snow-cdb0b359df31.yj","res/botany-4edd342b50d1.yj","res/equipment-3e8775334aee.yj","res/island-9d31ba6008c5.yj","res/garden-714638baea9b.yj","res/visitors-8cbd38a90dfd.yj","res/cast-195261d7fae0.yj","res/travel-54033ea15af0.yj","res/dragon-153e6ba17d45.yj","res/phoenix-2a48f7c634c2.yj","res/faces-496a2e68e6b5.webp","res/relics-818b48e5cfdb.webp","res/scape0-6df46055eef3.webp","res/scape1-b54939934ca3.webp","res/scape2-1c1c14eff137.webp","res/scape3-562b7412b0e9.webp","res/scape4-f650a369673d.webp","res/swatch0-ade743e11039.webp","res/swatch1-020ccaf9ee81.webp","res/swatch2-858716ae1ccc.webp","res/swatch3-c14baa85e514.webp","res/swatch4-0f92a4e1e592.webp","res/room-ee49c80d91c4.yj","res/yijing-KUILIWKM.js","res/main-Q2XCNXZG.js","res/chunk-LV6JYIDS.js","res/logo-e3ad78e1359a.webp","res/title-88a3ff609a11.webp","res/mobile-c2726c1691a1.webp","pwa/favicon-32.png","pwa/apple-touch-icon.png","pwa/icon-192.png","pwa/icon-512.png","pwa/icon-maskable-512.png","pwa/manifest.webmanifest"]].map((path) => new URL(path, scope).href))
const music = new Set(["res/music0-2ec384710abd.mp3","res/music1-38bf648b108c.mp3","res/music2-20510ec6840a.mp3","res/music3-457aba896a12.mp3","res/music4-e54b98c998bf.mp3","res/music5-cb7a5f0d1545.mp3"].map((path) => new URL(path, scope).href))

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

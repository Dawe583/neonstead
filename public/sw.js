/* Neonstead offline service worker: precache shell, runtime-cache hashed assets. */
const VERSION = 'neonstead-v1'
const SHELL = ['./', 'index.html', 'manifest.webmanifest']

self.addEventListener('install', event => {
  event.waitUntil(
    caches.open(VERSION).then(cache => cache.addAll(SHELL)).then(() => self.skipWaiting())
  )
})

self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(k => k !== VERSION).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  )
})

self.addEventListener('fetch', event => {
  const { request } = event
  if (request.method !== 'GET') return
  const url = new URL(request.url)
  if (url.origin !== self.location.origin) return

  // Navigations: network-first, fall back to cached shell when offline.
  if (request.mode === 'navigate') {
    event.respondWith(
      fetch(request)
        .then(response => {
          const copy = response.clone()
          caches.open(VERSION).then(cache => cache.put('index.html', copy))
          return response
        })
        .catch(() => caches.match('index.html').then(hit => hit || caches.match('./')))
    )
    return
  }

  // Static assets (hashed JS/CSS, images, audio): cache-first, then network + store.
  event.respondWith(
    caches.match(request).then(hit => {
      if (hit) return hit
      return fetch(request).then(response => {
        if (response.ok) {
          const copy = response.clone()
          caches.open(VERSION).then(cache => cache.put(request, copy))
        }
        return response
      })
    })
  )
})

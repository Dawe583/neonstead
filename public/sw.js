/* Neonstead offline shell. Publish HTML last: the Vite entry and its first
 * dependencies must be readable from this cache before replacing a good boot. */
const VERSION = 'neonstead-v1'
const INDEX = 'index.html'

// Workers have no DOMParser. Only consider Vite's module scripts, preloads and
// stylesheets in our own assets directory, not arbitrary URLs in a response.
function launchFiles(html) {
  const assets = new URL('assets/', self.registration.scope)
  const files = new Map()
  let entry = false
  for (const [tag] of html.matchAll(/<(?:script|link)\b[^>]*>/gi)) {
    const script = /^<script\b/i.test(tag)
    const style = /\srel=["']stylesheet["']/i.test(tag)
    if (!script && !style && !/\srel=["']modulepreload["']/i.test(tag)) continue
    const path = tag.match(/\s(?:src|href)=["']([^"']+)["']/i)?.[1]
    if (!path) continue
    const url = new URL(path, self.registration.scope)
    if (!url.href.startsWith(assets.href) || !url.pathname.endsWith(style ? '.css' : '.js')) return []
    if (script) entry = true
    files.set(url.href, style ? /^text\/css\b/i : /^(?:application|text)\/(?:java|ecma)script\b/i)
  }
  return entry ? [...files] : []
}

async function ready(cache, shell, download) {
  if (shell?.status !== 200 || !/^text\/html\b/i.test(shell.headers.get('Content-Type'))) return false
  const files = launchFiles(await shell.clone().text())
  if (!files.length) return false
  const results = await Promise.all(files.map(async ([url, type]) => {
    // A missing hash can return a 200 HTML rewrite on the web host.
    const valid = response => response?.status === 200 && type.test(response.headers.get('Content-Type'))
    if (valid(await cache.match(url))) return true
    if (!download) return false
    const response = await fetch(url)
    if (!valid(response)) return false
    await cache.put(url, response)
    return true
  }))
  return results.every(Boolean)
}

async function navigate(request, installing = false) {
  // The Canvas client and WebGL client have different mandatory bundles.
  const keyName = typeof request !== 'string' && new URL(request.url).pathname.endsWith('/classic.html')
    ? 'classic.html' : INDEX
  const response = await fetch(request).catch(() => undefined)
  const cache = await caches.open(VERSION).catch(() => undefined)
  if (cache) {
    try {
      if (await ready(cache, response, true)) {
        await cache.put(keyName, response.clone())
        return response
      }
    } catch { /* Interrupted download or quota: the previous index is still intact. */ }

    // Older workers precached './' at install and could overwrite index.html
    // with an error page or a shell whose new entry never reached the cache.
    for (const key of (keyName === INDEX ? [INDEX, './'] : [keyName])) {
      const previous = await cache.match(key).catch(() => undefined)
      if (await ready(cache, previous, false).catch(() => false)) return previous
    }
  }
  if (installing) throw new Error('No complete Neonstead shell available')
  return response || Response.error()
}

self.addEventListener('install', event => {
  event.waitUntil((async () => {
    await navigate(INDEX, true)
    const cache = await caches.open(VERSION)
    await cache.addAll(['manifest.webmanifest']).catch(() => {})
    await self.skipWaiting()
  })())
})

self.addEventListener('activate', event => {
  // CacheStorage belongs to the origin, not just this application.
  event.waitUntil(self.clients.claim())
})

async function asset(request) {
  const cache = await caches.open(VERSION).catch(() => undefined)
  const hit = await cache?.match(request).catch(() => undefined)
  if (hit) return hit
  const response = await fetch(request)
  if (cache && response.ok) await cache.put(request, response.clone()).catch(() => {})
  return response
}

self.addEventListener('fetch', event => {
  const { request } = event
  if (request.method !== 'GET' || new URL(request.url).origin !== self.location.origin) return
  event.respondWith(request.mode === 'navigate' ? navigate(request) : asset(request))
})

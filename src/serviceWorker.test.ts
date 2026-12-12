import { readFileSync } from 'node:fs'
import { runInNewContext } from 'node:vm'
import { expect, it } from 'vitest'

const worker = readFileSync('public/sw.js', 'utf8')
const scope = 'https://neonstead.test/game/'
const shell = (id: string) => `<script type="module" crossorigin src="./assets/index-${id}.js"></script>
  <link rel="modulepreload" crossorigin href="./assets/phaser-shared.js">
  <link rel="stylesheet" crossorigin href="./assets/index-${id}.css">`
const html = (body: string, status = 200) => new Response(body, { status, headers: { 'Content-Type': 'text/html' } })

// Exercise the real worker's events, with a single-origin, in-memory network and CacheStorage.
function browser() {
  const handlers = new Map<string, (event: unknown) => void>()
  const key = (input: string | Request) => new URL(typeof input === 'string' ? input : input.url, scope).href
  const files = new Map<string, Response>()
  const names = new Set(['neonstead-v1', 'unrelated-app'])
  const network = { id: 'old', offline: false, error: '', asHtml: false, quota: false }
  const fetch = async (input: string | Request) => {
    if (network.offline) throw new TypeError('offline')
    const url = key(input)
    if (network.error && url.endsWith(network.error)) return html('outage', network.asHtml ? 200 : 503)
    if (url === scope || url.endsWith('index.html')) return html(shell(network.id))
    const type = url.endsWith('.js') ? 'text/javascript' : url.endsWith('.css') ? 'text/css' : 'application/json'
    return new Response('/* fixture */', { headers: { 'Content-Type': type } })
  }
  const cache = {
    match: async (input: string | Request) => files.get(key(input))?.clone(),
    put: async (input: string | Request, response: Response) => {
      if (network.quota) throw new DOMException('full', 'QuotaExceededError')
      files.set(key(input), response.clone())
    },
    addAll: async (paths: string[]) => {
      for (const path of paths) await cache.put(path, await fetch(path))
    },
  }
  const caches = {
    match: cache.match, open: async () => cache, keys: async () => [...names],
    delete: async (name: string) => names.delete(name),
  }
  const self = {
    location: new URL('sw.js', scope), registration: { scope },
    addEventListener: handlers.set.bind(handlers), skipWaiting: async () => {}, clients: { claim: async () => {} },
  }
  runInNewContext(worker, { self, caches, fetch, Request, Response, URL })
  async function dispatch(name: string) {
    const pending: Promise<unknown>[] = []
    let result: Promise<Response> | undefined
    handlers.get(name)!({
      request: { url: scope, method: 'GET', mode: 'navigate' },
      respondWith: (response: Promise<Response>) => { result = response },
      waitUntil: (task: Promise<unknown>) => pending.push(task),
    })
    await Promise.all(pending)
    return result
  }
  return {
    network, files, names,
    install: () => dispatch('install'), activate: () => dispatch('activate'),
    navigate: async () => (await dispatch('fetch'))!.text(),
    cached: (...paths: string[]) => paths.every(path => files.has(key(path))),
  }
}

it.each([
  ['missing entry', 'index-next.js', false],
  ['SPA fallback masquerading as JS', 'index-next.js', true],
  ['missing stylesheet', 'index-next.css', false],
  ['navigation 503', '/game/', false],
  ['invalid HTML response', '/game/', true],
] as const)('keeps the previous working build online and offline after %s', async (_, error, asHtml) => {
  const b = browser()
  await b.install()
  Object.assign(b.network, { id: 'next', error, asHtml })
  expect(await b.navigate()).toBe(shell('old'))
  b.network.offline = true
  expect(await b.navigate()).toBe(shell('old'))
})

it('stages the launch files before promoting a new shell, then works offline', async () => {
  const b = browser()
  await b.install()
  expect(b.cached('assets/index-old.js', 'assets/phaser-shared.js', 'assets/index-old.css')).toBe(true)
  b.network.id = 'next'
  expect(await b.navigate()).toBe(shell('next'))
  expect(b.cached('assets/index-next.js', 'assets/index-next.css')).toBe(true)
  b.network.offline = true
  expect(await b.navigate()).toBe(shell('next'))
})

it('does not replace a working shell on a cache write failure', async () => {
  const b = browser()
  await b.install()
  Object.assign(b.network, { id: 'next', quota: true })
  expect(await b.navigate()).toBe(shell('old'))
})

it('recovers the initial legacy shell if an old worker already cached incomplete HTML', async () => {
  const b = browser()
  await b.install()
  b.files.set(scope, html(shell('old')))
  b.files.set(scope + 'index.html', html(shell('next')))
  Object.assign(b.network, { id: 'next', error: 'index-next.js' })
  await b.install()
  b.network.offline = true
  expect(await b.navigate()).toBe(shell('old'))
})

it('rejects first install without a complete launch bundle', async () => {
  const b = browser()
  b.network.error = 'phaser-shared.js'
  await expect(b.install()).rejects.toThrow()
  expect(b.cached('index.html')).toBe(false)
})

it('keeps unrelated origin caches on activation', async () => {
  const b = browser()
  await b.activate()
  expect(b.names.has('unrelated-app')).toBe(true)
})

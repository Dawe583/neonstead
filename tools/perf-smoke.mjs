import { spawn, execFileSync } from 'node:child_process'
import { existsSync, rmSync } from 'node:fs'
import { mkdtempSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'

export const BUDGET = {
  minFrames: 75,
  maxFlushesPerFrame: 10,
  maxVisibleObjects: 280,
  maxHudVisibleObjects: 30,
  maxEffectCommands: 300,
  maxBloomArea: 150000,
  maxTypewriterRepaints: 8,
  maxWalkingRepaints: 2,
}

export function evaluateBudget(metrics, budget = BUDGET) {
  const failures = []
  const flushesPerFrame = metrics.flushes / Math.max(1, metrics.frames)
  if (metrics.frames < budget.minFrames) failures.push(`frames ${metrics.frames} < ${budget.minFrames}`)
  if (flushesPerFrame > budget.maxFlushesPerFrame) failures.push(`flushes/frame ${flushesPerFrame.toFixed(2)} > ${budget.maxFlushesPerFrame}`)
  if (metrics.visibleObjects > budget.maxVisibleObjects) failures.push(`visible objects ${metrics.visibleObjects} > ${budget.maxVisibleObjects}`)
  if (metrics.hudVisibleObjects > budget.maxHudVisibleObjects) failures.push(`HUD visible objects ${metrics.hudVisibleObjects} > ${budget.maxHudVisibleObjects}`)
  if (metrics.effectCommands > budget.maxEffectCommands) failures.push(`effect commands ${metrics.effectCommands} > ${budget.maxEffectCommands}`)
  if (metrics.bloomArea > budget.maxBloomArea) failures.push(`bloom area ${metrics.bloomArea} > ${budget.maxBloomArea}`)
  if (metrics.typewriterRepaints > budget.maxTypewriterRepaints) failures.push(`typewriter repaints ${metrics.typewriterRepaints} > ${budget.maxTypewriterRepaints}`)
  if (metrics.walkingRepaints > budget.maxWalkingRepaints) failures.push(`walking repaints ${metrics.walkingRepaints} > ${budget.maxWalkingRepaints}`)
  return failures
}

function which(command) {
  try {
    return execFileSync('which', [command], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim()
  } catch {
    return ''
  }
}

export function findBrowser(env = process.env, platform = process.platform) {
  const candidates = [
    env.NEONSTEAD_BROWSER,
    env.CHROME_BIN,
    platform === 'darwin' ? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome' : '',
    platform === 'darwin' ? '/Applications/Chromium.app/Contents/MacOS/Chromium' : '',
    platform === 'win32' ? 'C:/Program Files/Google/Chrome/Application/chrome.exe' : '',
    platform === 'win32' ? 'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe' : '',
  ].filter(Boolean)
  for (const candidate of candidates) if (existsSync(candidate)) return candidate
  for (const command of ['google-chrome', 'chromium', 'chromium-browser']) {
    const found = which(command)
    if (found) return found
  }
  throw new Error('No Chrome/Chromium executable found; set NEONSTEAD_BROWSER')
}

const sleep = ms => new Promise(resolve => setTimeout(resolve, ms))

async function waitForUrl(url, timeout = 10000) {
  const start = Date.now()
  while (Date.now() - start < timeout) {
    try {
      const response = await fetch(url)
      if (response.ok) return response
    } catch { }
    await sleep(100)
  }
  throw new Error(`Timed out waiting for ${url}`)
}

function connectCdp(url) {
  const ws = new WebSocket(url)
  let nextId = 1
  const pending = new Map()
  ws.addEventListener('message', event => {
    const message = JSON.parse(event.data)
    if (!message.id) return
    const request = pending.get(message.id)
    if (!request) return
    pending.delete(message.id)
    if (message.error) request.reject(new Error(message.error.message))
    else request.resolve(message.result)
  })
  return new Promise((resolve, reject) => {
    ws.addEventListener('open', () => {
      resolve({
        send(method, params = {}) {
          const id = nextId++
          ws.send(JSON.stringify({ id, method, params }))
          return new Promise((resolveRequest, rejectRequest) => pending.set(id, { resolve: resolveRequest, reject: rejectRequest }))
        },
        close: () => ws.close(),
      })
    })
    ws.addEventListener('error', reject)
  })
}


function terminate(child) {
  if (!child || child.exitCode !== null || child.signalCode) return Promise.resolve()
  return new Promise(resolve => {
    const timer = setTimeout(() => {
      child.kill('SIGKILL')
      resolve()
    }, 1200)
    child.once('exit', () => {
      clearTimeout(timer)
      resolve()
    })
    child.kill('SIGTERM')
  })
}

async function evaluate(cdp, expression, timeout = 10000) {
  const result = await cdp.send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true, timeout })
  if (result.exceptionDetails) throw new Error(result.exceptionDetails.text + ': ' + (result.exceptionDetails.exception?.description ?? 'evaluation failed'))
  return result.result.value
}

async function waitForExpression(cdp, expression, timeout = 15000) {
  const start = Date.now()
  while (Date.now() - start < timeout) {
    if (await evaluate(cdp, expression)) return
    await sleep(150)
  }
  throw new Error(`Timed out waiting for ${expression}`)
}

async function createTarget(port, url) {
  const endpoint = `http://127.0.0.1:${port}/json/new?${url}`
  for (const method of ['PUT', 'GET']) {
    const response = await fetch(endpoint, { method })
    if (response.ok) return response.json()
  }
  throw new Error('Could not create a browser target')
}

// Serialized into the WebGL smoke page below. Keep this function self-contained
// so the test and Chromium run the same measurement window.
export async function measureHudRepaints(ns, wait) {
  const { ui } = ns
  const originalPaint = ui.paint
  let repaintCount = 0
  ui.paint = function (...args) {
    repaintCount++
    return originalPaint.apply(this, args)
  }
  try {
    // Settle cold structural paints BEFORE the probe. Waiting for quiet after
    // opening it would discard exactly the per-glyph regression we guard.
    for (let settle = 0; settle < 20; settle++) {
      repaintCount = 0
      await wait(150)
      if (repaintCount === 0 && settle >= 2) break
    }
    const probe = 'Typewriter performance probe: the beacon archive is broadcasting a long routing message for the colony network.'
    ui.message(probe, 'Probe')
    const startText = ui.messageText.text
    repaintCount = 0 // Exclude the initial card layout, not the reveal.
    await wait(1000)
    const typewriterRepaints = repaintCount
    if (!ui.messageText.visible || ui.messageText.text === startText || ui.fieldMessage?.text !== probe) {
      throw new Error('Typewriter probe did not observe a visible text reveal')
    }

    // Do not charge the tail of the same reveal to the walking-only budget.
    for (let i = 0; i < 20 && ui.revealCount < ui.messageTextBox.text.length; i++) await wait(100)
    if (ui.revealCount < ui.messageTextBox.text.length) throw new Error('Typewriter probe did not finish')
    repaintCount = 0
    const right = ns.scene.keys.right
    right.isDown = true
    try {
      await wait(1500)
    } finally {
      right.isDown = false
    }
    return { typewriterRepaints, walkingRepaints: repaintCount }
  } finally {
    ui.paint = originalPaint
  }
}

export async function measureProduction(port = 4273) {
  const browser = findBrowser()
  const debugPort = 9300 + Math.floor(Math.random() * 400)
  const profile = mkdtempSync(join(tmpdir(), 'neonstead-perf-'))
  const server = spawn('npx', ['vite', 'preview', '--host', '127.0.0.1', '--port', String(port), '--strictPort'], { stdio: ['ignore', 'pipe', 'pipe'] })
  const chrome = spawn(browser, [
    '--headless=new',
    '--remote-debugging-port=' + debugPort,
    '--user-data-dir=' + profile,
    '--no-first-run',
    '--no-default-browser-check',
    '--window-size=1280,800',
    ...(process.platform === 'linux' ? ['--no-sandbox'] : []),
    'about:blank',
  ], { stdio: ['ignore', 'ignore', 'pipe'] })
  let cdp
  try {
    await waitForUrl(`http://127.0.0.1:${port}/`)
    await waitForUrl(`http://127.0.0.1:${debugPort}/json/version`)
    const target = await createTarget(debugPort, `http://127.0.0.1:${port}/?perf=1`)
    cdp = await connectCdp(target.webSocketDebuggerUrl)
    await waitForExpression(cdp, 'Boolean(window.__neonstead && window.__neonstead.game && window.__neonstead.scene)')
    await evaluate(cdp, `new Promise(resolve => setTimeout(() => {
      window.__neonstead.ui.controls[0]?.run?.()
      window.__neonstead.scene.s.day = 2
      window.__neonstead.scene.s.time = 22.4 * 60
      window.__neonstead.scene.s.x = 72 * 16 + 8
      window.__neonstead.scene.s.y = 45 * 16 + 8
      setTimeout(resolve, 1700)
    }, 100))`)
    const metrics = await evaluate(cdp, `new Promise((resolve, reject) => {
      const ns = window.__neonstead
      const entries = Object.values(ns.game.renderer.pipelines.pipelines.entries)
      const originals = entries.map(pipeline => pipeline.flush)
      let current = null
      entries.forEach((pipeline, index) => {
        pipeline.flush = function (...args) {
          if (current && this.vertexCount > 0) current.flushes++
          return originals[index].apply(this, args)
        }
      })
      const countEffectCommands = () => ['fx', 'glow', 'marker'].reduce((total, key) => total + (ns.scene[key]?.commandBuffer.length || 0), 0)
      const countBloomArea = () => ns.scene.lighting.bloomBobs.reduce((total, bob) => total + (bob.visible ? Number(bob.frame?.name || 0) ** 2 : 0), 0)
      const frame = () => {
        if (!current) return
        current.frames++
        current.effectCommands = Math.max(current.effectCommands, countEffectCommands())
        current.bloomArea = Math.max(current.bloomArea, countBloomArea())
      }
      ns.game.events.on('postrender', frame)
      const countVisible = (list, parentVisible = true) => list.reduce((count, object) => {
        const visible = parentVisible && object.visible
        return count + (visible && object.type !== 'Layer' ? 1 : 0) + (object.list ? countVisible(object.list, visible) : 0)
      }, 0)
      const wait = ms => new Promise(done => setTimeout(done, ms))
      ;(async () => {
        const samples = []
        for (let sample = 0; sample < 3; sample++) {
          current = { frames: 0, flushes: 0, effectCommands: 0, bloomArea: 0 }
          await wait(1500)
          current.visibleObjects = countVisible(ns.scene.children.list)
          samples.push(current)
        }
        current = null
        ns.game.events.off('postrender', frame)
        entries.forEach((pipeline, index) => { pipeline.flush = originals[index] })
        const median = samples.slice().sort((a, b) => a.frames - b.frames)[1]
        const { typewriterRepaints, walkingRepaints } = await (${measureHudRepaints})(ns, wait)
        resolve({
          typewriterRepaints,
          walkingRepaints,
          frames: median.frames,
          flushes: median.flushes,
          effectCommands: Math.max(...samples.map(sample => sample.effectCommands)),
          bloomArea: Math.max(...samples.map(sample => sample.bloomArea)),
          visibleObjects: samples.map(sample => sample.visibleObjects).sort((a, b) => a - b)[1],
          hudVisibleObjects: countVisible(ns.ui.children.list),
        })
      })().catch(reject)
    })`, 15000)
    return metrics
  } finally {
    cdp?.close()
    await Promise.all([terminate(chrome), terminate(server)])
    for (let attempt = 0; attempt < 5; attempt++) {
      try {
        rmSync(profile, { recursive: true, force: true })
        break
      } catch (error) {
        if (attempt === 4) throw error
        await sleep(100)
      }
    }
  }
}

const isMain = process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href
if (isMain) {
  try {
    const metrics = await measureProduction()
    const failures = evaluateBudget(metrics)
    console.log(`renderer smoke: ${metrics.frames} frames, ${(metrics.flushes / Math.max(1, metrics.frames)).toFixed(2)} flushes/frame, ${metrics.visibleObjects} visible objects, ${metrics.hudVisibleObjects} HUD objects, ${metrics.effectCommands} effect commands, ${metrics.bloomArea} bloom area, ${metrics.typewriterRepaints} typewriter repaints, ${metrics.walkingRepaints} walking repaints`)
    if (failures.length) {
      console.error('renderer smoke budget failed: ' + failures.join('; '))
      process.exit(1)
    }
  } catch (error) {
    console.error(error instanceof Error ? error.message : error)
    process.exit(1)
  }
}

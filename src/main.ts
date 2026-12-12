import Phaser from 'phaser'
import { ColonyScene, VIEW } from './scenes/ColonyScene'
import { GameAudio } from './systems/audio'
import { nextRenderResolutionCap } from './systems/renderResolution'
import { load, newState } from './systems/state'
import { HudScene } from './ui/HudScene'
import { APP_VERSION } from './version'
import '@fontsource/press-start-2p/latin-400.css'
import '@fontsource/press-start-2p/latin-ext-400.css'
import './canvas.css'

if (!import.meta.env.DEV && 'serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('sw.js').catch(err => console.warn('SW registration failed', err))
  })
}

const saved = load()
const audio = new GameAudio()
const ui = new HudScene(saved, audio)
const scene = new ColonyScene(saved ?? newState(), ui, audio)
ui.bind(scene)
window.addEventListener('pagehide', () => scene.saveProgress())
document.addEventListener('visibilitychange', () => {
  audio.maskMusic('hidden', document.hidden)
  if (document.hidden) scene.saveProgress()
})
const plugins = import.meta.env.DEV
  ? (await import('phaser-plugin-inspector')).DefaultPluginsConfig
  : undefined

// Render crisply without letting Retina backing stores multiply the GPU fill cost.
// Above 1.25 device pixels the marginal sharpness is small compared with the large
// framebuffer cost of a full-screen WebGL game, especially for nearest-neighbor pixel art.
const MAX_RENDER_PIXEL_RATIO = 1.25
let renderPixelRatioCap = MAX_RENDER_PIXEL_RATIO
const pixelRatio = () => Math.min(renderPixelRatioCap, Math.max(1, window.devicePixelRatio || 1))

// The player-facing render quality setting overrides the adaptive policy:
// 'fast' pins the backing store to 1.0, 'sharp' pins it to the crisp 1.25 cap
// without the adaptive fallback, and 'auto' keeps the adaptive behavior below.
const qualityCap = async () => {
  const { loadSettings } = await import('./systems/settings')
  return () => {
    const quality = loadSettings().quality
    return quality === 'fast' ? 1 : quality === 'sharp' ? MAX_RENDER_PIXEL_RATIO : 0
  }
}
const qualityPin = await qualityCap()

// Software WebGL spends seconds uploading the procedural textures. Canvas
// uses their existing bitmaps directly on machines without GPU acceleration.
function renderer() {
  const preferred = new URLSearchParams(location.search).get('renderer')
  if (preferred === 'webgl') return Phaser.WEBGL
  if (preferred === 'canvas') return Phaser.CANVAS
  const gl = document.createElement('canvas').getContext('webgl')
  if (!gl) return Phaser.CANVAS
  const info = gl.getExtension('WEBGL_debug_renderer_info')
  const name = info ? gl.getParameter(info.UNMASKED_RENDERER_WEBGL) : ''
  gl.getExtension('WEBGL_lose_context')?.loseContext()
  return /swiftshader|llvmpipe|softpipe/i.test(name) ? Phaser.CANVAS : Phaser.AUTO
}

const game = new Phaser.Game({
  type: renderer(),
  parent: 'app',
  ...VIEW,
  scale: { mode: Phaser.Scale.NONE },
  backgroundColor: '#483c4b',
  pixelArt: true,
  roundPixels: true,
  antialiasGL: false,
  desynchronized: true,
  powerPreference: 'high-performance',
  audio: { noAudio: true },
  fps: { smoothStep: false },
  scene: [scene, ui],
  ...(plugins ? { plugins } : {}),
  callbacks: {
    postBoot: game => game.canvas.setAttribute('aria-label', 'Neonstead game'),
  },
})

const fitToWindow = () => {
  const ratio = pixelRatio()
  const width = window.innerWidth
  const height = window.innerHeight
  if (!width || !height) return
  game.scale.resize(Math.round(width * ratio), Math.round(height * ratio))
  game.canvas.style.width = `${width}px`
  game.canvas.style.height = `${height}px`
}
window.addEventListener('resize', fitToWindow)

// HiDPI rendering is the largest full-screen fill-cost multiplier. Keep the
// sharper 1.25 cap when the machine holds frame production, but make a one-way
// fallback to 1.0 after sustained low FPS instead of letting the game remain
// GPU-bound on weaker displays.
let adaptiveResolutionArmed = false
let adaptiveResolutionLowMs = 0
let adaptiveSampleStart = 0
let adaptiveSampleFrame = 0
setTimeout(() => {
  adaptiveSampleStart = performance.now()
  adaptiveSampleFrame = game.loop.frame
  adaptiveResolutionArmed = true
}, 3000)
let qualityPinned = false
game.events.on('postrender', () => {
  const pin = qualityPin()
  if (pin && pin !== renderPixelRatioCap) {
    renderPixelRatioCap = pin
    qualityPinned = true
    fitToWindow()
    return
  }
  if (pin) return
  if (qualityPinned) {
    // switching back to auto restores the crisp cap; the adaptive fallback can lower it again
    qualityPinned = false
    if (renderPixelRatioCap !== MAX_RENDER_PIXEL_RATIO) {
      renderPixelRatioCap = MAX_RENDER_PIXEL_RATIO
      fitToWindow()
    }
  }
  if (!adaptiveResolutionArmed || renderPixelRatioCap <= 1 || window.devicePixelRatio <= 1) return
  const now = performance.now()
  const elapsed = now - adaptiveSampleStart
  if (elapsed < 1000) return
  if (elapsed > 2000) {
    adaptiveSampleStart = now
    adaptiveSampleFrame = game.loop.frame
    adaptiveResolutionLowMs = 0
    return
  }
  const fps = (game.loop.frame - adaptiveSampleFrame) * 1000 / elapsed
  const next = nextRenderResolutionCap(renderPixelRatioCap, fps, adaptiveResolutionLowMs, elapsed)
  adaptiveResolutionLowMs = next.lowMs
  adaptiveSampleStart = now
  adaptiveSampleFrame = game.loop.frame
  if (next.cap !== renderPixelRatioCap) {
    renderPixelRatioCap = next.cap
    fitToWindow()
  }
})

// Track displays with a different pixel ratio (moving the window across monitors).
const watchPixelRatio = () => {
  const query = window.matchMedia(`(resolution: ${pixelRatio()}dppx)`)
  query.addEventListener('change', () => {
    fitToWindow()
    watchPixelRatio()
  }, { once: true })
}
watchPixelRatio()
fitToWindow()
// Canvas text alone does not reliably trigger loading before fonts.ready.
void document.fonts.load('400 54px "Press Start 2P"', 'NEONSTEAD')
  .then(() => ui.refresh(), () => ui.refresh())

if (import.meta.env.DEV || new URLSearchParams(window.location.search).has('perf')) (window as unknown as { __neonstead: unknown }).__neonstead = { game, scene, ui, version: APP_VERSION }

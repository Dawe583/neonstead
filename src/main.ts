import Phaser from 'phaser'
import { ColonyScene, VIEW } from './scenes/ColonyScene'
import { GameAudio } from './systems/audio'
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
const pixelRatio = () => Math.min(MAX_RENDER_PIXEL_RATIO, Math.max(1, window.devicePixelRatio || 1))

const game = new Phaser.Game({
  type: Phaser.AUTO,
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
  fps: { limit: 60, smoothStep: false },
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
void document.fonts.ready.then(() => ui.refresh())

if (import.meta.env.DEV || new URLSearchParams(window.location.search).has('perf')) (window as unknown as { __neonstead: unknown }).__neonstead = { game, scene, ui, version: APP_VERSION }

import Phaser from 'phaser'
import { ColonyScene, VIEW } from './scenes/ColonyScene'
import { GameAudio } from './systems/audio'
import { load, newState } from './systems/state'
import { HudScene } from './ui/HudScene'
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

// Render in true device pixels so FullHD/QHD/4K and HiDPI/Retina screens get a
// crisp, unsampled image: the canvas backing store matches physical pixels 1:1
// instead of being upscaled from CSS pixels.
const pixelRatio = () => Math.max(1, window.devicePixelRatio || 1)

const game = new Phaser.Game({
  type: Phaser.AUTO,
  parent: 'app',
  ...VIEW,
  scale: { mode: Phaser.Scale.NONE },
  backgroundColor: '#483c4b',
  pixelArt: true,
  roundPixels: true,
  audio: { noAudio: true },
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

if (import.meta.env.DEV) (window as unknown as { __neonstead: unknown }).__neonstead = { game, scene, ui }
